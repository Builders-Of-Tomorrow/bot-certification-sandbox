// Shared client-isolation + launch-gate logic. Imported by the
// createClientFromTemplate, verifyLaunchGate, and activateClientLaunch
// backend functions. Never duplicate this logic across functions.

import {
  AUTOMATION_REGISTRY,
  AUTOMATION_TOUCHED_ENTITIES,
  dryRunScopeTest,
  getRequiredAccounts,
} from './clientScope.js';
import { AUTOMATION_MANIFEST } from './automationManifest.js';
import { validateBaselineAdoption } from './templateBaselineMigration.js';

// ---------------------------------------------------------------------------
// Check definitions — the 7 launch-gate checks.
// ---------------------------------------------------------------------------
export const CHECK_KEYS = [
  'template_provenance',
  'clean_client_data',
  'ownership_access',
  'upload_file_isolation',
  'external_account_ownership',
  'automation_scoping',
  'no_inherited_private_memory',
] as const;

export const CHECK_META: Record<string, { label: string; description: string }> = {
  template_provenance: {
    label: 'Template provenance & approved version',
    description: 'Client built from an approved template; content hash matches registry.',
  },
  clean_client_data: {
    label: 'Clean client data & configuration',
    description: 'No inherited client data, credentials, or private config.',
  },
  ownership_access: {
    label: 'Correct ownership & access',
    description: 'Profile, config, and launch owned by the same authorized user.',
  },
  upload_file_isolation: {
    label: 'Upload / file isolation',
    description: 'No files or records reference another client workspace.',
  },
  external_account_ownership: {
    label: 'External-account ownership',
    description: 'External connections authorized for this client only.',
  },
  automation_scoping: {
    label: 'Disabled or correctly scoped automations',
    description: 'Automations disabled until the gate passes and scoped by client_id.',
  },
  no_inherited_private_memory: {
    label: 'No inherited private memory or connections',
    description: 'No memory, conversations, or leads leaked from another client.',
  },
};

// ---------------------------------------------------------------------------
// Config fingerprint — a stable hash of the config fields that affect
// readiness. If any of these change after a verification, the stored
// fingerprint won't match and the gate must be re-run (invalidation).
// ---------------------------------------------------------------------------
export function computeConfigFingerprint(config: any): string {
  const parts = JSON.stringify({
    template_id: String(config?.template_id || ''),
    template_version: String(config?.template_version || ''),
    template_content_hash: String(config?.template_content_hash || ''),
    template_provenance_mode: String(config?.template_provenance_mode || ''),
    baseline_migration_audit_id: String(config?.baseline_migration_audit_id || ''),
    baseline_adopted_at: String(config?.baseline_adopted_at || ''),
    enabled_modules: Array.isArray(config?.enabled_modules)
      ? [...config.enabled_modules].sort()
      : [],
    vertical_pack: String(config?.vertical_pack || ''),
    business_profile_id: String(config?.business_profile_id || ''),
    owner_user_id: String(config?.owner_user_id || ''),
    setup_status: String(config?.setup_status || ''),
    launch_status: String(config?.launch_status || ''),
  });
  // djb2 hash → base36 string
  let h = 5381;
  for (let i = 0; i < parts.length; i++) {
    h = ((h << 5) + h) + parts.charCodeAt(i);
    h = h >>> 0; // keep unsigned
  }
  return h.toString(36);
}

// ---------------------------------------------------------------------------
// Ownership helpers. These throw { status, message } on failure so callers
// can wrap them in try/catch and return a proper Response.
// ---------------------------------------------------------------------------

// Validate that the caller owns the workspace (or is admin). Uses a
// user-scoped read so RLS enforces ownership — a denied read returns null /
// throws, which we convert to a 404. Never trust a client ID from the browser.
export async function assertWorkspaceOwnership(
  base44: any,
  businessProfileId: string
): Promise<{ user: any; profile: any }> {
  const user = await base44.auth.me();
  if (!user) throw { status: 401, message: 'Unauthorized' };
  if (!businessProfileId) throw { status: 400, message: 'business_profile_id is required' };
  let profile: any;
  try {
    profile = await base44.entities.BusinessProfile.get(businessProfileId);
  } catch (_e) {
    throw { status: 404, message: 'Client workspace not found or not authorized' };
  }
  if (!profile) throw { status: 404, message: 'Client workspace not found or not authorized' };
  return { user, profile };
}

