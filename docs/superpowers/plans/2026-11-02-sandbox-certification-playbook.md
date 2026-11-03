# BOT Certification Sandbox — playbook and to-do list

> For the agent doing the work: use the Superpowers executing-plans workflow, one task at a time. This is an operational certification plan, not authorization to implement every listed change. Start with the first unfinished authorized task.

**Date:** November 2, 2026, America/Toronto  
**Owner:** Joshawa Crolle (Josh)  
**Goal:** Prove that the Certification Sandbox is isolated, verify owner onboarding and the existing core sales/approval/proof/audit flows, and prepare a reviewed, narrowly scoped release candidate.  
**Finish line:** A version-bound evidence package for the agreed core flows, with no unresolved critical isolation, authorization, data-integrity or unintended-action blocker. Untested modules stay explicitly NOT RUN. This is not whole-platform certification.  
**Architecture:** Preserve the existing Base44 React/Vite app and its guarded backend. GitHub holds reviewed source and this task list; Base44 supplies the saved/hosted runtime whose identity and data routing must be verified separately.  
**Tech stack:** Existing React/Vite frontend, Base44 SDK and functions, existing Node tests, GitHub. No migration or replacement framework is part of this goal.  
**Basis:** Josh's request for one complete playbook; `docs/security/Certification_Progress.md`; Master `docs/GOLDEN_RULES.md` and `docs/BOT-release-review-2026-10-16.md`.

## 1. The goal we stick to

Finish the Sandbox's safety gate, then prove the existing core experience works. Work in the order below. Do not use a new feature, a tool switch or an unrelated cleanup as a substitute for finishing the current gate.

This request authorizes the playbook and progress documentation. Read-only inspection remains authorized. Every application-code, setting, schema, data, deletion, write-test, deployment or external-action task needs Josh's explicit scoped approval before execution. Planning approval does not authorize those actions. Carry an approval forward within its exact scope instead of asking again.

### Scope boundaries

- Target app: **BOT Certification Sandbox — `6acba3f0176155e7cebeec91`**.
- Target repo: **`Builders-Of-Tomorrow/bot-certification-sandbox`**, default branch `main`.
- Protected app: **BOT OS Master — `6aa32056f1351f25c4de0d2b`**.
- Protected repo: `Builders-Of-Tomorrow/bot-s-os-masters`. Its progress document may receive pointers/receipts; this playbook does not authorize Master application changes.
- No Vercel/Supabase migration, new marketing work, extra modules, paid purchases, domain/DNS repair, external sends, customer onboarding or production release inside this goal.
- Keep external actions quarantined. A fake email/calendar/payment payload must not reach its real provider.
- Keep useful source, templates and historical evidence. No bulk deletion, reset, mass schema rename or wholesale clone-to-Master replacement.
- A sandbox app, its Test database, its Production database and Master Production are distinct concepts. A name or branch is not proof of a data boundary.
- **Base44 main and branches share one Test dataset.** A Git branch is code isolation, not an isolated database. Serialize tests or use approved uniquely tagged fixtures and ownership.
- The published app uses Production data under Base44's documented model. Do not publish merely to get a Test URL.
- Never reconnect or relink GitHub as routine setup: the documented linking flows can replace deployed resources with repository versions.

## 2. One task list, one current pointer

**Canonical task list:** this file in the Sandbox repository. Update checkbox/state here.  
**Evidence ledger:** `docs/security/Certification_Progress.md`; retain historical receipts there and link new task receipts. Do not maintain a second competing checklist.  
**Master continuation pointer:** newest relevant entry in `docs/BOT-release-review-2026-10-16.md` links back here.  
**Current task:** **G1.2 — complete source-only startup/helper tracing for the selected core routes; keep app pages closed.**  
**Current stop:** No onboarding, fixture writes, action handlers or live write tests until G2 passes.

A downloaded/chat copy is a dated view. The GitHub file is the working list.

### Execution receipt — Monday, November 2, 2026 at 11:31:20 p.m. EST

Josh approved starting this playbook. Read-only execution and progress documentation proceeded; no application-change/write-test/deploy/external-action approval was inferred.

