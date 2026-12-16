import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { computeTemplateContentHash } from '../../shared/clientScope.js';

// TEST FUNCTION — sets up test data for the /dev/hardening-check page.
// Creates a test ClientTemplate, TemplateRegistry entry, and 2
// ExternalAccountVerification records (one owned by the sales_closer, one
// by a fake user). Also supports action='audit' to return recent AuditLog
// entries for the test tools. Idempotent — safe to call multiple times.
// Will be deleted after hardening verification.
//
// AUTHORIZATION
// - action='audit' reads AuditLog, which is admin-only by RLS, so it is
//   admin-only here too. The designated test account may create harness
//   fixtures, but it must never become a non-admin window into audit entries
//   belonging to other users.
// - action='setup' is open to admins and the designated test account, because
//   the page's sales_closer RLS checks need fixture rows to read.

const SALES_CLOSER_ID = '6acc34b3546d02940c189f28';
const OTHER_USER_ID = 'other-hardening-test-user';
const BP_ID = '6abfe1d2ada701cde0229089';

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const isAdmin = user.role === 'admin';
    // The designated test account may create harness fixtures, but nothing more.
    const isDesignatedTester = user.id === SALES_CLOSER_ID;

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || 'setup').trim();

    // --- Audit lookup: return recent AuditLog entries for the test tools ---
    // Admin-only: AuditLog RLS restricts reads to admins, and this endpoint must
    // not become a non-admin window into other users' audit entries.
    if (action === 'audit') {
      if (!isAdmin) {
        return Response.json({ error: 'Forbidden — audit entries are admin-only' }, { status: 403 });
      }
      const logs = await base44.asServiceRole.entities.AuditLog
        .list('-created_date', 50)
        .catch(() => []);
      const testLogs = (logs || []).filter((l: any) =>
        l.tool === 'manageTemplateRegistry' || l.tool === 'saveExternalAccountVerification'
      ).slice(0, 20);
      return Response.json({
        audit_logs: testLogs.map((l: any) => ({
          id: l.id,
          action: l.action,
          tool: l.tool,
          actor: l.actor,
          result: l.result,
          input_summary: (l.input_summary || '').slice(0, 120),
          created_date: l.created_date,
        })),
      });
    }

    // --- Setup: create test data if it doesn't exist ---
    // Fixture creation only — never a read of anyone else's records.
    if (!isAdmin && !isDesignatedTester) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    // 1. Test ClientTemplate (approved)
    let testTemplate = await base44.asServiceRole.entities.ClientTemplate
      .filter({ name: 'HARDENING-TEST-TEMPLATE' }, '-created_date', 5)
      .catch(() => []);
    if (!testTemplate || testTemplate.length === 0) {
      testTemplate = [await base44.asServiceRole.entities.ClientTemplate.create({
        name: 'HARDENING-TEST-TEMPLATE',
        version: '1.0',
        status: 'approved',
        approved_by: user.id,
        approved_at: new Date().toISOString(),
        modules: ['executive', 'business_twin'],
        vertical_packs: ['general'],
        default_config: { vertical_pack: 'general', website_required: false, automation_level: 'observe' },
        launch_task_templates: [],
      })];
    }

    // 2. Test TemplateRegistry entry
    const contentHash = computeTemplateContentHash(testTemplate[0]);
    let testRegistry = await base44.asServiceRole.entities.TemplateRegistry
      .filter({ template_id: testTemplate[0].id, content_hash: contentHash }, '-approved_at', 5)
      .catch(() => []);
    if (!testRegistry || testRegistry.length === 0) {
      testRegistry = [await base44.asServiceRole.entities.TemplateRegistry.create({
        template_id: testTemplate[0].id,
        template_name: testTemplate[0].name,
        version: '1.0',
        content_hash: contentHash,
        status: 'approved',
        approved_by: user.id,
        approved_at: new Date().toISOString(),
      })];
    }

    // 3. ExternalAccountVerification: owned by sales_closer
    let ownRecord = await base44.asServiceRole.entities.ExternalAccountVerification
      .filter({ owner_user_id: SALES_CLOSER_ID, account_label: 'HARDENING-TEST-OWN' }, '-created_date', 5)
      .catch(() => []);
    if (!ownRecord || ownRecord.length === 0) {
      ownRecord = [await base44.asServiceRole.entities.ExternalAccountVerification.create({
        business_profile_id: BP_ID,
        owner_user_id: SALES_CLOSER_ID,
        account_type: 'google',
        account_label: 'HARDENING-TEST-OWN',
        method: 'oauth',
        status: 'verified',
        evidence: 'test-oauth-token',
        verified_at: new Date().toISOString(),
        verified_by: SALES_CLOSER_ID,
        verifier_name: 'Sales Closer (test)',
      })];
    }

    // 4. ExternalAccountVerification: owned by other (fake) user
    let otherRecord = await base44.asServiceRole.entities.ExternalAccountVerification
      .filter({ owner_user_id: OTHER_USER_ID, account_label: 'HARDENING-TEST-OTHER' }, '-created_date', 5)
      .catch(() => []);
    if (!otherRecord || otherRecord.length === 0) {
      otherRecord = [await base44.asServiceRole.entities.ExternalAccountVerification.create({
        business_profile_id: BP_ID,
        owner_user_id: OTHER_USER_ID,
        account_type: 'google',
        account_label: 'HARDENING-TEST-OTHER',
        method: 'oauth',
        status: 'verified',
        evidence: 'test-oauth-token-other',
        verified_at: new Date().toISOString(),
        verified_by: OTHER_USER_ID,
        verifier_name: 'Other User (test)',
      })];
    }

    return Response.json({
      test_template_id: testTemplate[0].id,
      test_registry_id: testRegistry[0].id,
      own_record_id: ownRecord[0].id,
      other_record_id: otherRecord[0].id,
      sales_closer_id: SALES_CLOSER_ID,
      other_user_id: OTHER_USER_ID,
      business_profile_id: BP_ID,
    });
  } catch (error: any) {
    return Response.json({ error: error.message || 'Setup failed' }, { status: 500 });
  }
}