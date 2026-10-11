import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { getVerificationTier, canUpgradeTier, isRealSystemSource, hasEmptyEvidence, isCreatorOrRequester, ALLOWED_SYSTEM_SOURCES } from '../../shared/proofVerification.js';
import { applyProofTrustImpact } from '../../shared/trust.js';
import { syncMemoryProvenance } from '../../shared/memoryProvenance.js';

// Maps opportunity category → trust capability (same mapping as recordOutcome).
const CAT_CAP = {
  sales: 'lead_follow_up', marketing: 'email_marketing', seo: 'seo', website: 'website_changes',
  reputation: 'reviews', operations: 'customer_service', competitive: 'email_marketing', financial: 'payments'
};

// Upgrade or reject the verification tier of a ProofEntry.
//
// Tiers: potential → unverified → owner_verified → system_verified
//        Any non-rejected tier → rejected (terminal)
//
// Key rule: Owner → System is an UPGRADE in evidence quality, not another sale.
// The entry's revenue_attributed stays the same, so total verified value
// never double-counts the same business outcome.
//
// Duplicate system verification (same system_ref on a different entry) is
// rejected with 409 to prevent counting the same external transaction twice.

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role === 'sales_closer') return Response.json({ error: 'Sales Closers cannot verify proof.' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const proofEntryId = String(body.proof_entry_id || '').trim();
    const newTier = String(body.verification_tier || '').trim();
    const evidence = String(body.evidence || '').trim();
    const systemSource = String(body.system_source || '').trim();
    const systemRef = String(body.system_ref || '').trim();
    const reason = String(body.reason || body.evidence || '').trim();

    if (!proofEntryId) return Response.json({ error: 'proof_entry_id is required' }, { status: 400 });

    const validTiers = ['potential', 'unverified', 'owner_verified', 'system_verified', 'rejected'];
    if (!validTiers.includes(newTier)) {
      return Response.json({ error: `verification_tier must be one of: ${validTiers.join(', ')}` }, { status: 400 });
    }

    // Rule 1: Only real external systems can set system_verified.
    // 'manual' is not allowed — a logged-in user clicking a button can never
    // set system_verified. Must be a CRM booking, invoice, payment, or calendar booking.
    if (newTier === 'system_verified') {
      if (!isRealSystemSource(systemSource)) {
        return Response.json({
          error: `system_verified requires a real external source (${ALLOWED_SYSTEM_SOURCES.join(', ')}). Manual verification is not allowed.`
        }, { status: 400 });
      }
      if (!systemRef || systemRef.trim().length < 3) {
        return Response.json({
          error: 'system_verified requires a non-empty evidence reference (record ID or link).'
        }, { status: 400 });
      }
    }

    const entry = await base44.entities.ProofEntry.get(proofEntryId).catch(() => null);
    if (!entry) return Response.json({ error: 'Proof entry not found' }, { status: 404 });

    const currentTier = getVerificationTier(entry);

    // Rejection: admin only
    if (newTier === 'rejected' && user.role !== 'admin') {
      return Response.json({ error: 'Only admins can reject proof entries.' }, { status: 403 });
    }

    // Owner verification: workspace owner or admin
    if (newTier === 'owner_verified' && user.role !== 'admin' && entry.created_by_id !== user.id && entry.owner_user_id !== user.id) {
      return Response.json({ error: 'Only the workspace owner or admin can owner-verify.' }, { status: 403 });
    }

    // Owner-reported figures were typed in by the owner, so the owner cannot
    // also be the one who verifies them. Admin or system verification only.
    if (newTier === 'owner_verified' && entry.owner_reported && user.role !== 'admin') {
      return Response.json({ error: 'You entered these figures yourself, so they need to be verified by an admin or a connected system.' }, { status: 403 });
    }

    // System verification: admin only (external system integration)
    if (newTier === 'system_verified' && user.role !== 'admin') {
      return Response.json({ error: 'Only admins can system-verify via external systems.' }, { status: 403 });
    }

    // Rule 6: Separation of duties — the same user who created or requested
    // an entry cannot be the one who promotes it to system_verified.
    if (newTier === 'system_verified' && isCreatorOrRequester(entry, user)) {
      return Response.json({
        error: 'Separation of duties: you cannot system-verify an entry you created or requested. Another admin must verify it.'
      }, { status: 403 });
    }

    // Idempotent: already at this tier (check before Rule 7 so re-verifying
    // an entry already at this tier is a no-op, not a Rule 7 violation)
    if (currentTier === newTier) {
      return Response.json({ ok: true, idempotent: true, verification_tier: newTier, entry });
    }

    // Rule 7: If evidence indicates empty/null/no data, block promotion past unverified.
    if (newTier !== 'rejected' && newTier !== 'unverified' && newTier !== 'potential' && hasEmptyEvidence(entry)) {
      return Response.json({
        error: 'This entry cannot be promoted past unverified because the evidence indicates empty or null data.'
      }, { status: 400 });
    }

    // Duplicate system verification: same system_ref on a DIFFERENT entry
    if (newTier === 'system_verified' && systemRef) {
      const duplicates = await base44.asServiceRole.entities.ProofEntry
        .filter({ system_verification_ref: systemRef }, '-created_date', 10)
        .catch(() => []);
      const otherEntry = duplicates.find((d: any) => d.id !== proofEntryId);
      if (otherEntry) {
        return Response.json({
          error: `System reference "${systemRef}" already verified proof entry ${otherEntry.id}. Duplicate verification rejected to prevent double-counting.`,
          duplicate_of: otherEntry.id,
        }, { status: 409 });
      }
    }

    // Validate upgrade path
    if (!canUpgradeTier(currentTier, newTier)) {
      return Response.json({
        error: `Cannot change tier from "${currentTier}" to "${newTier}". Rejected entries cannot be upgraded. Downgrades are not allowed (use reject instead).`,
      }, { status: 400 });
    }

    const now = new Date().toISOString();
    const actor = user.email || user.id;

    const historyEntry = {
      at: now,
      from_tier: currentTier,
      to_tier: newTier,
      actor,
      reason: reason.slice(0, 1000),
      evidence: evidence.slice(0, 1000),
      system_source: systemSource || '',
      system_ref: systemRef || '',
    };

    const update: any = {
      verification_tier: newTier,
      verification_history: [...(entry.verification_history || []), historyEntry],
    };

    if (newTier === 'system_verified') {
      update.system_verification_source = systemSource;
      update.system_verification_ref = systemRef;
    }

    if (newTier === 'rejected') {
      update.disputed = true;
    }

    const updated = await base44.asServiceRole.entities.ProofEntry.update(proofEntryId, update);

    // ── Proof → Memory: sync verification provenance on linked BusinessMemory ──
    // Updates the SAME memory record (found by proof_entry_id) — no duplicates.
    // Provenance only: no Trust, revenue, or Proof side effects.
    const memorySync = await syncMemoryProvenance(base44, proofEntryId, newTier).catch(() => null);

    // ── Proof → Trust: apply the verification-quality trust impact ──
    // This is the ONLY place where verification tier changes adjust Trust.
    // The delta is incremental (new tier weight − applied tier weight), so
    // owner→system is an evidence upgrade, not a second success.
    let trustResult = null;
    try {
      // Resolve the trust capability from the linked opportunity category.
      let capability = 'customer_service';
      const opportunityId = entry.opportunity_id || '';
      if (opportunityId) {
        const opp = await base44.entities.Opportunity.get(opportunityId).catch(() => null);
        if (opp?.category && CAT_CAP[opp.category]) capability = CAT_CAP[opp.category];
      }
      trustResult = await applyProofTrustImpact(base44.asServiceRole, {
        proofEntryId,
        missionId: entry.mission_id || '',
        agent: entry.agent || '',
        newTier,
        outcome: entry.actual_outcome || '',
        evidenceSource: systemSource || evidence || '',
        actor,
        capability,
        business_profile_id: entry.business_profile_id || '',
        owner_user_id: entry.owner_user_id || entry.created_by_id || '',
      });
    } catch (trustErr) {
      // Trust impact failure must not roll back the verification upgrade.
      // Log and continue — the verification itself succeeded.
      await base44.asServiceRole.entities.AuditLog.create({
        business_profile_id: entry.business_profile_id || '',
        proof_entry_id: proofEntryId,
        actor,
        action: 'proof_trust_impact_failed',
        tool: 'upgradeProofVerification',
        input_summary: `Trust impact failed for ${proofEntryId}: ${String(trustErr?.message || trustErr).slice(0, 200)}`,
        result: 'failed',
        error: String(trustErr?.message || trustErr),
      }).catch(() => {});
    }

    await base44.asServiceRole.entities.AuditLog.create({
      business_profile_id: entry.business_profile_id || '',
      proof_entry_id: proofEntryId,
      actor,
      action: `proof_verification_${newTier}`,
      tool: 'upgradeProofVerification',
      input_summary: `Proof "${entry.action}" tier: ${currentTier} → ${newTier}`,
      decision: evidence.slice(0, 200) || `system: ${systemSource}`,
      result: newTier,
      external_id: proofEntryId,
    }).catch(() => {});

    return Response.json({ ok: true, verification_tier: newTier, previous_tier: currentTier, entry: updated, trust: trustResult });
  } catch (error: any) {
    return Response.json({ error: error.message || 'Could not upgrade proof verification.' }, { status: error?.status || 500 });
  }
}