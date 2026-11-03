# Sandbox read-only baseline — November 2, 2026

Recorded: Monday, November 2, 2026 at 11:31:20 p.m. EST.
Target: BOT Certification Sandbox `6acba3f0176155e7cebeec91`.
Scope: G1 baseline inventory and the existing-evidence route for G2.1.
Josh's “I approve it go ahead and start” authorizes proceeding with the playbook's read-only stage and progress records. It does not override its explicit app-change, Test-isolation or live-write gates.

## Outcome and limits

Identity/ownership metadata, workflow state, source hazards and manifest discrepancies are recorded below. This is a source/metadata receipt, **not certification of Test isolation, source sync, hosted authorization or a deployed candidate**. No app page was opened, business function invoked, fixture created, workflow toggled, app setting changed, application file edited, deployment run or external message sent.

Source-read operations can start Base44's development sandbox infrastructure when it is cold, according to their contract. They were used for source access; they did not execute a business handler or app preview. Credit/cost deltas were not exposed; no purchase or paid builder prompt was requested.

Current application baseline carried from the playbook: `075c084a863a03caa300e403d0c72c559223233a`, previously reported by saved-build metadata. The new source reads do not independently bind every file or hosted handler to that commit. GitHub progress-document commits are a separate version track.

## G1.1 — account, workspace, app, branch

| Field | Observation | Boundary |
|---|---|---|
| GitHub connection | Primary; live profile CryptoFreek, user 179361725 | GitHub identity only |
| Repo/branch | Builders-Of-Tomorrow/bot-certification-sandbox; main exists | Not a complete branch/tip or sync attestation |
| Base44 connection selected | Builder.of | Label is not an independent API-principal or preview-session attestation |
| Workspace ID | `6a831aade3f0ea887f8399fc` | Current workspace display name not refreshed |
| App ownership | created_by builder.of.tomorrow@gmail.com; owner ID `6a831aade3f0ea887f8399fd` | App metadata |
| Workspace owner membership | Joshawa Crolle; same email/user ID; owner, active, access granted | Confirmed by read-only member-list operation |
| Exact app | BOT Certification Sandbox; `6acba3f0176155e7cebeec91` | Protected Master is `6aa32056f1351f25c4de0d2b` |
| Base44 feature branches | Empty active-branch list | No claim about deleted/merged historical branches |
| App state | ready; dev_environment_enabled=true; is_unpublished=false | These flags do not establish actual database binding |
| Last published timestamp | `2026-10-12T19:51:39.291000` | Dated app metadata, not a function revision |
| App visibility setting | public_without_login | Source also has auth gates; no live exposure conclusion |
| git_remote_source | s3 | Does not by itself prove connected/disconnected GitHub |

**Paused:** the documented `GET /api/apps/{app_id}/github/connection` re-checks GitHub and “tries to repair a broken one.” It was deliberately not invoked. No GitHub panel was opened as a workaround. A passive authoritative mapping or explicitly approved connection check including its repair behavior is required before treating sync effects as known.

Scoped source equality: current Base44 bodies exactly matched GitHub fetched bodies for `src/App.jsx` (blob `1ca2c2b9422b5bae33150fd92e19dcc9e8d6a0a1`), `src/lib/AuthContext.jsx` (blob `693558d6bb7c224df1bd34c930af40a9ac2252d9`) and `src/components/bot/Layout.jsx` (blob `80b2caba68e24349d9aae87f2c51cb3c39c08ca8`). Three equal files do not prove full-tree/two-way sync or deployment equality.

## G1.2 / G1.4 — startup and write inventory

Visible source list: 418 paths, including 54 backend entry files and three workflow files. This excludes ignored/build/dependency/binary/dot files. Read-only source searches returned, without search truncation: 172 direct mutation/invocation pattern hits in 45 backend entry files; 37 quarantine-marker hits in 17 entry files; 74 useEffect hits in 56 frontend files; 106 mutation/invocation pattern hits in 51 frontend files. These counts are screening evidence, not a semantic completeness proof: chained/aliased/helper calls may be missed; functions.invoke can read; collection delete can be in-memory.

