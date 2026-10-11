import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import {
  assertWorkspaceOwnership,
  assertLaunchBelongsToWorkspace,
  runReadinessChecks,
  aggregateStatus,
  computeConfigFingerprint,
} from '../../shared/clientIsolation.ts';

// Activate a client launch. Blocked unless the launch gate passes AND the
// config has not changed since verification (fingerprint match). Guards
// against concurrent activation via an atomic conditional update. Admin-only.

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') {
      return Response.json({ error: 'Only admins can activate a client launch.' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const businessProfileId = String(body.business_profile_id || '').trim();
    const launchId = String(body.launch_id || '').trim();
    if (!businessProfileId || !launchId) {
      return Response.json({ error: 'business_profile_id and launch_id are required' }, { status: 400 });
    }

    // Validate workspace ownership + launch relationship.
    const { profile } = await assertWorkspaceOwnership(base44, businessProfileId);
    const launch = await assertLaunchBelongsToWorkspace(base44, launchId, businessProfileId);

    // Load the latest readiness check for this workspace.
    const checks = await base44.asServiceRole.entities.ClientReadinessCheck
      .filter({ business_profile_id: businessProfileId }, '-verified_at', 5)
      .catch(() => []);
    const readiness = (checks || [])[0];
    if (!readiness) {
      return Response.json({ error: 'No verification run — run the launch gate first.' }, { status: 409 });
    }

    // Block if already activated.
    if (readiness.activated_at) {
      return Response.json({ error: 'This client launch is already activated.', activated_at: readiness.activated_at }, { status: 409 });
    }

    // Revalidate: recompute the config fingerprint and compare to the stored
    // one. A mismatch means the config changed after verification → block.
    const configs = await base44.asServiceRole.entities.ClientConfiguration
      .filter({ business_profile_id: businessProfileId }, '-updated_date', 5)
      .catch(() => []);
    const config = (configs || [])[0] || null;
    const currentFingerprint = computeConfigFingerprint(config);
    if (readiness.config_fingerprint !== currentFingerprint) {
      return Response.json({
        error: 'Configuration changed since verification — re-run the launch gate before activating.',
        stored_fingerprint: readiness.config_fingerprint,
        current_fingerprint: currentFingerprint,
      }, { status: 409 });
    }

    // Re-run the checks live (defense in depth — the stored result could be
    // stale even with a matching fingerprint if non-fingerprinted state changed).
    let template: any = null;
    if (config?.template_id) {
      template = await base44.asServiceRole.entities.ClientTemplate
        .get(config.template_id)
        .catch(() => null);
    }
    const liveChecks = await runReadinessChecks(base44, profile, config, launch, template);
    const liveOverall = aggregateStatus(liveChecks);
    if (liveOverall !== 'pass') {
      const failed = liveChecks.filter((c) => c.status !== 'pass');
      return Response.json({
        error: 'Live revalidation failed — one or more checks do not pass.',
        overall_status: liveOverall,
        failed_checks: failed,
      }, { status: 409 });
    }

    // Concurrent-activation guard: atomically claim the readiness record by
    // setting activated_at only if it is still null. updateMany with a filter
    // {id, activated_at: null} ensures only one concurrent caller wins.
    const now = new Date().toISOString();
    const actorName = user.full_name || user.email || user.id;
    const claim = await base44.asServiceRole.entities.ClientReadinessCheck.updateMany(
      { id: readiness.id, activated_at: null },
      { $set: { activated_at: now, activated_by: actorName } }
    );
    if (!claim || claim.updated === 0) {
      return Response.json({ error: 'Concurrent activation detected — this launch was activated by another action.' }, { status: 409 });
    }

    // Advance the launch stage to "live".
    const updatedLaunch = await base44.asServiceRole.entities.ClientLaunch
      .update(launchId, { stage: 'live', last_updated_by: actorName })
      .catch(() => null);

    // Audit.
    await base44.asServiceRole.entities.AuditLog.create({
      business_profile_id: businessProfileId,
      actor: user.email || user.id,
      action: 'client_launch_activated',
      tool: 'activate_client_launch',
      input_summary: `Launch ${launchId} activated after gate passed (fingerprint ${currentFingerprint}).`,
      result: 'completed',
      external_id: readiness.id,
    }).catch(() => {});

    return Response.json({
      ok: true,
      activated_at: now,
      launch: updatedLaunch,
    });
  } catch (error: any) {
    const status = error?.status || 500;
    const message = error?.message || 'Could not activate client launch.';
    return Response.json({ error: message }, { status });
  }
}
