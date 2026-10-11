// =============================================================================
// GENERATED MANIFEST — every backend function and workflow in this app.
// Derived by scanning base44/functions/*/entry.ts and base44/workflows/*.jsonc.
// DO NOT hand-edit: regenerate by scanning the filesystem.
//
// The launch gate's automation_scoping check imports this manifest and
// verifies that every entry with touches_client_data=true is registered in
// AUTOMATION_REGISTRY. If a file exists in the manifest but not in the
// registry, the gate fails. This catches unregistered automations without
// relying on a hand-kept array as the source of truth.
// =============================================================================

export const AUTOMATION_MANIFEST = [
  // --- Workflows (automations with triggers) ---
  { id: 'Conversation Outcome Pipeline Update', type: 'workflow', touches_client_data: true },
  { id: 'Pipeline Stage Alert', type: 'workflow', touches_client_data: true },
  { id: 'Post-Meeting Follow-Up', type: 'scheduled', touches_client_data: true },

  // --- Backend functions that touch client-scoped entities ---
  { id: 'activateClientLaunch', type: 'function', touches_client_data: true },
  { id: 'aiBrain', type: 'function', touches_client_data: true },
  { id: 'aiResearch', type: 'function', touches_client_data: true },
  { id: 'applyConversationOutcome', type: 'function', touches_client_data: true },
  { id: 'applyLaunchTaskTemplate', type: 'function', touches_client_data: true },
  { id: 'assignLead', type: 'function', touches_client_data: true },
  { id: 'correctRecord', type: 'function', touches_client_data: true },
  { id: 'createClientFromTemplate', type: 'function', touches_client_data: true },
  { id: 'createClientMission', type: 'function', touches_client_data: true },
  { id: 'createMissionFromOpportunity', type: 'function', touches_client_data: true },
  { id: 'decideApproval', type: 'function', touches_client_data: true },
  { id: 'executeTask', type: 'function', touches_client_data: true },
  { id: 'getLeadActivity', type: 'function', touches_client_data: true },
  { id: 'getPublicProofEntries', type: 'function', touches_client_data: true },
  { id: 'importLeadsFromCsv', type: 'function', touches_client_data: true },
  { id: 'notifyPipelineStageChange', type: 'function', touches_client_data: true },
  { id: 'opportunityEngine', type: 'function', touches_client_data: true },
  { id: 'recordCloserConversation', type: 'function', touches_client_data: true },
  { id: 'recordLaunchTestResult', type: 'function', touches_client_data: true },
  { id: 'recordOutcome', type: 'function', touches_client_data: true },
  { id: 'rollbackMission', type: 'function', touches_client_data: true },
  { id: 'runMission', type: 'function', touches_client_data: true },
  { id: 'saveClientConfiguration', type: 'function', touches_client_data: true },
  { id: 'saveClientLaunch', type: 'function', touches_client_data: true },
  { id: 'saveClientLead', type: 'function', touches_client_data: true },
  { id: 'saveCloserLead', type: 'function', touches_client_data: true },
  { id: 'saveExternalAccountVerification', type: 'function', touches_client_data: true },
  { id: 'saveLaunchConnection', type: 'function', touches_client_data: true },
  { id: 'saveLaunchTask', type: 'function', touches_client_data: true },
  { id: 'saveLaunchTestChecklist', type: 'function', touches_client_data: true },
  { id: 'scheduleCallTask', type: 'function', touches_client_data: true },
  { id: 'sendPostMeetingFollowUps', type: 'function', touches_client_data: true },
  { id: 'setupBusinessTwin', type: 'function', touches_client_data: true },
  { id: 'syncGmailBrain', type: 'function', touches_client_data: true },
  { id: 'transitionMission', type: 'function', touches_client_data: true },
  { id: 'verifyLaunchGate', type: 'function', touches_client_data: true },

  // --- Backend functions that do NOT touch client-scoped entities ---
  { id: 'appendLeadToBackupSheet', type: 'function', touches_client_data: false },
  { id: 'bookFollowUpCall', type: 'function', touches_client_data: false },
  { id: 'createLeadsBackupSheet', type: 'function', touches_client_data: false },
  { id: 'getUpcomingFollowUpCalls', type: 'function', touches_client_data: false },
  { id: 'manageTemplateRegistry', type: 'function', touches_client_data: false },
  { id: 'receiveWebsiteRequest', type: 'function', touches_client_data: false },
  { id: 'recordSalesV2Conversation', type: 'function', touches_client_data: false },
  { id: 'requestAccountDeletion', type: 'function', touches_client_data: false },
  { id: 'runInquiryAutomationTest', type: 'function', touches_client_data: false },
  { id: 'saveSalesV2Lead', type: 'function', touches_client_data: false },
  { id: 'setupHardeningTest', type: 'function', touches_client_data: false },
  { id: 'testDnsVerification', type: 'function', touches_client_data: false },
];