Evidence: [read-only baseline](../../security/Read_Only_Baseline_2026-11-02.md), documentation commit 3d5d5658712c07bfc90b1ce5170268641f6e1941; [ledger](../../security/Certification_Progress.md).

- G1.1 discovery completed: exact owner/workspace/app metadata and GitHub profile/main verified. Effective preview actor, complete source revision and actual sync configuration remain unverified. The GitHub connection GET can auto-repair and was not called; GH1 stays BLOCKED.
- G1.2/G1.4 remain open: broad source screening and key handler traces are recorded, with unfinished transitive dependencies. Main shell → TopBar → NotificationsBell can bulk-create records on mount. Hardening page can auto-run write-capable tests. Do not open either.
- G1.3 metadata review completed: all three workflows inactive, zero recorded runs; status=running query returned no entries. This is not a universal in-flight/provider-queue guarantee.
- G1.5 comparison completed with FAIL finding INV-2026-11-02-01: 54 actual entry files versus 48 manifest IDs; six omitted handlers and three reviewed write-capable handlers labelled touches_client_data:false. No generated file edited.
- G1.6 preservation classification completed for affected materials: KEEP source/history/checkpoints; REVIEW manifest and startup/test paths; TEMPLATE CANDIDATE for context-reviewed safe patterns; no deletion proposed.
- G1.7 existing checkpoint metadata recorded. Latest returned checkpoint 6ad646021bc9e922841c4c25 captures cbf13f268d3762dbb77abdfd7ae6a92fadcdfa80; restore NOT RUN and current-code freshness unverified. No new checkpoint/export created.
- G2.1 completed at the tool boundary: deployed-code listing was truncated; six preview log queries returned empty. G2.5 gap and an unsent bounded support-request draft recorded. G2.8 records the gate as BLOCKED, not PASS. No new probe or fixture.

Checked discovery/documentation tasks mean their specified review/limitation was recorded, not that their underlying runtime gate passed. G1.2/G1.4 are still unfinished. G2 remains BLOCKED. Application code, settings, business records and deployment were not intentionally changed; only repository progress documentation was written. Source-read APIs may start development sandbox infrastructure.

Next action (one): G1.2 — complete remaining core startup/helper tracing through source reads only.


### Session rules

1. Read the current task, applicable repo instructions and newest receipt.
2. Match app ID, actor, workspace, environment, application revision and approval before acting. Obtain a new owner handoff only if missing history cannot be recovered from the records.
3. State the single task, completion criterion and allowed operations. Keep one implementation task active.
4. Do the authorized work. If a gate blocks it, name the exact missing evidence and pursue only independent authorized work.
5. Record PASS / FAIL / BLOCKED / NOT RUN with evidence; update the current pointer.
6. Stop once the task's criteria are met. End with one next action and a handoff.
7. A new idea goes into section 12. It changes the active goal only when Josh explicitly changes it.
8. Do not rerun a passed check because a session changed or documentation was saved. State the changed code, contradictory evidence or required uncovered gate first. Reuse results only for their actual revision and scope.
9. Review significant repair plans twice. Review is not permission to run a live test twice.
10. Handle a user question during work, then return to the active task unless Josh changes or cancels the objective.

## 3. Starting evidence — preserve it

| Observation | Evidence/date | What it establishes |
|---|---|---|
| Sandbox accessible through two Base44 connections | Read-only app lists, November 2 | Exact app name/ID visible; not workspace ownership or database routing |
| Sandbox repo accessible | GitHub Primary/CryptoFreek; November 2 | Private repo, default main, pull/push/admin permissions reported |
| Base44 build state ready | November 2, saved version `075c084a863a03caa300e403d0c72c559223233a` | Saved build-state metadata only; not publication or hosted-flow proof |
| GitHub file search points at the same version | November 2 search results | A source observation; not full-tree sync or deployed-handler attestation |
| Isolation gate unresolved | October 17 certification ledger | Effective preview/function routing and deployed enforcement were not established |
| Historical 200-test result | Preserved in ledger | Historical Node output; not current hosted/RLS certification |
| Three workflows inactive | October 17 inventory in ledger | Historical activation state only; not a November 2 attestation |
| Source quarantine exists | Ledger and November 2 source excerpts | External guards in saved source; internal writers still require review |
| Different dependency baselines | Sandbox package manifest read November 2 | Sandbox declares zod ^3.24.2 and Vite ^6.1.0; declaration is not installed version or a current vulnerability verdict |

