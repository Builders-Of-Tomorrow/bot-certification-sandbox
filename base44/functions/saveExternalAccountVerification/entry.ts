import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { assertWorkspaceOwnership } from '../../shared/clientIsolation.ts';
import { generateDnsToken, isValidDnsToken, matchDnsToken } from '../../shared/dnsVerification.js';

// Save or update an ExternalAccountVerification record for a client workspace.
// Three verification paths:
//   1. oauth         — client proves ownership via OAuth connection (owner or admin)
//   2. domain_dns     — client proves domain ownership via DNS record (owner or admin)
//   3. admin_attestation — admin attests ownership with required evidence + reason (admin only)
// Attestation is written to AuditLog and shown as "attested", not "verified".
// Admin attestation without evidence or reason is rejected.

// Clone-only certification quarantine. Request fields cannot enable external services.
const QUARANTINE_EXTERNAL_SERVICES = true;

export default async function(req: Request): Promise<Response> {
  if (QUARANTINE_EXTERNAL_SERVICES) {
    return Response.json({ error: "External services are disabled in the certification sandbox.", code: "SANDBOX_EXTERNAL_SERVICE_BLOCKED" }, { status: 423 });
  }
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const businessProfileId = String(body.business_profile_id || '').trim();
    const accountType = String(body.account_type || '').trim();
    const method = String(body.method || '').trim();
    let evidence = String(body.evidence || '').trim();
    const reason = String(body.reason || '').trim();
    const accountLabel = String(body.account_label || '').trim();

    if (!businessProfileId || !accountType || !method) {
      return Response.json({ error: 'business_profile_id, account_type, and method are required' }, { status: 400 });
    }

    const validMethods = ['oauth', 'domain_dns', 'admin_attestation'];
    if (!validMethods.includes(method)) {
      return Response.json({ error: 'method must be one of: oauth, domain_dns, admin_attestation' }, { status: 400 });
    }

    const validAccounts = ['google', 'meta', 'domain', 'stripe', 'other'];
    if (!validAccounts.includes(accountType)) {
      return Response.json({ error: `account_type must be one of: ${validAccounts.join(', ')}` }, { status: 400 });
    }

    // Validate workspace ownership (RLS-enforced read).
    const { user: owner, profile } = await assertWorkspaceOwnership(base44, businessProfileId);
    if (user.role === 'sales_closer') {
      await base44.asServiceRole.entities.AuditLog.create({
        business_profile_id: businessProfileId,
        actor: user.email || user.id,
        action: 'external_account_access_denied',
        tool: 'saveExternalAccountVerification',
        input_summary: `Sales Closer attempted to verify external account ${accountType} for client ${businessProfileId}`,
        result: 'denied',
      }).catch(() => {});
      return Response.json({ error: 'Sales Closers cannot verify external accounts.' }, { status: 403 });
    }

    // Admin attestation requires evidence + reason and admin role.
    if (method === 'admin_attestation') {
      if (user.role !== 'admin') {
        await base44.asServiceRole.entities.AuditLog.create({
          business_profile_id: businessProfileId,
          actor: user.email || user.id,
          action: 'external_account_attestation_denied',
          tool: 'saveExternalAccountVerification',
          input_summary: `Non-admin (role=${user.role}) attempted admin attestation for ${accountType} on client ${businessProfileId}`,
          result: 'denied',
        }).catch(() => {});
        return Response.json({ error: 'Only admins can attest external account ownership.' }, { status: 403 });
      }
      if (!evidence) {
        return Response.json({ error: 'Admin attestation requires evidence text.' }, { status: 400 });
      }
      if (!reason) {
        return Response.json({ error: 'Admin attestation requires a reason.' }, { status: 400 });
      }
    }

    // OAuth: owner or admin can submit, evidence is required.
    // domain_dns: evidence is system-generated (the verification token), not client-supplied.
    if (method === 'oauth' && !evidence) {
      return Response.json({ error: `oauth verification requires evidence (token or link).` }, { status: 400 });
    }

    // Upsert target: the existing verification record for this client + account
    // type. Resolved before the DNS step because a domain_dns check must reuse
    // the token that was already issued and persisted for this workspace.
    const existing = await base44.asServiceRole.entities.ExternalAccountVerification
      .filter({ business_profile_id: businessProfileId, account_type: accountType }, '-verified_at', 10)
      .catch(() => []);

    // domain_dns: the system issues a cryptographically random verification token,
    // persists it on the record, then performs a live DNS TXT lookup for that exact
    // token. The token is never derived from the workspace id or domain, so knowing
    // them does not let anyone predict it. The first call issues the token (record
    // stays "pending"); the client publishes it, then re-runs this call and the
    // stored token is reused for the check. rotate_token forces a fresh token.
    let dnsLookupError = '';
    let dnsVerificationToken = '';
    if (method === 'domain_dns') {
      const domain = String(body.domain || '').trim();
      if (!domain) {
        return Response.json({ error: 'domain_dns verification requires a domain field.' }, { status: 400 });
      }
      const priorRecord = existing && existing.length > 0 ? existing[0] : null;
      const priorToken = priorRecord && priorRecord.method === 'domain_dns'
        ? String(priorRecord.evidence || '').trim()
        : '';
      const rotate = body.rotate_token === true;
      dnsVerificationToken = !rotate && isValidDnsToken(priorToken)
        ? priorToken
        : generateDnsToken();
      evidence = dnsVerificationToken; // store the system-issued token, not client input
      try {
        const dnsUrl = `https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=TXT`;
        const dnsResp = await fetch(dnsUrl, { headers: { 'Accept': 'application/dns-json' } });
        const dnsData: any = await dnsResp.json();
        const txtRecords: string[] = (dnsData.Answer || [])
          .filter((a: any) => a.type === 16)
          .map((a: any) => String(a.data || '').replace(/^"|"$/g, ''));
        const found = matchDnsToken(txtRecords, dnsVerificationToken);
        if (!found) {
          dnsLookupError = `DNS lookup for ${domain} did not find a TXT record exactly matching the system-issued token. Records found: ${txtRecords.length || 'none'}`;
        }
      } catch (dnsErr: any) {
        dnsLookupError = `DNS lookup failed for ${domain}: ${dnsErr?.message || 'unknown error'}`;
      }
    }

    const now = new Date().toISOString();
    const actorName = user.full_name || user.email || user.id;
    const status = method === 'admin_attestation'
      ? 'attested'
      : (method === 'domain_dns' && dnsLookupError) ? 'pending' : 'verified';

    // Upsert: `existing` was resolved above, before the domain_dns token step,
    // so a previously issued token can be reused for this check.
    const payload: any = {
      business_profile_id: businessProfileId,
      owner_user_id: profile.created_by_id || user.id,
      account_type: accountType,
      account_label: accountLabel || accountType,
      method,
      status,
      evidence,
      reason: method === 'admin_attestation' ? reason : '',
      verified_at: now,
      verified_by: user.id,
      verifier_name: actorName,
    };

    let record;
    if (existing && existing.length > 0) {
      record = await base44.asServiceRole.entities.ExternalAccountVerification
        .update(existing[0].id, payload);
      // Dedup race-created duplicates.
      for (let i = 1; i < existing.length; i++) {
        try { await base44.asServiceRole.entities.ExternalAccountVerification.delete(existing[i].id); } catch (_e) { /* concurrent dedup */ }
      }
    } else {
      record = await base44.asServiceRole.entities.ExternalAccountVerification.create(payload);
    }

    // Admin attestation must write an AuditLog entry.
    let auditLogId = '';
    if (method === 'admin_attestation') {
      const audit = await base44.asServiceRole.entities.AuditLog.create({
        business_profile_id: businessProfileId,
        actor: user.email || user.id,
        action: 'external_account_attested',
        tool: 'saveExternalAccountVerification',
        input_summary: `Admin attested ${accountType} ownership for client ${businessProfileId}`,
        decision: `method=admin_attestation, evidence="${evidence.slice(0, 200)}", reason="${reason.slice(0, 200)}"`,
        result: 'attested',
        external_id: record?.id,
      }).catch(() => null);
      auditLogId = audit?.id || '';
      if (auditLogId) {
        await base44.asServiceRole.entities.ExternalAccountVerification
          .update(record.id, { audit_log_id: auditLogId }).catch(() => {});
      }
    }

    return Response.json({
      ok: true,
      verification: record,
      audit_log_id: auditLogId,
      dns_lookup_error: dnsLookupError || undefined,
      dns_verification_token: dnsVerificationToken || undefined,
    });
  } catch (error: any) {
    const status = error?.status || 500;
    const message = error?.message || 'Could not save external account verification.';
    return Response.json({ error: message }, { status });
  }
}