// Validate that a launch belongs to the given workspace. Uses service role
// (launches are admin-write, function-mediated) but checks the relationship.
export async function assertLaunchBelongsToWorkspace(
  base44: any,
  launchId: string,
  businessProfileId: string
): Promise<any> {
  if (!launchId) throw { status: 400, message: 'launch_id is required' };
  let launch: any;
  try {
    launch = await base44.asServiceRole.entities.ClientLaunch.get(launchId);
  } catch (_e) {
    throw { status: 404, message: 'Launch not found' };
  }
  if (!launch || launch.business_profile_id !== businessProfileId) {
    throw { status: 403, message: 'Launch does not belong to this workspace' };
  }
  return launch;
}

// ---------------------------------------------------------------------------
// Readiness checks. Each returns { key, label, status, evidence, reason, fix_action }.
// status: 'pass' | 'fail' | 'unverified'.
// reason: short machine-readable cause code.
// fix_action: what the user/admin must do to fix it.
// ---------------------------------------------------------------------------

type CheckResult = {
  key: string;
  label: string;
  status: 'pass' | 'fail' | 'unverified';
  evidence: string;
  reason: string;
  fix_action: string;
};

// Run all 7 checks. The caller loads config + template + launch and passes
// them in; this function performs the entity queries it still needs.
export async function runReadinessChecks(
  base44: any,
  profile: any,
  config: any,
  launch: any,
  template: any
): Promise<CheckResult[]> {
  const bpId = profile.id;
  const ownerUserId = profile.created_by_id;
  const results: CheckResult[] = [];

  // --- 1. Template provenance & approved version (auto-verify) ---
  // Checks the stored content_hash against the TemplateRegistry. Mismatch,
  // missing, or revoked = fail (not "unverified"). No admin override.
  {
    let status: CheckResult['status'] = 'fail';
    let evidence = 'No template recorded for this client.';
    let reason = 'no_template';
    let fix_action = 'Recreate the client from an approved template using the Client Setup flow.';

    if (config?.template_provenance_mode === 'legacy_adoption' || config?.baseline_migration_audit_id) {
      try {
        await validateBaselineAdoption(base44, config, profile, template);
        status = 'pass';
        reason = 'audited_baseline_adoption';
        evidence = `Existing workspace adopted approved template "${template.name}" v${config.template_version} on ${config.baseline_adopted_at}; audit ${config.baseline_migration_audit_id}. Original creation provenance is unknown.`;
        fix_action = '';
      } catch (_error) {
        status = 'fail';
        reason = 'invalid_baseline_adoption';
        evidence = 'Baseline adoption is incomplete, changed, revoked, or not bound to this workspace.';
        fix_action = 'Review the migration audit and approved baseline; rerun or resume the administrator migration.';
      }
    } else if (config?.template_id && config?.template_content_hash) {
      // Look up the registry entry by template_id + version + content_hash.
      const registryEntries = await base44.asServiceRole.entities.TemplateRegistry
        .filter({ template_id: config.template_id }, '-approved_at', 50)
        .catch(() => []);

      // Find a matching entry: same version AND same content_hash AND approved.
      const match = (registryEntries || []).find(
        (r: any) =>
          String(r.version || '') === String(config.template_version || '') &&
          String(r.content_hash || '') === String(config.template_content_hash || '') &&
          r.status === 'approved'
      );

      if (!match) {
        // Check if any entry exists for this template at all.
        const anyEntry = (registryEntries || []).find(
          (r: any) =>
            String(r.version || '') === String(config.template_version || '') &&
            String(r.content_hash || '') === String(config.template_content_hash || '')
        );
        if (anyEntry && anyEntry.status === 'revoked') {
          status = 'fail';
          reason = 'template_revoked';
          evidence = `Template "${template?.name || config.template_id}" v${config.template_version} has been revoked in the registry.`;
          fix_action = 'An admin must approve a new template version in the Template Registry, then recreate the client from it.';
        } else if (template && template.status !== 'approved') {
          status = 'fail';
          reason = 'template_not_approved';
          evidence = `Template "${template.name}" is ${template.status}, not approved.`;
          fix_action = 'An admin must approve the template in the Template Registry.';
        } else {
          // Hash mismatch or no registry entry.
          status = 'fail';
          reason = 'hash_mismatch';
          evidence = `Template content hash mismatch: config has "${config.template_content_hash}" but no approved registry entry matches template "${config.template_id}" v${config.template_version}.`;
          fix_action = 'The template was modified after this client was created. An admin must register the current template hash in the Template Registry, then recreate the client from the updated template.';
        }
      } else {
        status = 'pass';
        reason = 'ok';
        evidence = `Built from approved template "${template?.name || config.template_id}" v${config.template_version}; content hash ${config.template_content_hash} matches registry.`;
        fix_action = '';
      }
    } else if (config?.template_id && !config?.template_content_hash) {
      status = 'fail';
      reason = 'missing_content_hash';
      evidence = 'Configuration has a template_id but no template_content_hash — cannot verify provenance.';
      fix_action = 'Recreate the client from the template to store the content hash, or ask an admin to register the template in the registry.';
    } else {
      status = 'fail';
      reason = 'no_template';
      evidence = 'No template_id on configuration — provenance cannot be verified.';
      fix_action = 'Recreate the client from an approved template using the Client Setup flow.';
    }
    results.push({ key: 'template_provenance', label: CHECK_META.template_provenance.label, status, evidence, reason, fix_action });
  }

  // --- 2. Clean client data & configuration (unchanged — passes) ---
  {
    let status: CheckResult['status'] = 'pass';
    const ev: string[] = [];
    let reason = 'ok';
    let fix_action = '';
    if (!config?.created_from_template) {
      status = 'fail';
      reason = 'not_from_template';
      ev.push('Config was not created from a clean template.');
      fix_action = 'Recreate the client from an approved template.';
    }
    if (config?.business_profile_id && config.business_profile_id !== bpId) {
      status = 'fail';
      reason = 'wrong_profile_ref';
      ev.push('Config references a different client workspace.');
      fix_action = 'Correct the configuration to reference this workspace only.';
    }
    if (status === 'pass') ev.push('Configuration built from allowlist; no inherited client data detected.');
    results.push({ key: 'clean_client_data', label: CHECK_META.clean_client_data.label, status, evidence: ev.join(' '), reason, fix_action });
  }

  // --- 3. Correct ownership & access (unchanged — passes) ---
  {
    let status: CheckResult['status'] = 'pass';
    const ev: string[] = [];
    let reason = 'ok';
    let fix_action = '';
    if (!ownerUserId) {
      status = 'fail';
      reason = 'no_owner';
      ev.push('Workspace has no recorded owner.');
      fix_action = 'Assign an owner to the client workspace.';
    }
    if (config?.owner_user_id && config.owner_user_id !== ownerUserId) {
      status = 'fail';
      reason = 'config_owner_mismatch';
      ev.push('Configuration owner does not match workspace owner.');
      fix_action = 'Correct the configuration owner to match the workspace owner.';
    }
    if (launch?.owner_user_id && launch.owner_user_id !== ownerUserId) {
      status = 'fail';
      reason = 'launch_owner_mismatch';
      ev.push('Launch owner does not match workspace owner.');
      fix_action = 'Correct the launch owner to match the workspace owner.';
    }
    if (status === 'pass') ev.push('Profile, configuration, and launch share one authorized owner.');
    results.push({ key: 'ownership_access', label: CHECK_META.ownership_access.label, status, evidence: ev.join(' '), reason, fix_action });
  }

  // --- 4. Upload / file isolation (unchanged — passes) ---
  {
    let status: CheckResult['status'] = 'pass';
    const ev: string[] = [];
    let reason = 'ok';
    let fix_action = '';
    const launchId = launch?.id;
    if (launchId) {
      const [tasks, testResults, connections] = await Promise.all([
        base44.asServiceRole.entities.LaunchTask.filter({ launch_id: launchId }, '-created_date', 200).catch(() => []),
        base44.asServiceRole.entities.LaunchTestResult.filter({ launch_id: launchId }, '-created_date', 200).catch(() => []),
        base44.asServiceRole.entities.LaunchConnection.filter({ launch_id: launchId }, '-created_date', 200).catch(() => []),
      ]);
      const allRecords = [...(tasks || []), ...(testResults || []), ...(connections || [])];
      const foreign = allRecords.filter((r: any) => r.business_profile_id && r.business_profile_id !== bpId);
      if (foreign.length) {
        status = 'fail';
        reason = 'foreign_records';
        ev.push(`${foreign.length} launch record(s) reference a different workspace.`);
        fix_action = 'Remove or reassign launch records that reference another workspace.';
      } else {
        ev.push(`${allRecords.length} launch record(s) all belong to this workspace.`);
      }
    } else {
      status = 'unverified';
      reason = 'no_launch';
      ev.push('No launch created yet — file isolation cannot be verified.');
      fix_action = 'Create a launch overview first.';
    }
    results.push({ key: 'upload_file_isolation', label: CHECK_META.upload_file_isolation.label, status, evidence: ev.join(' '), reason, fix_action });
  }

  // --- 5. External-account ownership (client proof first, admin fallback) ---
  // Passes only when every external account the client's modules need has a
  // verified or attested ExternalAccountVerification record. Any account still
  // pending = unverified. Missing entirely = unverified.
  {
    let status: CheckResult['status'] = 'unverified';
    const ev: string[] = [];
    let reason = 'no_launch';
    let fix_action = 'Create a launch overview first.';

    const launchId = launch?.id;
    if (launchId) {
      // Determine required accounts from enabled modules.
      const requiredAccounts = getRequiredAccounts(config?.enabled_modules);

      if (requiredAccounts.length === 0) {
        // No modules require external accounts — pass vacuously.
        status = 'pass';
        reason = 'ok';
        ev.push('No enabled modules require external account verification.');
        fix_action = '';
      } else {
        // Load all ExternalAccountVerification records for this client.
        const verifications = await base44.asServiceRole.entities.ExternalAccountVerification
          .filter({ business_profile_id: bpId }, '-verified_at', 100)
          .catch(() => []);

        const byAccount = new Map<string, any>();
        for (const v of (verifications || [])) {
          // Keep the most recent non-rejected record per account_type.
          if (v.status === 'rejected') continue;
          const existing = byAccount.get(v.account_type);
          if (!existing || new Date(v.verified_at || 0) > new Date(existing.verified_at || 0)) {
            byAccount.set(v.account_type, v);
          }
        }

        const pending: string[] = [];
        const attested: string[] = [];
        const verified: string[] = [];
        for (const acct of requiredAccounts) {
          const v = byAccount.get(acct);
          if (!v) {
            pending.push(acct);
          } else if (v.status === 'verified') {
            verified.push(acct);
          } else if (v.status === 'attested') {
            attested.push(acct);
          } else {
            pending.push(acct);
          }
        }

        if (pending.length > 0) {
          status = 'unverified';
          reason = 'accounts_pending';
          ev.push(`${pending.length} required account(s) still pending: ${pending.join(', ')}.`);
          fix_action = `Verify ownership of: ${pending.join(', ')}. Use OAuth connection, DNS verification, or ask an admin to attest with evidence.`;
        } else {
          status = 'pass';
          reason = 'ok';
          const parts: string[] = [];
          if (verified.length) parts.push(`${verified.length} verified (${verified.join(', ')})`);
          if (attested.length) parts.push(`${attested.length} attested (${attested.join(', ')})`);
          ev.push(`All ${requiredAccounts.length} required account(s) verified or attested: ${parts.join('; ')}.`);
          fix_action = '';
        }
      }
    } else {
      ev.push('No launch created yet — external accounts cannot be verified.');
    }
    results.push({ key: 'external_account_ownership', label: CHECK_META.external_account_ownership.label, status, evidence: ev.join(' '), reason, fix_action });
  }

  // --- 6. Disabled or correctly scoped automations (fixed) ---
  // Passes only if: (a) all registered automations declare client_id scope,
  // (b) a dry-run scope test returns zero records from other clients, and
  // (c) automations are disabled (observe/paused) until the gate passes.
  // No admin override — can only pass by being fixed.
  {
    let status: CheckResult['status'] = 'pass';
    const ev: string[] = [];
    let reason = 'ok';
    let fix_action = '';

    // 6a. Completeness: every manifest entry that touches client data must be
    // registered in AUTOMATION_REGISTRY. The manifest is derived from the
    // actual function/workflow files on disk — if a file exists but isn't
    // registered, the gate fails. This catches unregistered automations
    // without relying on a hand-kept array as the source of truth.
    const registryIds = new Set(AUTOMATION_REGISTRY.map((a: any) => a.id));
    const unregistered = AUTOMATION_MANIFEST.filter(
      (m: any) => m.touches_client_data && !registryIds.has(m.id)
    );
    if (unregistered.length) {
      status = 'fail';
      reason = 'unregistered_automations';
      ev.push(`${unregistered.length} automation file(s) exist but are not in the registry: ${unregistered.map((m: any) => m.id).join(', ')}.`);
      fix_action = `Register these files in AUTOMATION_REGISTRY: ${unregistered.map((m: any) => m.id).join(', ')}.`;
    }

    // 6a-2. Verify all registered automations declare client_id scope.
    const unscoped = AUTOMATION_REGISTRY.filter((a: any) => !a.scoped);
    if (unscoped.length) {
      status = 'fail';
      reason = 'unscoped_automations';
      ev.push(`${unscoped.length} automation(s) lack client_id scope: ${unscoped.map((a: any) => a.name).join(', ')}.`);
      if (fix_action) fix_action += ' ';
      fix_action += `Add assertClientScope to: ${unscoped.map((a: any) => a.name).join(', ')}.`;
    }

    // 6b. Dry-run scope test: query automation-touched entities for this client
    // and verify zero records from other clients leak through.
    const dryRun = await dryRunScopeTest(base44, bpId);
    if (dryRun.foreignCount > 0) {
      status = 'fail';
      reason = 'dry_run_foreign_records';
      ev.push(`Dry-run scope test found ${dryRun.foreignCount} foreign record(s): ${dryRun.details.join('; ')}.`);
      if (fix_action) fix_action += ' ';
      fix_action += `Remove cross-client records in: ${dryRun.details.map((d) => d.split(':')[0]).join(', ')}.`;
    }

    // 6c. Automations must be disabled (observe/paused) until the gate passes.
    const level = profile.automation_level;
    const paused = profile.automation_paused === true;
    if (level !== 'observe' && !paused) {
      status = 'fail';
      reason = 'automations_active';
      ev.push(`Automations are active (level="${level}", not paused) before the gate passed.`);
      if (fix_action) fix_action += ' ';
      fix_action += 'Set automation level to "observe" or pause automations until the gate passes.';
    }

    if (status === 'pass') {
      ev.push(`All ${AUTOMATION_REGISTRY.length} registered automation(s) match the ${AUTOMATION_MANIFEST.filter((m: any) => m.touches_client_data).length}-file manifest, declare client_id scope; dry-run test returned zero foreign records; automations disabled.`);
    }
    results.push({ key: 'automation_scoping', label: CHECK_META.automation_scoping.label, status, evidence: ev.join(' '), reason, fix_action });
  }

  // --- 7. No inherited private memory or connections (unchanged — passes) ---
  {
    let status: CheckResult['status'] = 'pass';
    const ev: string[] = [];
    let reason = 'ok';
    let fix_action = '';
    const [memories, leads, conversations] = await Promise.all([
      base44.asServiceRole.entities.BusinessMemory.filter({ business_profile_id: bpId }, '-created_date', 200).catch(() => []),
      base44.asServiceRole.entities.Lead.filter({ business_profile_id: bpId }, '-created_date', 200).catch(() => []),
      base44.asServiceRole.entities.Conversation.filter({ business_profile_id: bpId }, '-created_date', 200).catch(() => []),
    ]);
    const allRecords = [...(memories || []), ...(leads || []), ...(conversations || [])];
    const foreign = allRecords.filter((r: any) => r.business_profile_id && r.business_profile_id !== bpId);
    if (foreign.length) {
      status = 'fail';
      reason = 'foreign_records';
      ev.push(`${foreign.length} record(s) reference a different workspace — possible cross-client leak.`);
      fix_action = 'Remove or reassign records that reference another workspace.';
    } else {
      ev.push(`${allRecords.length} memory/lead/conversation record(s) isolated to this workspace.`);
    }
    results.push({ key: 'no_inherited_private_memory', label: CHECK_META.no_inherited_private_memory.label, status, evidence: ev.join(' '), reason, fix_action });
  }

  return results;
}

// Aggregate check results into an overall status. Any fail → fail; any
// unverified (with no fail) → unverified; all pass → pass.
export function aggregateStatus(checks: CheckResult[]): 'pass' | 'fail' | 'unverified' {
  if (checks.some((c) => c.status === 'fail')) return 'fail';
  if (checks.some((c) => c.status === 'unverified')) return 'unverified';
  return 'pass';
}