**Do not copy Master's dependency approval or previous PASS labels to the Sandbox.**  
Historical F04 A–H references were not located in this session's Sandbox code search. Recover the original findings before using those labels as a repair specification.

### Three separate checklists at plan creation

**Saved code**

- [x] PASS — read-only source/progress review and exact Sandbox identity, at the observations above.
- [ ] NOT RUN — implementation under this playbook.
- [ ] NOT RUN — a newly version-bound build, tests or scan for a future approved candidate.

**Deployment**

- [ ] BLOCKED — saved-to-hosted revision/function mapping not established by the current record.
- [ ] NOT RUN — publish, deployment, environment switch, GitHub reconnect or merge of application changes under this playbook.

**Runtime**

- [ ] BLOCKED — effective Test routing, privileged-client scope and real-session authorization.
- [ ] NOT RUN — new onboarding, business-data reads/writes, fixture creation or action tests.
- [ ] NOT RUN — any Master runtime test or production operation under this playbook.

Documentation saves may change repository HEAD. Preserve the application-code baseline separately; a docs-only commit does not invalidate unchanged application checks.

## 4. GitHub workflow — part of every code task

- [x] **GH0:** Confirm the Sandbox repo and existing read access. Evidence above.
- [ ] **GH1:** Read the actual Base44 GitHub connection and branch mapping. Record whether the repo is current two-way sync, a legacy export or another configuration. Do not assume `git_remote_source=s3` or matching version strings answer this.
- [ ] **GH2:** Record clean baseline commit, relevant file/lock hashes, active builder jobs and a restorable source checkpoint before an approved edit. Read an already-running job instead of starting another.
- [ ] **GH3:** For each approved fix, use an isolated worktree/feature branch in the **Sandbox repo**, named for the task. Verify the branch's effect on Base44 before pushing. Do not change branch protections or GitHub permissions automatically.
- [ ] **GH4:** Make the smallest diff; preserve reusable patterns; add only meaningful offline regression checks. Never commit credentials, session tokens, private records or unredacted traces.
- [ ] **GH5:** Review the diff and relevant check output. A draft PR is a review artifact; it is not approval to merge or publish.
- [ ] **GH6:** Present the exact reviewed diff, target branch, sync effect and recovery path. Merge into Sandbox main only with scoped approval, since it can sync saved code into Base44.
- [ ] **GH7:** Confirm actual saved-code sync. Separately identify the preview/hosted function version and environment. Do not label them deployed merely because GitHub main advanced.
- [ ] **GH8:** Publish only if a distinct required deployment action is designed and approved. If preview already serves the approved draft, verify that fact without unnecessary publication.
- [ ] **GH9:** Close the task with separate saved-code, deployment and runtime receipts. Never replace Master files with whole Sandbox files; the clone contains older ordinary setup logic.

**GitHub acceptance:** every change has an identifiable owner/branch/diff/check receipt and a known Base44 sync effect. Master application code is unchanged.

## 5. G1 — identity, source and containment baseline

**Why first:** a ready build does not identify the database or prove which hosted handlers are running.

- [x] **G1.0:** Recover current repo instructions, existing ledger and historical results. Done for this planning session.
- [x] **G1.1:** Read-only: confirm connected actor, workspace ID/ownership, Sandbox app ID, GitHub connection, branch and current application-code revision. Record any field the tools do not expose.
- [ ] **G1.2:** Inventory actual write-capable routes and startup effects from source before opening pages. Do not open `HardeningCheck` or trigger `MissionStory` reset as inspection tools; the ledger identifies automatic/setup/reset effects.
- [x] **G1.3:** Review current workflow activation and existing in-flight metadata once. Do not toggle workflows, invoke handlers or reconnect services. If anything is active, record it and present an exact containment proposal before changing it.
- [ ] **G1.4:** Trace external-action guards and internal writes separately. Classify writes to leads, configuration, tasks, mission progress, proof, audit and integrations.
- [x] **G1.5:** Reconcile the generated automation manifest with handlers that actually write. In particular, its `touches_client_data:false` labels cannot establish safety for write-capable Sales V2/intake paths. Do not hand-edit the generated manifest.
- [x] **G1.6:** Classify affected source/history as KEEP, TEMPLATE CANDIDATE, ARCHIVE, REVIEW or PROPOSED DELETION with rationale. Uncertain items stay KEEP/REVIEW.
- [x] **G1.7:** Record which existing source checkpoint/export is restorable. Request any new export only with exact destination, contents and access scope. A source copy is not a backup of users, records, files or secrets.

