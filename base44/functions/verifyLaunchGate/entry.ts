import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';
import {
  assertWorkspaceOwnership,
  assertLaunchBelongsToWorkspace,
  runReadinessChecks,
  aggregateStatus,
  computeConfigFingerprint,
} from '../../shared/clientIsolation.ts';

// Run the 7 launch-gate checks for a client workspace + launch, store the
// result as a ClientReadinessCheck, and return the per-check + overall status.
// FAIL and UNVERIFIED block activation. The result is bound to the template +
// config version (fingerprint); changes after a pass invalidate it.

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const businessProfileId = String(body.business_profile_id || '').trim();
    const launchId = String(body.launch_id || '').trim();

    // Validate workspace ownership (RLS-enforced read).
    const { user, profile } = await assertWorkspaceOwnership(base44, businessProfileId);
    if (user.role === 'sales_closer') return Response.json({ error: 'Sales Closers cannot verify client launch readiness.' }, { status: 403 });

    // Validate launch belongs to this workspace (if provided).
    let launch: any = null;
    if (launchId) {
      launch = await assertLaunchBelongsToWorkspace(base44, launchId, businessProfileId);
    }

    // Load the ClientConfiguration for this workspace.
    const configs = await base44.asServiceRole.entities.ClientConfiguration
      .filter({ business_profile_id: businessProfileId }, '-updated_date', 5)
      .catch(() => []);
    const config = (configs || [])[0] || null;

    // Load the template referenced by the config (if any).
    let template: any = null;
    if (config?.template_id) {
      template = await base44.asServiceRole.entities.ClientTemplate
        .get(config.template_id)
        .catch(() => null);
    }

    // Run the 7 checks.
    const checks = await runReadinessChecks(base44, profile, config, launch, template);
    const overall = aggregateStatus(checks);
    const fingerprint = computeConfigFingerprint(config);
    const now = new Date().toISOString();
    const actorName = user.full_name || user.email || user.id;

    const checksWithMeta = checks.map((c) => ({
      ...c,
      checked_at: now,
      checked_by: actorName,
    }));

    // Upsert the readiness check for this workspace (one active record per
    // workspace). Find existing, update or create.
    const existing = await base44.asServiceRole.entities.ClientReadinessCheck
      .filter({ business_profile_id: businessProfileId }, '-verified_at', 5)
      .catch(() => []);

    const payload = {
      business_profile_id: businessProfileId,
      launch_id: launchId || (existing?.[0]?.launch_id || ''),
      owner_user_id: profile.created_by_id || user.id,
      template_id: config?.template_id || '',
      template_version: config?.template_version || '',
      config_fingerprint: fingerprint,
      checks: checksWithMeta,
      overall_status: overall,
      verified_at: now,
      verified_by: actorName,
      // Preserve activation stamp if re-verifying an already-activated client
      // (re-verification after activation invalidates the prior pass).
      activated_at: null,
      activated_by: '',
    };

    let record;
    if (existing && existing.length > 0) {
      record = await base44.asServiceRole.entities.ClientReadinessCheck
        .update(existing[0].id, payload);
      // Dedup any race-created duplicates.
      for (let i = 1; i < existing.length; i++) {
        try { await base44.asServiceRole.entities.ClientReadinessCheck.delete(existing[i].id); } catch (_e) { /* concurrent dedup */ }
      }
    } else {
      record = await base44.asServiceRole.entities.ClientReadinessCheck.create(payload);
    }

    return Response.json({
      ok: true,
      overall_status: overall,
      checks: checksWithMeta,
      config_fingerprint: fingerprint,
      record_id: record?.id,
    });
  } catch (error: any) {
    const status = error?.status || 500;
    const message = error?.message || 'Could not verify launch gate.';
    return Response.json({ error: message }, { status });
  }
}