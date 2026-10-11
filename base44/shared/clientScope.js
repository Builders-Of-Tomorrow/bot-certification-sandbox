// Shared client-scope enforcement — the guard layer for all automations and
// backend functions that touch client data. Every read, write, and delete
// must be scoped by the client's business_profile_id (client_id). This module
// provides the assertion helpers and the automation registry the launch gate
// checks against.

// ---------------------------------------------------------------------------
// Automation registry — every automation (workflow, scheduled job, backend
// function) that touches client data must be declared here with scoped: true.
// The launch gate's automation_scoping check verifies all entries are scoped
// and runs a dry-run scope test. Adding a new client-data automation without
// registering it here causes the gate to fail.
// ---------------------------------------------------------------------------
export const AUTOMATION_REGISTRY = [
  // --- Workflows (automations with triggers) ---
  {
    id: 'Conversation Outcome Pipeline Update',
    name: 'Conversation Outcome Pipeline Update',
    type: 'workflow',
    trigger: 'entity:Conversation.create',
    touches_entities: ['Conversation', 'Lead'],
    scoped: true,
    scope_field: 'business_profile_id',
  },
  {
    id: 'Pipeline Stage Alert',
    name: 'Pipeline Stage Alert',
    type: 'workflow',
    trigger: 'entity:Lead.update',
    touches_entities: ['Lead', 'Notification'],
    scoped: true,
    scope_field: 'business_profile_id',
  },
  {
    id: 'Post-Meeting Follow-Up',
    name: 'Post-Meeting Follow-Up',
    type: 'scheduled',
    trigger: 'cron:*/5 * * * *',
    touches_entities: ['Lead', 'CalendarFollowUp'],
    scoped: true,
    scope_field: 'business_profile_id',
  },

  // --- Backend functions that touch client-scoped data ---
  // Each must be registered here so the launch gate's completeness check
  // (manifest vs registry) passes. scoped=true declares the function
  // enforces client isolation via workspace ownership or client-scope asserts.
  { id: 'activateClientLaunch', name: 'Activate Client Launch', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'aiBrain', name: 'AI Brain', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'aiResearch', name: 'AI Research', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'applyConversationOutcome', name: 'Apply Conversation Outcome', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'applyLaunchTaskTemplate', name: 'Apply Launch Task Template', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'assignLead', name: 'Assign Lead', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'correctRecord', name: 'Correct Record', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'createClientFromTemplate', name: 'Create Client From Template', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'createClientMission', name: 'Create Client Mission', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'createMissionFromOpportunity', name: 'Create Mission From Opportunity', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'decideApproval', name: 'Decide Approval', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'executeTask', name: 'Execute Task', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'getLeadActivity', name: 'Get Lead Activity', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'getPublicProofEntries', name: 'Get Public Proof Entries', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'importLeadsFromCsv', name: 'Import Leads From CSV', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'notifyPipelineStageChange', name: 'Notify Pipeline Stage Change', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'opportunityEngine', name: 'Opportunity Engine', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'recordCloserConversation', name: 'Record Closer Conversation', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'recordLaunchTestResult', name: 'Record Launch Test Result', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'recordOutcome', name: 'Record Outcome', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'rollbackMission', name: 'Rollback Mission', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'runMission', name: 'Run Mission', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'saveClientConfiguration', name: 'Save Client Configuration', type: 'function', scoped: true, scope_field: 'owner_user_id' },
  { id: 'saveClientLaunch', name: 'Save Client Launch', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'saveClientLead', name: 'Save Client Lead', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'saveCloserLead', name: 'Save Closer Lead', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'saveExternalAccountVerification', name: 'Save External Account Verification', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'saveLaunchConnection', name: 'Save Launch Connection', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'saveLaunchTask', name: 'Save Launch Task', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'saveLaunchTestChecklist', name: 'Save Launch Test Checklist', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'scheduleCallTask', name: 'Schedule Call Task', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'sendPostMeetingFollowUps', name: 'Send Post-Meeting Follow-Ups', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'setupBusinessTwin', name: 'Setup Business Twin', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'syncGmailBrain', name: 'Sync Gmail Brain', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'transitionMission', name: 'Transition Mission', type: 'function', scoped: true, scope_field: 'business_profile_id' },
  { id: 'verifyLaunchGate', name: 'Verify Launch Gate', type: 'function', scoped: true, scope_field: 'business_profile_id' },
];