**Inspect first:** `AGENTS.md`, `README.md`, `src/lib/app-params.js`, `src/api/base44Client.js`, `src/lib/testDb.js`, `base44/shared/automationManifest.js`, deployed metadata and existing workflow records.

**Exit:** exact target/source map and a reviewed containment inventory; no unexplained active external writer. Missing fields remain explicit blockers to affected later operations.

## 6. G2 — prove Test isolation before write tests

**Current state: BLOCKED.** The first route is existing metadata, not a new live test.

- [x] **G2.1:** Inspect available contracts/log/deployment metadata for an existing authenticated preview read. Establish the inspection operation itself is read-only before calling it.
- [ ] **G2.2:** Correlate a redacted existing request ID with resolved Sandbox app ID, effective Test database/environment and deployed revision. Distinguish requested URL/header values from server-resolved bindings.
- [ ] **G2.3:** Map user-scoped and privileged/service-role paths separately for the six ledger handlers: `saveClientConfiguration`, `getUpcomingFollowUpCalls`, `saveSalesV2Lead`, `recordSalesV2Conversation`, `importSalesV2Leads`, `receiveWebsiteRequest`. A quarantined return before database access is not database-routing proof.
- [ ] **G2.4:** Establish an access boundary excluding Sandbox Production and Master. Prefer platform-resolved logical database bindings/access attestations; do not invent physical database IDs when the platform does not expose them.
- [x] **G2.5:** If an adequate existing receipt is unavailable, record the exact tool/evidence gap once. Prepare either a support request draft or a bounded read-only diagnostic design. Sending the request or installing diagnostics needs scoped approval.
- [ ] **G2.6:** For any new probe, first prove the exact operation/deployed version is read-only, specify request/response fields, expected environment and no external effects, then obtain approval for that probe. Do not create a fixture as a shortcut around missing isolation.
- [ ] **G2.7:** If a future diagnostic marker write is proposed, independently establish its Test binding first; identify exactly one synthetic marker, its owner, approved reads, cleanup and rollback. A marker does not certify every handler.
- [x] **G2.8:** Record accepted evidence and its limitations. If no sufficient evidence is available, leave this gate BLOCKED and continue only independent source-only tasks.

**PASS criteria:** effective Sandbox Test routing and relevant credential scope are established for the planned operations at a known revision; no path in that scoped test can access a protected production target. Names, badges, entity counts, an admin session or the Test header alone are insufficient.

**Independent work while blocked:** source dependency tracing, defect mapping, offline patch design and review of existing reports. Do not run the wizard, action handlers, fixture writes or write-capable UI.

## 7. G3 — security and defect register