| Route/component | Source observation | Inspection rule |
|---|---|---|
| Main Layout → TopBar → NotificationsBell | TopBar mounts bell; on selectedProfileId change, effect computes fresh notifications and calls Notification.bulkCreate(fresh), bell line 46; markRead updates at line 68 | Opening the dashboard can write; keep closed before isolation/approval |
| HardeningCheck | Generic allowed/admin mount can runAll automatically; invokes setup/registry/verification/config/approval/execution/DNS checks | Do not open as passive inspection |
| ClientOwnerIsolationCheck | Attempts foreign update and own profile update/read/restore | A write test even when it expects denial |
| MissionStory | demo=true uses testDb; reset deletes/recreates AuditLog and updates seeded entities | Do not invoke reset; requested dev header is not server-routing proof |
| ClientSetup | Closer redirect on mount; wizard and recovery path need further dependency tracing | No wizard hosted interaction performed |
| AIBrainPanel | Mount reads auth; aiBrain/syncGmailBrain are click actions | Keep action buttons uninvoked |
| UpcomingCallsCard | CALENDAR_REQUESTS_ENABLED=false makes saved startup branch skip connector request | Saved source only, not deployed attestation |
| WebsiteRequestNotice | Admin startup polling reads WebsiteRequest | Not opened; source classification only |
| SafetyDrawer | Startup reads Approval/AITask/Rollback counts | No writes seen in inspected body; not a routing verdict |
| GlobalSearch / responsive header | Navigation, focus, viewport and local UI events in inspected bodies | No business mutation seen in those bodies |
| ProofWall | Mount invokes getPublicProofEntries | Requires handler/version review before declaring page read-only |
| Approvals | Click paths call decideApproval and possibly executeTask | Approval and execution are distinct boundaries |

Saved six-handler trace:
- getUpcomingFollowUpCalls returns quarantine 423 before SDK/client/connector work.
- saveClientConfiguration creates/updates configurations; compensation can delete; ownership/module checks exist. It is not inherently a Test-only write.
- saveSalesV2Lead updates SalesV2Lead through service role after role/ownership checks.
- recordSalesV2Conversation creates conversation and conditionally updates lead; conflict compensation may delete the conversation.
- importSalesV2Leads bulk-creates SalesV2Lead, SalesV2IntakeLog and SalesV2StageAudit via privileged client; no Test-only entry gate establishes effective routing.
- receiveWebsiteRequest validates the configured intake secret/header before passing a privileged WebsiteRequest entity to its write helper. Secret values were not requested or recorded.

executeTask is not a global write lock: its saved external-action restriction permits the internal lead channel. Audit, lock, lead, proof, task/mission progress and unlock writes exist. External quarantine and internal data containment remain separate checks.

**Still unfinished:** complete transitive startup/helper tracing before approving any particular app page as passive. Large source batches for Proof/SalesV2, Trust/Missions, and LaunchGatePanel/ClientSetupWizard were truncated and are not counted as fully reviewed. Narrow source re-reads replaced other truncated aggregate outputs; no live test was repeated. Initial workflow filename guesses returned file_not_found; corrected paths from the inventory were then read successfully.

## G1.3 — workflows and in-flight metadata

| Workflow | ID | Status | Recorded runs | Trigger / handler |
|---|---|---|---|---|
| Post-Meeting Follow-Up | 6acba40c176155e7cebeecbb | inactive | 0; last run null | Every 5 min, Toronto / sendPostMeetingFollowUps |
| Pipeline Stage Alert | 6acba40c176155e7cebeecb9 | inactive | 0; last run null | Lead update / notifyPipelineStageChange |
| Conversation Outcome Pipeline Update | 6acba40c176155e7cebeecb7 | inactive | 0; last run null | Conversation create / applyConversationOutcome |

Read-only query for workflow runs with status=running, limit=20 returned []. This is a scoped filtered observation; it does not prove every other possible state, legacy automation or provider queue is empty. No workflow was changed or run. Saved definitions were separately read at their actual three filenames.

## G1.5 — source-proven manifest discrepancy (INV-2026-11-02-01)

The generated manifest lists 48 function IDs; the visible saved tree has 54. No obsolete listed function ID was found. Six entry files are absent:
approveAutonomyUpgrade; evaluateAutonomyEligibility; evaluateShadowDecision; importSalesV2Leads; runShadowExecution; upgradeProofVerification.

