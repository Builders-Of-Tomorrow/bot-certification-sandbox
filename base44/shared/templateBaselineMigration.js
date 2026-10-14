import { computeTemplateContentHash } from './clientScope.js';

// Adoption is an explicit, audited change of baseline, never a claim about
// historical creation. This helper never creates/replaces a workspace.
const ACTION = 'legacy_template_baseline_adopted';
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const sorted = value => Array.isArray(value) ? [...value].sort() : [];
export function baselineBinding(config) {
  return JSON.stringify({
    configuration_id: config.id, business_profile_id: config.business_profile_id,
    owner_user_id: config.owner_user_id, modules: sorted(config.enabled_modules),
    vertical_pack: config.vertical_pack, website_required: config.website_required === true,
    template_id: config.template_id || '', template_version: config.template_version || '',
    template_content_hash: config.template_content_hash || '',
  });
}
function compatible(config, profile, template) {
  if (!config?.id || !profile?.id || config.business_profile_id !== profile.id ||
      !profile.created_by_id || config.owner_user_id !== profile.created_by_id ||
      (profile.client_configuration_id && profile.client_configuration_id !== config.id)) {
    fail(409, 'Configuration and workspace ownership/linkage do not match.');
  }
  if (JSON.stringify(sorted(config.enabled_modules)) !== JSON.stringify(sorted(template.modules)) ||
      !template.vertical_packs?.includes(config.vertical_pack) ||
      (config.website_required === true) !== (template.default_config?.website_required === true)) {
    fail(409, 'Existing configuration differs from the approved baseline; review differences first.');
  }
}
async function approvedTemplate(base44, templateId) {
  const template = await base44.asServiceRole.entities.ClientTemplate.get(templateId);
  if (template?.status !== 'approved') fail(409, 'Template is not approved.');
  const hash = computeTemplateContentHash(template);
  const entries = await base44.asServiceRole.entities.TemplateRegistry.filter({
    template_id: template.id, version: String(template.version), content_hash: hash,
  }, '-approved_at', 100);
  if (!entries.some(row => row.status === 'approved') || entries.some(row => row.status === 'revoked')) {
    fail(409, 'Current template content has no unrevoked approved registry entry.');
  }
  return { template, hash };
}
export async function validateBaselineAdoption(base44, config, profile, template, allowPrepared = false) {
  if (config?.template_provenance_mode !== 'legacy_adoption' || !config.baseline_migration_audit_id) {
    fail(409, 'Audited baseline adoption is missing.');
  }
  compatible(config, profile, template);
  const audit = await base44.asServiceRole.entities.AuditLog.get(config.baseline_migration_audit_id);
  let evidence;
  try { evidence = JSON.parse(audit.evidence); } catch { fail(409, 'Invalid adoption evidence.'); }
  if (audit.action !== ACTION || audit.business_profile_id !== profile.id ||
      audit.external_id !== config.id || !audit.actor ||
      !(audit.result === 'completed' || (allowPrepared && audit.result === 'prepared')) ||
      evidence.binding !== baselineBinding(config) ||
      evidence.adopted_at !== config.baseline_adopted_at ||
      evidence.original_configuration?.id !== config.id ||
      evidence.original_configuration?.business_profile_id !== profile.id ||
      evidence.original_configuration?.owner_user_id !== profile.created_by_id ||
      evidence.original_configuration?.template_id ||
      evidence.original_configuration?.template_version ||
      evidence.original_configuration?.template_content_hash ||
      !evidence.reason || !evidence.attempt_id) {
    fail(409, 'Adoption audit does not match this configuration and workspace.');
  }
  const approved = await approvedTemplate(base44, template.id);
  if (approved.hash !== config.template_content_hash ||
      String(template.version) !== config.template_version) fail(409, 'Adopted template changed.');
  return audit;
}
export async function adoptLegacyTemplateBaseline(base44, user, body) {
  if (!user) fail(401, 'Unauthorized');
  if (user.role !== 'admin') fail(403, 'Only admins can adopt a template baseline.');
  const configId = String(body.configuration_id || '').trim();
  const profileId = String(body.business_profile_id || '').trim();
  const templateId = String(body.template_id || '').trim();
  const reason = String(body.reason || '').trim().slice(0, 1000);
  const attemptId = String(body.migration_attempt_id || '').trim().slice(0, 100);
  if (!configId || !profileId || !templateId || !reason || !attemptId) {
    fail(400, 'Configuration, workspace, template, reason and migration_attempt_id are required.');
  }
  // Use caller-scoped reads before service-role audit/template operations.
  const config = await base44.entities.ClientConfiguration.get(configId);
  const profile = await base44.entities.BusinessProfile.get(profileId);
  const { template, hash } = await approvedTemplate(base44, templateId);
  compatible(config, profile, template);
  if (profile.automation_level !== 'observe' && profile.automation_paused !== true) {
    fail(409, 'Pause automation before adopting a baseline.');
  }
  const configs = await base44.asServiceRole.entities.ClientConfiguration.filter({ business_profile_id: profileId }, '-updated_date', 2);
  if (configs.length !== 1 || configs[0].id !== config.id) fail(409, 'Workspace configuration is ambiguous.');
  const launches = await base44.asServiceRole.entities.ClientLaunch.filter({ business_profile_id: profileId }, '-updated_date', 100);
  if (config.launch_status === 'launched' || launches.some(row => row.stage === 'live' || row.stage === 'weekly_improvement')) {
    fail(409, 'Active launches require a separately reviewed migration.');
  }
  if (config.template_provenance_mode === 'legacy_adoption') {
    if (config.template_id !== templateId) fail(409, 'A different baseline has already been adopted.');
    const audit = await validateBaselineAdoption(base44, config, profile, template, true);
    const evidence = JSON.parse(audit.evidence);
    if (evidence.attempt_id !== attemptId) fail(409, 'Resume using the original migration attempt.');
    if (body.dry_run === false && audit.result === 'prepared') {
      await base44.asServiceRole.entities.AuditLog.update(audit.id, { result: 'completed' });
    }
    return { ok: true, dry_run: body.dry_run !== false, replayed: true, configuration: config, audit_id: audit.id };
  }
  if (config.template_id || config.template_version || config.template_content_hash ||
      config.baseline_migration_audit_id || config.template_provenance_mode) {
    fail(409, 'This repair only accepts legacy configurations with missing provenance.');
  }
  if (config.created_from_template !== true) fail(409, 'Clean configuration review is required before adoption.');
  const expectedUpdatedAt = config.updated_date || config.created_date;
  const plan = {
    configuration_id: config.id, business_profile_id: profile.id,
    template_id: template.id, template_version: String(template.version), template_content_hash: hash,
    expected_updated_at: expectedUpdatedAt, migration_attempt_id: attemptId,
    preserved: ['workspace IDs', 'owner', 'modules', 'branding', 'leads', 'missions', 'launch records', 'history'],
  };
  if (body.dry_run !== false) return { ok: true, dry_run: true, plan };
  if (body.confirm_existing_workspace !== true || !expectedUpdatedAt || body.expected_updated_at !== expectedUpdatedAt) {
    fail(409, 'Review the dry-run plan and confirm its current configuration revision.');
  }
  // Snapshot is written BEFORE changing provenance. A failed audit write leaves
  // configuration untouched; a failed completion leaves the gate blocked.
  const now = new Date().toISOString();
  const patch = {
    template_id: template.id, template_version: String(template.version), template_content_hash: hash,
    template_provenance_mode: 'legacy_adoption', baseline_adopted_at: now,
  };
  const audit = await base44.asServiceRole.entities.AuditLog.create({
    business_profile_id: profile.id, actor: user.email || user.id,
    action: ACTION, tool: 'saveClientConfiguration',
    input_summary: 'Adopt approved baseline for existing legacy workspace; original creation provenance remains unknown.',
    external_id: config.id, event_at: now, result: 'prepared',
    evidence: JSON.stringify({
      attempt_id: attemptId, reason, adopted_at: now,
      binding: baselineBinding({ ...config, ...patch }), original_configuration: config,
    }),
  });
  if (!audit?.id) fail(503, 'Audit snapshot could not be persisted.');
  const current = await base44.entities.ClientConfiguration.get(config.id);
  if (JSON.stringify(current) !== JSON.stringify(config)) fail(409, 'Configuration changed during review; rerun dry-run.');
  const updated = await base44.asServiceRole.entities.ClientConfiguration.update(config.id, {
    ...patch, baseline_migration_audit_id: audit.id,
  });
  await validateBaselineAdoption(base44, updated, profile, template, true);
  await base44.asServiceRole.entities.AuditLog.update(audit.id, { result: 'completed' });
  return { ok: true, dry_run: false, configuration: updated, audit_id: audit.id, requires_gate_verification: true };
}