- [ ] **G3.1:** Read existing security/build/test artifacts before launching anything. Pin report date, app, revision and environment; identify uncovered concerns instead of resetting every historical PASS.
- [ ] **G3.2:** Recover original F04 A–H evidence if available; map each to current code and a concrete symptom. If missing, say so and assign new findings only to newly inspected facts.
- [ ] **G3.3:** Review identity overrides, session handling, tenant/owner checks, privileged writes, template provenance, retry behavior and scope-cache behavior. An exception must not turn a failed read into a clean isolation verdict.
- [ ] **G3.4:** Read installed/locked dependency versions and a current applicable scan. Treat manifest ranges as declarations. Do not repeat Master's zod/Vite upgrade or copy its approval to this app.
- [ ] **G3.5:** Rank findings: P0 isolation/unauthorized action; P1 role/data-integrity/setup blocker; P2 required core-flow defect; P3 polish. State whether each is source-proven, runtime-proven or unverified.
- [ ] **G3.6:** For the highest-priority fix, present exact files, intended behavior, test plan, expected credit/cost use, checkpoint and rollback. Review impact and evidence twice, then request scoped implementation approval.
- [ ] **G3.7:** Add a minimal meaningful offline regression test; prove the intended failure, make the bounded fix, and run the applicable checks. Offline tests must have no live credentials/network/backend imports.
- [ ] **G3.8:** Review diff and check output; commit to the approved branch. Use section 4 for sync/merge/deployment. Reopen only checks affected by this change.
- [ ] **G3.9:** Keep the defect register current until no unresolved P0/P1 blocks the scoped core candidate. An accepted low-priority deferral must name its effect and owner.

**Defect row:** ID | symptom | source/version | severity | affected path | proposed files | approval | fix commit | saved-code check | deployment | runtime evidence | next action.

**Existing check commands to consider, not run automatically:** `npm run build`, `npm run lint`, `npm run typecheck`, `npm run test:sales-core`, `npm run typecheck:sales-core`. Inspect the script and its imports before execution. Do not invent a CI job or claim an offline suite proves hosted RLS.

## 8. G4 — owner onboarding and setup wizard

This gate follows G2 for hosted interactions. Source review and a scoped offline repair design may proceed earlier.

- [ ] **G4.1:** Trace `src/pages/ClientSetup.jsx`, `src/components/factory/ClientSetupWizard.jsx`, `src/lib/clientFactory.js`, `src/lib/clientSetupRecovery.js` and `base44/functions/saveClientConfiguration/entry.ts`; read existing `tests/clientSetupRecovery.test.mjs`.
- [ ] **G4.2:** Confirm the intended contract: one selected fictional business; owned configuration/profile links; required module dependencies mirrored frontend/backend; disabled-module history remains accessible; existing data is preserved.
- [ ] **G4.3:** Separate new setup, resume/retry and legacy baseline adoption. Adoption metadata may establish compatibility, not invented historical provenance. Follow the existing migration design; no live legacy adoption occurs automatically.
- [ ] **G4.4:** Cover missing/invalid fields, wrong business/profile/backlink, anonymous/closer denial, dependency tampering, duplicate submit, stale revision, partial-save recovery and reopening the completed workspace.
- [ ] **G4.5:** Implement only approved defects via G3/GitHub workflow. Do not replace whole setup files with older clone/Master versions.
- [ ] **G4.6:** After G2, obtain approval for exact test identities/fixtures/fields and bounded write cases. Name expected writes, external suppression, recovery/cleanup and completion criteria before execution.
- [ ] **G4.7:** Run the approved Test cases once per defined case/revision; record readback and preservation evidence. A successful page render is not a successful save.
- [ ] **G4.8:** Confirm role denial at the server boundary and correct return to the selected business. UI hiding alone does not satisfy authorization.

**PASS criteria:** approved new/resumed fictional onboarding produces one correctly linked configuration/business state with valid module dependencies; invalid/unauthorized attempts do not mutate protected data; retry/recovery behavior is verified at the candidate version.

## 9. G5 — existing sales and approval/proof/audit flows

No new feature expansion. Prove the paths the existing app already exposes.

- [ ] **G5.1:** Identify actual UI → function → entity paths and declare the in-scope contract before tests. Keep `Lead` versus `SalesV2Lead` differences explicit; do not assume one stage enum or migrate records by name.
- [ ] **G5.2:** Use the reviewed canonical model for the selected path. Verify stage display, allowed transitions, owner attribution, follow-up and history/audit stay consistent. No unapproved mass stage conversion.
- [ ] **G5.3:** Specify a bounded role matrix: admin/owner, assigned closer, other closer, other fictional business and anonymous. Separate role from tenant ownership.
- [ ] **G5.4:** Cover a valid lead/conversation update, unauthorized direct call, wrong-owner reference, stale revision and duplicate/retry behavior with explicit invariants. Existing mocked tests remain scoped to mocks.
- [ ] **G5.5:** Trace the existing mission/task/approval path before invoking it; name all internal/external effects and data targets. Decide approval and execute eligibility are separate boundaries.
- [ ] **G5.6:** Verify missing/rejected/wrong-owner approval cannot execute. Specify a supported non-external or simulated completion path; do not remove quarantine merely to obtain a green result.
- [ ] **G5.7:** After G2 and scoped approval, run bounded Test cases once. Confirm expected proof/audit provenance, consistent status and no duplicate effect on retry.
- [ ] **G5.8:** If the existing flow requires a live external action or unsupported simulation, record that boundary as BLOCKED/NOT RUN. Prepare a separate design; do not invent a whole new executor during certification.