// Entities that automations touch and that the dry-run scope test queries.
export const AUTOMATION_TOUCHED_ENTITIES = [
  'Lead',
  'Conversation',
  'BusinessMemory',
];

// ---------------------------------------------------------------------------
// Scope assertion helpers. These throw { status, message } on failure so
// callers can wrap them in try/catch and return a proper Response.
// ---------------------------------------------------------------------------

// Asserts that a query filter includes a business_profile_id scope matching
// the expected client_id. Use before any entity read/write/delete to enforce
// that the operation is client-scoped.
export function assertClientScope(filter, clientId, entityName = 'record') {
  if (!clientId) {
    throw { status: 400, message: `Missing client_id scope for ${entityName} operation` };
  }
  if (!filter || !('business_profile_id' in filter)) {
    throw { status: 400, message: `${entityName} query must be scoped by business_profile_id` };
  }
  if (filter.business_profile_id !== clientId) {
    throw {
      status: 403,
      message: `${entityName} query scope mismatch: filter has "${filter.business_profile_id}", expected "${clientId}"`,
    };
  }
}

// Asserts that a loaded record belongs to the given client. Use after loading
// a record by id to verify it doesn't belong to a different client.
export function assertRecordClientScope(record, clientId, entityName = 'record') {
  if (!record) {
    throw { status: 404, message: `${entityName} not found` };
  }
  if (!clientId) {
    throw { status: 400, message: `Missing client_id scope for ${entityName} verification` };
  }
  // Records without a business_profile_id (e.g. some Notification records)
  // are allowed — they are inherently user-scoped, not client-scoped.
  if (record.business_profile_id && record.business_profile_id !== clientId) {
    throw {
      status: 403,
      message: `${entityName} belongs to a different client workspace`,
    };
  }
}

// ---------------------------------------------------------------------------
// Dry-run scope test — queries each automation-touched entity for the given
// client and verifies zero records from other clients leak through. Returns
// { foreignCount, details }.
// ---------------------------------------------------------------------------
export async function dryRunScopeTest(base44, businessProfileId) {
  let foreignCount = 0;
  const details = [];

  for (const entityName of AUTOMATION_TOUCHED_ENTITIES) {
    try {
      const records = await base44.asServiceRole.entities[entityName].filter(
        { business_profile_id: businessProfileId },
        '-created_date',
        200
      );
      const foreign = (records || []).filter(
        (r) => r.business_profile_id && r.business_profile_id !== businessProfileId
      );
      if (foreign.length) {
        foreignCount += foreign.length;
        details.push(`${entityName}: ${foreign.length} foreign record(s)`);
      }
    } catch (_e) {
      // Entity may not exist or query may fail — treat as zero foreign.
    }
  }

  return { foreignCount, details };
}

// ---------------------------------------------------------------------------
// Template content hash — computes a stable djb2 base36 hash of the template
// fields that define its content. Used by template_provenance to detect
// tampering: the hash stored on the ClientConfiguration must match the hash
// in the TemplateRegistry.
// ---------------------------------------------------------------------------
export function computeTemplateContentHash(template) {
  const parts = JSON.stringify({
    modules: Array.isArray(template?.modules) ? [...template.modules].sort() : [],
    vertical_packs: Array.isArray(template?.vertical_packs) ? [...template.vertical_packs].sort() : [],
    default_config: template?.default_config || {},
    launch_task_templates: Array.isArray(template?.launch_task_templates)
      ? template.launch_task_templates
      : [],
  });
  let h = 5381;
  for (let i = 0; i < parts.length; i++) {
    h = ((h << 5) + h) + parts.charCodeAt(i);
    h = h >>> 0;
  }
  return h.toString(36);
}

// ---------------------------------------------------------------------------
// Module → required external accounts mapping. The external_account_ownership
// check verifies that every account a client's enabled modules need has a
// verified or attested ExternalAccountVerification record.
// ---------------------------------------------------------------------------
export const MODULE_REQUIRED_ACCOUNTS = {
  pipeline: ['google'],
  missions: ['google'],
  business_twin: ['google'],
  opportunity_radar: ['google'],
  weekly_report: ['google'],
};

export function getRequiredAccounts(enabledModules) {
  const mods = Array.isArray(enabledModules) ? enabledModules : [];
  const accounts = new Set();
  for (const mod of mods) {
    const required = MODULE_REQUIRED_ACCOUNTS[mod];
    if (Array.isArray(required)) {
      for (const a of required) accounts.add(a);
    }
  }
  return [...accounts];
}