Their saved source contains:
- approveAutonomyUpgrade: TrustProfile.update and AuditLog.create;
- evaluateAutonomyEligibility: TrustProfile updates and audit writes (evaluation is not inherently read-only);
- evaluateShadowDecision: ShadowAction.updateMany and AuditLog.create;
- importSalesV2Leads: privileged bulk writes described above;
- runShadowExecution: ShadowAction/AuditLog write bodies behind an early true quarantine return in saved source;
- upgradeProofVerification: ProofEntry.update, audit and shared trust/provenance helpers.

Additionally, saveSalesV2Lead, recordSalesV2Conversation and receiveWebsiteRequest are labelled touches_client_data:false despite the reviewed client-data write paths. This discrepancy weakens confidence in using the inventory as a complete safety basis. Runtime exploitability/launch-gate behavior is not proven by this comparison.

Disposition: REVIEW; candidate fix must inspect the generator, automation registry and clientIsolation readiness logic together. Do not hand-edit this generated manifest. No fix or offline test is approved/executed yet. Preserve original F04 labels until their actual source is recovered rather than renaming this finding F04.

## G1.6 — preservation decisions

| Material | Classification | Reason |
|---|---|---|
| Existing source, docs, historical reports and checkpoints | KEEP | Required continuity and recovery evidence |
| Provenance-bound quarantine/ownership/retry patterns | TEMPLATE CANDIDATE | Useful after context-specific review; not blanket copy approval |
| Manifest classifications and generator/registry relationship | REVIEW | Newly observed mismatch |
| Hardening/reset/notification startup paths | REVIEW; KEEP source | Need containment-aware test design; do not delete |
| Current checkpoint metadata / historical failed build record | KEEP | Different evidence classes; retain failure history |
| Bulk deletion/archive of source/history | No proposal | No justified deletion set identified |

## G1.7 — existing checkpoint metadata

The read-only checkpoint list returned ten newest entries. Latest:
- ID `6ad646021bc9e922841c4c25`, “BOT OS Security Audit”, created 2026-10-19T16:32:02.087000;
- captured git commit `cbf13f268d3762dbb77abdfd7ae6a92fadcdfa80`;
- preview_status=ready; last_deployed_at=null; is_github_sync=false.

Other existing entries include Client Setup Audit Report `6ad60b9df11b526b41415d3e` and F04 Security Repair Design `6ad5395dfc5f052499af53b4`, both at the same captured commit. These names do not recover their original report contents. A historical failed Trust UI build exists followed by a ready “Fix missing closing tag” checkpoint; it is not a fresh build failure.

Checkpoint identity and capture commit are known; restoration was **NOT RUN**, freshness against today's full source is unproven, and there is no verified current full-data backup. No new checkpoint/export, restore, load or retry was requested. A source checkpoint is not a backup of users, entities, files or secrets.

## G2.1 / G2.5 — existing routing evidence

The backend-function inventory endpoint is documented as read-only and returns all deployed code without paging or a name filter. One call returned only {truncated:true}; no deployed handler body/revision was available to compare. Do not repeat the same oversized request as a “test”.

The read-only log endpoint supports env=preview and returns console/invocation lines with time, level and message. Each of the six scoped handlers above was queried once, limit=10, default seven-day window: each returned an empty result. The API contract states nonexistent or never-run handlers can also return empty; empty is not success, proof of no traffic or proof of a missing handler.

No existing authenticated request receipt, server-resolved Test binding, service-role scope attestation or hosted revision correlation was recovered. G2 remains BLOCKED. Do not manufacture a request/fixture to fill the gap.

### Draft request — not sent

Target: Base44 support for owner-approved submission.
App: 6acba3f0176155e7cebeec91 only; no Master business data.
Please provide a passive, redacted existing preview request receipt if available, plus the server-resolved logical data environment and the relevant user/service-role access scope for saveClientConfiguration, getUpcomingFollowUpCalls, saveSalesV2Lead, recordSalesV2Conversation, importSalesV2Leads and receiveWebsiteRequest. Identify the revision serving builder preview versus published production, and whether the privileged clients can reach Sandbox Production or another app. Please provide a way to retrieve one deployed handler/version at a time without invoking it. We do not authorize a fixture, live function invocation, configuration/reconnection, deployment or data mutation in order to answer this request. No secret or private customer value is needed.
Sending this draft requires Josh's scoped approval; none was sent.

## Backend screening inventory

A positive direct-call count does not mean that path is currently reachable. A zero count does not mean read-only: helpers, aliases and external integrations can perform writes. A marker hit is not semantic or deployed quarantine proof.