**PASS criteria:** the declared sales and approval/proof/audit contract works for approved actors and denies unauthorized actors without unwanted side effects. Any untested external execution remains explicitly outside this sign-off.

## 10. G6 — scoped hosted regression and completion decision

- [ ] **G6.1:** Freeze the candidate application commit and identify saved frontend, preview artifact and relevant hosted function versions. Record any separate deploy approval.
- [ ] **G6.2:** Build one coverage map linking every finish-line requirement to its test/evidence or explicit exclusion. Reuse unchanged version-compatible evidence; justify any repeat.
- [ ] **G6.3:** Walk one approved fictional owner journey: select/setup business → resume configuration → selected sales path → owner approval boundary → permitted simulated/internal completion → proof/audit readback. Each operation must be within G2's verified scope.
- [ ] **G6.4:** Check mobile layout/navigation, loading/empty/error states, accessibility of critical controls and role/tenant boundaries needed by that journey.
- [ ] **G6.5:** Compare approved expected mutations and final records; verify external-action suppression from source/version evidence and available logs, not merely the absence of a toast.
- [ ] **G6.6:** Confirm no P0/P1 core blocker remains, record low-priority deferrals and every NOT RUN/BLOCKED capability. If an excluded capability is required by the declared goal, the goal cannot receive PASS.
- [ ] **G6.7:** Produce the release-candidate receipt: exact commits/files, checks, environment, roles, fixtures, expected/observed writes, failures/deferrals, approvals, restore path and costs observed/unknown.
- [ ] **G6.8:** Stop at Sandbox sign-off. Prepare a targeted Master comparison/handoff; any Master inspection/change, merge, migration, deployment or publish follows a separately scoped decision.

**Completion decision:** PASS for the named core scope only when all required evidence is present. Otherwise FAIL for observed incorrect behavior or BLOCKED for missing prerequisite evidence. Never relabel an unrun check as PASS.

## 11. Reusable task card and receipts

Copy this into the evidence ledger for each active task; link it from this checklist.

```text
Task ID / title:
Goal requirement served:
App / actor / workspace:
Git repo / branch / application commit:
Saved frontend / hosted function / deployment versions:
Data environment and isolation evidence:
Exact allowed operations:
Approval (scope/date; open or used):
Files and affected data:
Prior result / reason for any repeat:
Test case, expected result and stop criterion:
Checkpoint and rollback:
Saved code: PASS / FAIL / BLOCKED / NOT RUN + evidence
Deployment: PASS / FAIL / BLOCKED / NOT RUN + evidence
Runtime: PASS / FAIL / BLOCKED / NOT RUN + evidence
Observed cost / credit use; unknown meter fields:
Paused item / reason / what unblocks it:
Next action (one):
```

Do not demand a new human approval for each read-only line. Do not infer approval for app writes or purchases from permission to inspect or plan. Approval of a bounded fix should include its named offline checks; hosted write tests additionally need verified isolation and their explicit scope.

## 12. Parked work — does not replace this goal

| Item | Why parked | Reopen only when |
|---|---|---|
| Vercel/Supabase consolidation | Separate migration decision and cost model | Josh explicitly changes the goal after this core checkpoint |
| bot-commander.ca/payment dispute | Separate provider-support track | Provider response/owner-directed support work; do not treat it as a Sandbox code gate without specific evidence |
| Public marketing site, ads and new sales assets | Outside current certification scope | Core checkpoint complete or Josh explicitly reprioritizes |
| More modules/industries and cosmetic redesign | Adds scope before reliability proof | Named core requirement needs it or Josh changes scope |
| Live email/calendar/payment automation | Quarantine must remain effective | Separate integration design, credentials/consent, tests and scoped approval |
| Master release | Sandbox is the target here | Reviewed candidate, exact Master diff, environment plan and owner approval |
| Bulk cleanup/deletion | Historical and template value unresolved | Preservation review, recovery proof and exact approval |

## 13. First next action and handoff

**Resume at G1.2.** Finish source-only startup/helper tracing for the selected core routes. G1.1's read-only discovery is complete with explicit sync/actor/version limitations; GH1 remains BLOCKED. Keep the wizard, main shell, hardening page and all other app pages closed. Do not launch tests, scans or action handlers. See the November 2 execution receipt below and the evidence ledger.

**Read-only inspection completion criterion:** an account/workspace/app/repo/branch/version map, or an exact documented tool limitation. The first outcome is not a database-isolation PASS; the second does not justify inventing a live test.

```text
BOT HANDOFF v1
Date/time (Toronto): 2026-11-02 (playbook creation)
From → To: ChatGPT → continuation
Scope: Certification Sandbox
App ID / environment / branch / version:
6acba3f0176155e7cebeec91 / planning; effective data target unverified /
main / application baseline 075c084a863a03caa300e403d0c72c559223233a
Approvals in force: playbook/progress documentation OPEN; read-only OPEN;
application changes/write tests/publishing/external actions NOT APPROVED
Saved code: planning/source review PASS; implementation/new checks NOT RUN
Deployment: provenance/isolation evidence BLOCKED; deploy/publish NOT RUN
Runtime: effective Test/role/quarantine proof BLOCKED; live tests NOT RUN
Paused actions: app writes and hosted tests — isolation/scope unmet —
G2 evidence and exact task approval required
Done: verified app/repo availability; preserved historical results;
created the ordered checklist with GitHub, stop rules and evidence gates
Next action (one): G1.1 actor/workspace and GitHub branch mapping
Missing history / unavailable tools: no new owner-side handoff;
runtime routing/handler-binding receipts unavailable in reviewed evidence;
original F04 labels not recovered; no server-attestation tool promised
```

## 14. Reviews and source references

**Review 1 — continuity and scope:** preserved historical test/source evidence, restricted the target to the Sandbox, separated core-scope sign-off from whole-app certification, and kept Master rollout out of execution scope.  
**Review 2 — practical execution:** checked shared-Test-data risk, GitHub auto-sync effects, missing deployed/routing attestations, server-role versus tenant checks, partial-save/retry invariants, quarantine and stop rules. Fresh builder review completed before saving: no material unanswered execution questions; remaining unknowns are assigned to gated discovery tasks. This is document review, not runtime certification.

Primary records:

- [Master Golden Rules](https://github.com/Builders-Of-Tomorrow/bot-s-os-masters/blob/main/docs/GOLDEN_RULES.md)
- [Master continuation record](https://github.com/Builders-Of-Tomorrow/bot-s-os-masters/blob/main/docs/BOT-release-review-2026-10-16.md)
- [Sandbox certification evidence](https://github.com/Builders-Of-Tomorrow/bot-certification-sandbox/blob/main/docs/security/Certification_Progress.md)
- [Legacy adoption limits](https://github.com/Builders-Of-Tomorrow/bot-certification-sandbox/blob/main/docs/security/Legacy_Baseline_Adoption_2026-10-14.md)
- [Sandbox repo instructions](https://github.com/Builders-Of-Tomorrow/bot-certification-sandbox/blob/main/AGENTS.md)

Official Base44 guidance reviewed through Exa on November 2:

- [Test data and preview behavior](https://docs.base44.com/documentation/managing-app-data/testing-your-data): published apps use Production; main and branches share Test data.
- [GitHub sync](https://docs.base44.com/developers/app-code/local-development/github): main syncs saved code; publication is separate; reconnect/link flows can replace resources.

Public documentation describes platform behavior, not the actual effective binding of this Sandbox session.