| Entry name | Direct mutation/invocation pattern hits | Quarantine search marker |
|---|---:|---|
| `activateClientLaunch` | 3 | No searched marker |
| `aiBrain` | 1 | Present; semantics need trace |
| `aiResearch` | 8 | Present; semantics need trace |
| `appendLeadToBackupSheet` | 0 | Present; semantics need trace |
| `applyConversationOutcome` | 2 | No searched marker |
| `applyLaunchTaskTemplate` | 1 | No searched marker |
| `approveAutonomyUpgrade` | 2 | No searched marker |
| `assignLead` | 1 | No searched marker |
| `bookFollowUpCall` | 2 | Present; semantics need trace |
| `correctRecord` | 5 | No searched marker |
| `createClientFromTemplate` | 5 | No searched marker |
| `createClientMission` | 2 | No searched marker |
| `createLeadsBackupSheet` | 0 | Present; semantics need trace |
| `createMissionFromOpportunity` | 4 | No searched marker |
| `decideApproval` | 5 | No searched marker |
| `evaluateAutonomyEligibility` | 4 | No searched marker |
| `evaluateShadowDecision` | 2 | No searched marker |
| `executeTask` | 10 | Present; semantics need trace |
| `getLeadActivity` | 0 | No searched marker |
| `getPublicProofEntries` | 0 | No searched marker |
| `getUpcomingFollowUpCalls` | 0 | Present; semantics need trace |
| `importLeadsFromCsv` | 1 | Present; semantics need trace |
| `importSalesV2Leads` | 3 | No searched marker |
| `manageTemplateRegistry` | 7 | No searched marker |
| `notifyPipelineStageChange` | 1 | No searched marker |
| `opportunityEngine` | 5 | Present; semantics need trace |
| `receiveWebsiteRequest` | 0 | No searched marker |
| `recordCloserConversation` | 3 | No searched marker |
| `recordLaunchTestResult` | 4 | No searched marker |
| `recordOutcome` | 7 | Present; semantics need trace |
| `recordSalesV2Conversation` | 3 | No searched marker |
| `requestAccountDeletion` | 0 | Present; semantics need trace |
| `rollbackMission` | 7 | No searched marker |
| `runInquiryAutomationTest` | 0 | No searched marker |
| `runMission` | 9 | Present; semantics need trace |
| `runShadowExecution` | 3 | Present; semantics need trace |
| `saveClientConfiguration` | 3 | No searched marker |
| `saveClientLaunch` | 6 | No searched marker |
| `saveClientLead` | 2 | No searched marker |
| `saveCloserLead` | 1 | No searched marker |
| `saveExternalAccountVerification` | 7 | Present; semantics need trace |
| `saveLaunchConnection` | 3 | No searched marker |
| `saveLaunchTask` | 4 | No searched marker |
| `saveLaunchTestChecklist` | 4 | No searched marker |
| `saveSalesV2Lead` | 1 | No searched marker |
| `scheduleCallTask` | 3 | Present; semantics need trace |
| `sendPostMeetingFollowUps` | 6 | Present; semantics need trace |
| `setupBusinessTwin` | 8 | No searched marker |
| `setupHardeningTest` | 4 | No searched marker |
| `syncGmailBrain` | 3 | Present; semantics need trace |
| `testDnsVerification` | 0 | No searched marker |
| `transitionMission` | 1 | No searched marker |
| `upgradeProofVerification` | 3 | No searched marker |
| `verifyLaunchGate` | 3 | No searched marker |

## Three evidence tracks and next task

**Saved code:** PASS identity/source-inventory observations and scoped three-file equality; FAIL manifest completeness/classification comparison; remaining transitive route/helper review NOT RUN; app implementation, new build/tests/scan NOT RUN.
**Deployment:** BLOCKED actual current source/hosted function binding and sync semantics; checkpoint metadata PASS for identity only; deploy/publish/reconnect NOT RUN.
**Runtime:** BLOCKED effective Test/service-role isolation and real-session authorization; app pages, new handler tests, fixture writes and external actions NOT RUN. Workflow activation metadata PASS only for the three inactive entries and the stated filter.

Next action: G1.2 — finish source-only startup/helper tracing for the selected core routes; keep all app pages closed. Then carry the manifest finding into G3; G2's routing-evidence gap remains explicit.
