# BOT certification progress record

## Monday, November 2, 2026 at 11:31:20 p.m. EST — Approved start; read-only baseline recorded

Josh approved starting the canonical Sandbox playbook. Execution stayed within read-only discovery and authorized progress-documentation updates. No application-code/settings/business-data/write-test/deploy/external-action approval was inferred.

Canonical task list: [Sandbox playbook](../superpowers/plans/2026-11-02-sandbox-certification-playbook.md), updated in documentation commit f29414fdf819d5a023872a7c65c27d9a0d3f4fee. Detailed receipt: [Read-only baseline](Read_Only_Baseline_2026-11-02.md), commit 3d5d5658712c07bfc90b1ce5170268641f6e1941. Checkbox state remains in the playbook.

### Identity, environment, versions and scope

Target app 6acba3f0176155e7cebeec91 / Base44 connection Builder.of / workspace 6a831aade3f0ea887f8399fc / app owner 6a831aade3f0ea887f8399fd, builder.of.tomorrow@gmail.com. Workspace member-list independently returned the same user as active owner with access granted. Actual API principal and browser/preview actor were not independently attested. Current workspace name was not refreshed.

GitHub Primary live identity CryptoFreek (179361725); Sandbox repo/main verified. Three source bodies (App, AuthContext, Layout) matched current Base44 reads exactly; this is scoped equality, not whole-tree or two-way sync. Base44 active feature branches returned empty. GitHub-connection GET can automatically repair a broken connection, so it was NOT called. GH1 remains BLOCKED pending passive mapping or explicitly scoped approval for that potentially mutating check.

Carried saved-application baseline 075c084a863a03caa300e403d0c72c559223233a is prior build metadata, not a new attestation binding every source read or hosted handler. App metadata last_deployed_at=2026-10-12T19:51:39.291000. Latest returned existing checkpoint 6ad646021bc9e922841c4c25 captures cbf13f268d3762dbb77abdfd7ae6a92fadcdfa80, ready, never-deployed timestamp null. Restore/current-freshness verification NOT RUN; source checkpoint is not a full data backup.

### Completed discovery and findings

G1.1 discovery/limitations, G1.3 workflow metadata, G1.5 manifest comparison, G1.6 affected-material preservation classification and G1.7 existing checkpoint metadata recorded. G2.1 existing evidence contracts/log queries completed; G2.5 exact tool gap plus unsent support-request draft recorded; G2.8 explicitly retains BLOCKED. A checked discovery task is not a runtime PASS.

- Three workflows currently inactive; accounting available; zero recorded runs; status=running query returned no entries. Scope is those returned workflows and that filter, not all provider queues or possible legacy automation.
- Visible source inventory: 418 paths, 54 function entries, three workflow files. Source screening is not a complete semantic audit.
- **INV-2026-11-02-01, source-proven:** generated manifest has 48 function IDs versus 54 actual entries. Missing approveAutonomyUpgrade, evaluateAutonomyEligibility, evaluateShadowDecision, importSalesV2Leads, runShadowExecution and upgradeProofVerification. saveSalesV2Lead, recordSalesV2Conversation and receiveWebsiteRequest are labelled touches_client_data:false despite reviewed write paths. Generated manifest was not edited; generator/registry/readiness impact still needs review.
- Main shell → TopBar → NotificationsBell effect can create Notification records on mount (line 46). This newly traced startup write means opening the dashboard is not authorized as passive inspection.
- HardeningCheck can auto-run setup/write-capable tests; ClientOwnerIsolationCheck and MissionStory reset also write. No such page was opened.
- Six critical handlers and executeTask were source-traced. External quarantine is separate from internal writes; executeTask permits an internal lead path. Auth/ownership source checks are not live routing/authorization certification.
- Deployed-function inventory GET was read-only but returned only truncated=true. Six preview log queries, one per scoped handler and limit=10/default seven-day window, each returned empty. No existing request-to-effective-Test/revision receipt recovered. Empty logs are not success or proof of no traffic.
- G1.2/G1.4 remain unfinished for full transitive core route/helper coverage. Large truncated source outputs are explicitly excluded from full-review claims. No new scan, build, tests or business-data request was launched.

### Saved code checklist

- PASS — exact app/owner/workspace metadata observation; scoped three-file source equality; read-only inventory/preservation/checkpoint receipts saved.
- FAIL — manifest completeness and client-data classification comparison (INV-2026-11-02-01); no fix implemented.
- BLOCKED — full source/sync/version mapping where passive metadata is unavailable.
- NOT RUN — remaining transitive route/helper review; app implementation, new build/tests/scan under this playbook.

### Deployment checklist

- PASS — existing checkpoint identity/capture metadata only.
- BLOCKED — current saved-to-hosted frontend/function revision mapping, known sync effect and effective Test binding.
- NOT RUN — deployment, publication, application-code merge, connection repair/relink, restore or new checkpoint/export.

### Runtime checklist

- PASS — limited activation metadata observation: three inactive workflows and empty running-filter response.
- BLOCKED — effective Sandbox Test/service-role boundary and real-session role/owner proof.
- NOT RUN — app pages, onboarding, fixture writes, action handlers, live write tests, Master business-data checks or external sends.

### Approvals, pauses and next action

Read-only execution/progress documentation: approved start this session, USED for the above and OPEN for remaining source/metadata work. Record writes are authorized. Exact application changes/settings/data/deletion/write tests/publishing/external actions are not approved; Test writes additionally require G2.

Paused: GitHub connection-check repair behavior — not a passive operation — passive attestation or exact scoped approval unblocks it. App pages/hosted tests/writes — G2 unresolved plus explicit task approval required. Deployed-code comparison — aggregate response truncation — a documented bounded retrieval/attestation is needed. Support draft — not sent — Josh's explicit send instruction required. Master release/migration/purchases remain outside scope.

No application source, settings or business records were intentionally changed; only repo documentation was written. Source-read APIs can start development sandbox infrastructure; no builder AI edit, purchase or deployment requested. Credit deltas not exposed.

Next action (one): **G1.2 — complete source-only startup/helper tracing for the selected core routes; keep app pages closed.**
Missing history/tools: effective preview actor and server-resolved routing/access receipt unavailable; full deployed-handler listing truncated; original F04 A–H findings still not recovered. Existing historical results below are preserved, not rerun or upgraded.


## 2026-11-02, 10:31:20 p.m. Toronto — Ordered Sandbox playbook created

Josh requested a complete play-by-play to-do list, added GitHub explicitly, and instructed us to proceed with creating it. The single working task list is [Sandbox certification playbook](../superpowers/plans/2026-11-02-sandbox-certification-playbook.md), initially saved in documentation commit 38370ca1ca94948858f99b1c34e5e243a432a1eb. This ledger retains evidence and history; it does not duplicate the playbook's checkbox state.

Goal: establish Sandbox isolation, verify owner onboarding and existing core sales/approval/proof/audit flows, then prepare a scoped release candidate. Master application changes/publishing, migration, purchases and external actions are separate decisions. Core-scope sign-off is not whole-app certification. New ideas go to the parked list unless Josh explicitly changes scope.

Read-only continuity evidence from this conversation: Sandbox 6acba3f0176155e7cebeec91 visible through two Base44 connections; repo access verified through GitHub Primary/CryptoFreek; Base44 saved build state ready at application baseline 075c084a863a03caa300e403d0c72c559223233a. GitHub default main/file search version observed; effective account/workspace, two-way sync and deployed runtime mappings remain unverified. This documentation commit is not a new application-code certification baseline.

The playbook includes the GitHub branch/checkpoint/diff/review/sync/rollback sequence, identity and containment inventory, isolation evidence gate with blocked-work alternatives, security/defect prioritization, setup wizard/recovery, role-scoped sales/approval/proof/audit checks, hosted candidate sign-off, per-task receipts and an explicit stop boundary before Master rollout. Base44's current documentation says main/branches share Test data; a branch is not database isolation. Generated manifest write labels are not runtime safety proof.

Saved code checklist: PASS planning document validation (59 unique numbered task IDs; 67 total checkbox items including status fields), source/progress review and two plan reviews including a fresh builder check; application implementation/build/new tests NOT RUN.
Deployment checklist: BLOCKED existing provenance/isolation gates; no deployment, publication, settings change or app-code merge performed. Documentation saved in GitHub only; Base44 runtime not re-certified.
Runtime checklist: BLOCKED effective Test/credential/role/quarantine proof; new live checks/write tests NOT RUN. Historical results preserved below, not reset or upgraded.
Approvals: playbook and progress documentation USED; read-only inspection OPEN; code/settings/data/write tests/publishing/external actions require exact scoped approval; Test writes additionally require isolation proof.
Paused: runtime/onboarding/action writes pending G2 and bounded task approval; unrelated migration/domain/marketing work parked.
Next action (one): G1.1 — confirm Sandbox actor/workspace and actual GitHub connection/branch mapping using read-only metadata.
Missing: no new owner-side handoff; effective routing/handler attestations and original F04 A–H specification not recovered. No tests, scans, workflow activation or protected Master business-data request ran while making this plan.

## 2026-10-17 — Step 1: Test/Production isolation verification

**Decision: BLOCKED. Client-onboarding tests and production release are not cleared.**

This record consolidates and updates the existing three-track certification report from the conversation. No standalone three-track progress file existed in the inspected documentation tree. Historical evidence files and reusable templates remain unchanged. This documentation update is the only authorized workspace change in this audit.

### Scope, date, identity, and version

- Audit date: 2026-10-17, America/Toronto; request timestamp 18:09 EDT.
- Target application: BOT Certification Sandbox.
- Expected and locally observed app ID: `6acba3f0176155e7cebeec91`.
- Repository remote: `Builders-Of-Tomorrow/bot-certification-sandbox`.
- Local branch: `main`.
- Application-code baseline: `638c07eb8eaeadc9a771a687f7a330649a9c8641`, committed 2026-10-15T20:21:09+00:00, subject `Update base44 packages`.
- At audit start the working tree was clean. HEAD, cached `origin/main`, and cached `github/main` all referenced that commit. `origin` is the Base44 artifact repository; `github` is the GitHub repository. Cached reference equality is not a live GitHub synchronization attestation. No fetch, pull, push, or merge was performed.
- Public sandbox HTML was fetched without executing scripts: HTTP 200, title `BOT Certification Sandbox`, expected sandbox app ID present.
- Public static asset: `/assets/index-DSqO2S7z.js`, HTTP 200, 1,941,356 bytes, SHA-256 `bbce7d31db41bdc45be451b676ae2538a48b84a65ad5574b6681d73e020a149d`. It contains the sandbox ID once, no literal protected Master ID, and no literal baseline commit SHA. These are static artifact observations, not effective routing or source-revision proof.
- Audit-tool app-user identity: Joshawa Crolle, app-user ID `6acba3f0176155e7cebeec92`, role `admin`. This is not an attestation of the active browser's account, Builder/workspace ownership, or workspace identity. The current workspace name/ID and active preview actor were not exposed by the inspected metadata. Historical business-workspace names are not substituted for a Base44 workspace identity.
- Platform context reports a Test database is enabled and the current editor data mode is **Production**. This is configuration metadata, not observed browser request routing.
- Protected application: BOT OS Master, app ID `6aa32056f1351f25c4de0d2b`. No requests, data queries, settings access, or changes were directed to that application.
- Sandbox application identity matches; runtime database identity remains unverified.

### Method and safety record

Performed only local source/git/documentation inspection, public SDK source reads, an audit-tool current-user identity read, public sandbox HTML/static-asset GETs without script execution, and read-only platform capability inventory inspection. No customer/business entity collections were queried. No hosted functions were invoked. No preview pages, test harnesses, onboarding flows, or demo reset controls were executed. No test suite or build was rerun. No credentials, token values, connection strings, or customer content were included in this record.

No application code, entity schemas, business records, settings, connectors, credentials, workflows, deployments, or published versions were changed. No live write tests, Test writes, Production writes, GitHub pushes/merges, or service reconnections were performed. Documentation-only changes are explicitly approved by the owner's current request. No repair, deployment, runtime test, fixture creation, or production release approval is implied.

### Required verification table

| Verification | Status | Evidence | Next action |
|---|---|---|---|
| Sandbox identity | PASS (identity only) | Local sandbox app ID/repository/main/baseline match; public sandbox HTML identifies the application. Audit-tool admin identity is known, but preview actor and workspace ownership are not attested. | Bind the actual preview request and deployed handlers to the same app ID; confirm workspace metadata without customer reads. |
| Preview runtime routing | BLOCKED | Current context says Production; no actual preview network trace with a correlated server-resolved database target is available. Configuration and URL flags are not routing proof. | Obtain an existing preview read's redacted client/server routing receipt, without changing environment or triggering a new test. |
| Hosted function routing | BLOCKED | All six requested source handlers were inspected; deployed code digests, effective credential scope, and downstream database targets are not exposed by available inspection tools. No handlers were invoked. | Obtain the six deployed revision/binding attestations and correlate user-scoped and service-role database reads with the preview context. |
| Test database isolation | BLOCKED | Sandbox app, sandbox Test, sandbox Production, and protected Master Production are separate identity concepts. No independently observed effective database IDs or platform access-boundary attestation are available. | Verify platform-resolved app/environment bindings using non-sensitive metadata; do not infer physical or authorization isolation from names, badges, or counts. |
| Production data protection | BLOCKED | No Master-targeted entity API client was found in inspected source; however internal database writers remain enabled, and effective hosted credential/database scope is unverified. | Establish effective app/environment and credential boundaries before any onboarding or write-capable operation. |
| Business ownership isolation | BLOCKED (runtime); source controls present | Configuration/profile ownership/backlink checks, RLS declarations, Sales V2 owner checks, conditional updates, and approval/workspace checks are present. Current deployed enforcement has not been observed in a real non-admin session. | First attest deployed versions and environment isolation; any later role-boundary runtime tests need explicit owner approval. |
| External-write quarantine | BLOCKED (deployed guarantee); source guards present | Source disables multiple external-service/write handlers. `executeTask` deliberately permits the internal `lead` channel. Current platform inventory lists all three workflows inactive. Hosted code equivalence and any in-flight executions are not verified. | Match deployed digests to inspected guards and review existing in-flight-run metadata if available; do not enable workflows or exercise handlers. |
| Published revision match | BLOCKED | Public HTML and bundle can be fingerprinted, but expose no commit/revision attestation. No local matching bundle copy or platform publish/function version-to-commit mapping was available. | Obtain a read-only publish/deployment manifest mapping public artifact and each hosted function digest to saved code. |

PASS on identity is restricted to the identity evidence above. No database-routing, isolation, authorization, or quarantine runtime requirement receives PASS from source inspection or mocked tests.

### Preview routing: observations versus unknowns

1. `src/lib/app-params.js` uses the sandbox ID as its fallback; injected `VITE_BASE44_APP_ID` takes precedence. `src/api/base44Client.js` uses that resolved ID and a same-origin API host. This does not attest injected values or effective platform database selection in the active preview.
2. No application-level consumer of `base44_data_env` was located in the inspected source. This does **not** establish whether platform-side handling accepts, ignores, or overrides that URL flag.
3. The shared browser entity client does not explicitly set `X-Data-Env` in its source constructor. `src/lib/testDb.js:10-23` separately sends `X-Data-Env: dev`; per-call headers can override that default. These are requested headers only, not proof of server resolution.
4. `src/pages/MissionStory.jsx:35-39` chooses that Test helper only for `demo=true`; ordinary story reads use the shared SDK client. Other screens use the shared SDK client. Therefore one demo route is not evidence about every preview route.
5. `src/lib/AuthContext.jsx` requests `/api/apps/public/prod/public-settings/by-id/<resolved-app-id>`. This is public application-settings metadata, **not** proof that business entity requests reached a Production database.
6. Existing conversation evidence from 2026-10-11 reported `base44_data_env=prod`; a later investigation discussed a Test selection. Neither supplied an acceptable preview/server runtime-routing receipt. The current context again reports Production mode. No environment was switched in this audit.
7. Accepted/ignored/overridden behavior of environment flags and headers at the live gateway is **NOT RUN / BLOCKED**. No routing flags or headers were experimentally changed.

### Hosted functions: source inspection, not execution

All six use `createClientFromRequest(req)` when they reach their client-construction path. No one of these six pins a Test environment or rejects every missing/non-Test environment before entity activity. Credentials, API host, app ID, and environment propagation depend on request/platform context. No hosted credential value was inspected.

| Handler | SDK pin | Source behavior relevant to safety | Hosted routing and revision |
|---|---|---|---|
| `saveClientConfiguration` | 0.8.52 | Write-capable; authenticates, denies closers, checks configuration ownership, profile ownership and bidirectional linkage, validates controlled states, uses service-role writes; owner/retry key reuse and nontransactional race cleanup. | BLOCKED; not invoked. |
| `getUpcomingFollowUpCalls` | 0.8.44 | Unconditional source quarantine returns 423 before client construction, authentication, database access, or Google Calendar access. With quarantine removed it reads the shared calendar, not an entity database. A 423 result would not demonstrate database routing. | BLOCKED; saved/deployed equivalence unavailable; not invoked. |
| `saveSalesV2Lead` | 0.8.49 | Write-capable; admin/closer role gate, lead read, canonical ownership checks, owner/revision/stage conditional update through service role. | BLOCKED; not invoked. |
| `recordSalesV2Conversation` | 0.8.49 | Write-capable; role gate, lead ownership recheck, service-role conversation create, conditional lead update, best-effort compensating conversation deletion if update conflicts. | BLOCKED; not invoked. |
| `importSalesV2Leads` | 0.8.52 | Write-capable; admin/closer role gate, closer owner derived from session, admin may nominate owner; service-role dedup/read/create and intake/stage audit writes. Does not establish a complete import transaction or universal exactly-once behavior. | BLOCKED; not invoked. |
| `receiveWebsiteRequest` | 0.8.51 | Write-capable public intake; fail-closed server key check; bounded payload/field validation, consent, submission retry dedup, non-atomic sequential rate controls; service-role WebsiteRequest create. No Test-only gate. | BLOCKED; not invoked. |

#### Request-routing SDK source

Installed frontend SDK 0.8.54 and public package source for the four pinned backend versions above were inspected, not executed. In each inspected request factory:

- `Base44-App-Id` is required; absence throws. No protected Master app ID fallback appears there.
- The API host uses `Base44-Api-Url` or the generic `https://base44.app` API host. That hostname is not itself a database environment identifier.
- `X-Data-Env` is forwarded only when its value is `dev` or `prod`.
- Missing/unrecognized environment is not rejected by this request factory. Its source comments warn that user-scoped reads can fall back to Production without environment forwarding; service-token environment binding is a separate concern. This is a source-level fallback risk, **not evidence that it occurred in the active preview**.
- User and service-role clients must be traced separately; inspecting a tool's service-role operation does not prove the active browser's user-scoped target.
- Public package source is not an attestation of what code/dependency bytes the hosted deployment currently executes or what headers the gateway injects, validates, strips, or overrides.

Public package files were read at `https://cdn.jsdelivr.net/npm/@base44/sdk@<version>/dist/client.js`:

| SDK version | Retrieved package-file SHA-256 |
|---|---|
| 0.8.44 | `c0e334f9ea1f3c414a9771ed7889bf1331b4538e93efeb8baea0797d88fa602f` |
| 0.8.49 | `f71b420ff956f264d895ef30a37aceea8e5d7eee7942c5057205e02b507d9b19` |
| 0.8.51 | `f71b420ff956f264d895ef30a37aceea8e5d7eee7942c5057205e02b507d9b19` |
| 0.8.52 | `7822368be710e572691e2b4041dada88a0458c90f327cc204c198f9991b3423b` |

#### Local source fingerprints for future hosted comparison

These identify the reviewed local source bytes, not deployed versions or bundled dependency hashes.

| Handler | entry.ts SHA-256 |
|---|---|
| saveClientConfiguration | `a97f4a272b94d71e2346e3c153bd844af0cef13af276564598663e744649c25f` |
| getUpcomingFollowUpCalls | `ab6f7e7299789471b106cc975b2ebf4cf94242cdd4ca80e5b64134800d3393b1` |
| saveSalesV2Lead | `af5cba3ebae2657e8ff07e3f1f05c4b72dfbc4e89b9aa08b5ae108e439acd46f` |
| recordSalesV2Conversation | `7d7a222afc3468f9ace448e2affe9ccefd6bc36df9b3699ba53049d4f51be73f` |
| importSalesV2Leads | `e494b4782eae98c4819e8961fee543865325c80ed8c864f904a5c0a9ffc666ee` |
| receiveWebsiteRequest | `4d8922fc695b70eb57342e9ccd4b38e6215ba01a363cb3320ab4ec3699a996b6` |

### Database and safety-control findings

- A sandbox **application** is not a database environment. That sandbox has its own Test (`dev`) and Production (`prod`) contexts according to platform metadata. BOT OS Master is a different protected application. Production under the sandbox app ID must not be conflated with Master Production.
- Distinct IDs/configured contexts are established, but effective database bindings, cross-app credential boundaries, and whether any copied real data remains in the clone are unverified. No customer record inspection was performed to resolve those questions.
- Relevant RLS source declarations were reviewed: BusinessProfile creator/admin scoping; ClientConfiguration owner/admin read with closer exclusion and admin-only writes; SalesV2Lead/SalesV2Conversation owner/admin reads and admin-only direct writes; WebsiteRequest admin-only entity operations. These do not prevent authorized service-role handlers from writing to the wrong environment if routing/credential bindings are incorrect.
- `saveClientConfiguration:207-228` verifies BusinessProfile ownership plus its configuration backlink rather than trusting a submitted Business ID. `fieldSecurity.js` includes record ownership and same-business assertions. Current deployed enforcement is unverified.
- `decideApproval` validates record ownership and linked workspace, conditionally changes a pending decision, and writes an audit entry. `executeTask` checks explicit approved approval/task status and linked mission ownership before execution. These approval protections are source evidence, not a substitute for environment isolation.
- External quarantine is **not** an all-writes lock. `executeTask:110-111` explicitly exempts channel `lead`; lead create/stage-change, proof, task, mission progress, and audit writes remain reachable after authorization. Configuration, Sales V2, and website intake also retain entity write paths.
- Idempotency/race controls exist in configuration retry handling, lead conditional saves, task execution keys, and website submission reuse. They are not universal transactions or proof of exactly-once behavior. Conversation compensation is best effort; configuration migration documentation explicitly disclaims multi-record transactions.
- `clientScope.js:140-163` catches scope-read errors and reports no foreign records for failed reads. The readiness gate must not interpret that as independent isolation evidence. Its service-role scoped queries do not exercise a hostile/non-owner session or cross-environment boundary.
- `HardeningCheck` auto-runs setup/authorization/DNS work for permitted users outside its authorization-only mode. `MissionStory` includes a demo reset that deletes/recreates audit entries and updates multiple entities. Neither page/control was opened or executed. Do not use them for this read-only gate.
- Residual protected-ID occurrences were inspected locally only: three email templates reference public media assets hosted under the Master ID; `scheduleCallTask:28` uses that ID as an event-ID hash namespace, behind an unconditional source quarantine. These are not Master database endpoints. They remain clone-portability/reuse items to review before dequarantine; no asset or Master URL was followed and no template was changed.

### Workflow activation evidence — newly resolved in this audit

The platform's current workflow inventory, obtained read-only on 2026-10-17, reports:

| Workflow | Current activation state |
|---|---|
| Post-Meeting Follow-Up | inactive |
| Pipeline Stage Alert | inactive |
| Conversation Outcome Pipeline Update | inactive |

This replaces the earlier claim that current activation state was inaccessible. No workflow was changed. Inactive status does not establish the absence of already-running historical work, and is not a function-revision or database-routing attestation. Existing in-flight run details were not inspected.

### Historical evidence and corrections

- Earlier Node test-runner output in the conversation showed 200 tests passed, zero failed. No tests were rerun in this audit. No durable commit-stamped CI report was located, so the old run is not newly certified as executing exactly this git revision or hosted code.
- A clean build was previously reported. The shown shell command piped Vite output to `tail` and echoed the pipeline status without `pipefail`; an `EXIT: 0` from that construction alone does not establish Vite's own exit status. No new build was run, and no current build PASS is granted here.
- Earlier complete/Sales V2 runtime certification claims are superseded by this evidence-limited gate. Source controls and offline tests do not establish database isolation, deployed RLS, live non-admin authorization, or hosted revision equality.
- Earlier claims that local cached `origin/main` equality proved live GitHub synchronization were too strong. Both cached remote refs match HEAD, but no current live GitHub query or sync-status attestation was obtained.
- `Launch_Gate_Hardening_Evidence_2026-10-04.md` is historical. Its authorization helper simulated checks under tool/admin context; its sign-off lines are blank and it is not current real-session isolation evidence.
- `Legacy_Baseline_Adoption_2026-10-14.md` records 190 offline/mocked tests and a targeted baseline-adoption design. It explicitly says hosted/RLS evidence is separate, no live migration was run, ordinary setup code differs from production, and whole clone files must not overwrite production. That history is preserved, not upgraded to a current production approval.

### Three separate progress tracks

All status dates below are 2026-10-17. Runtime gate statuses use only PASS / FAIL / BLOCKED / NOT RUN; source observations are separately labeled.

| Track | Relevant check | Status | Revision/evidence | Existing approvals | Blockers | Exact next action |
|---|---|---|---|---|---|---|
| BOT OS Master | Production code/runtime inspection | NOT RUN | Protected app ID `6aa32056f1351f25c4de0d2b`; current revision not inspected. | No production inspection/change/release approval in this step. | Protected application must remain untouched; sandbox isolation incomplete. | Retain release hold; obtain sandbox isolation evidence before requesting any narrowly scoped production review. |
| BOT OS Master | Production release readiness | BLOCKED | Sandbox code baseline known; no verified release artifact or production comparison. | No merge, publish, deploy, migration, or release approval. | Runtime isolation and deployment provenance unresolved. | Do not port, merge, or replace production files; plan a targeted release only after certification and explicit approval. |
| BOT Certification Sandbox | Application identity | PASS | Expected app/repo/main and baseline match; public sandbox HTML identity. | Read-only inspection and documentation update authorized. | Preview actor/workspace identity not attested. | Correlate actual preview app/account/workspace metadata with platform request receipt. |
| BOT Certification Sandbox | Historical code tests and build | NOT RUN (current audit) | Historical 200/200 Node result; prior build report has pipeline/provenance limits; source baseline `638c07e...`. | No fresh testing approval. | No commit-stamped current test/build artifact. | Review an existing trusted CI artifact if available; do not rerun tests under this authorization. |
| BOT Certification Sandbox | Database routing, Test isolation, Production protection | BLOCKED | Source, SDK header-forwarding behavior and configured Production mode inspected; actual downstream target absent. | No live probes or writes authorized. | No correlated preview/server app+env receipt; no effective credential/database-binding attestation. | Obtain redacted existing runtime metadata and deployment mapping without changing routes or running handlers. |
| BOT Certification Sandbox | Business ownership / closer / RLS runtime enforcement | BLOCKED | Source controls present, including owner/profile backlink and conditional Sales V2 updates. | No new authorization or cross-user runtime tests approved. | Hosted versions and real-session enforcement unobserved. | Establish environment/version gate first, then propose narrowly bounded role tests separately. |
| BOT Certification Sandbox | External quarantine deployed guarantee | BLOCKED | Source guards present; internal writes explicitly remain enabled. | No dequarantine approval. | Hosted guard equivalence and in-flight work unverified. | Obtain deployed digest/guard attestations; do not invoke action handlers. |
| BOT Certification Sandbox | Current workflow inactive state | PASS (activation inventory only) | All three workflows listed inactive by current platform inventory. | Read-only status inspection authorized; no changes approved. | Does not attest absence of in-flight historical runs. | Preserve inactive states; inspect existing in-flight metadata only if required and available. |
| BOT public website | Public website deployment/integration readiness | NOT RUN | Separate website target/repository/deployed revision not identified or accessed. Sandbox public HTML is not a website-track attestation. | No website changes or test submissions authorized. | Website deployment identity and intake destination/credential scope unverified. | After sandbox gate, inspect existing website integration destination and deployed revision using metadata only; do not submit intake. |
| BOT public website | Website intake environment safety | BLOCKED | Sandbox `receiveWebsiteRequest` is key-gated but write-capable and not Test-bound in source. | No form submission, secret change, or integration reconnection approved. | Actual caller endpoint, key scope, effective database and deployed version unverified. | Attest intake destination and hosted environment before any onboarding or website-submission test. |

### Missing evidence and smallest safe next action

**Best next action:** obtain an existing, redacted platform-side routing/deployment receipt for one already-occurring authenticated sandbox preview **read**, correlated with its browser request ID, resolved sandbox app ID, resolved database binding/environment, and deployed handler/version. Obtain corresponding effective user-scoped/service-role bindings and deployed revision metadata for each of the six requested functions. Do not create a new request merely to generate evidence under this authorization.

The current toolset does not expose the active preview network or signed server-side database resolution. A tool/entity request is not an acceptable substitute. Standard dashboard Logs may contain existing invocation evidence, but their documentation does not guarantee a resolved database or code digest. If existing metadata is insufficient, the owner can contact support to ask whether a read-only routing/deployment attestation is available. Availability must not be promised.

**Approval:** reviewing existing redacted evidence is already authorized; no extra write approval is needed. Any new live probe, onboarding action, fixture, diagnostic, environment switch, repair, deploy, or publish needs a separately reviewed explicit owner approval. This report is not an approval request and no such action has begun.

**Contingent minimal future probe, not executed or yet approved:** first independently establish the deployed operation is read-only and version-bound; then read one already-existing, independently Test-only synthetic fixture from the actual preview and correlate it to server-resolved app/environment and both credential scopes as relevant. Fixture absence/presence must be established from non-sensitive metadata in the sandbox's own Test and Production contexts, not from matching counts or tool-origin requests alone. Do not access Master. If neither an existing fixture nor a platform attestation is available, a later proposal could request exactly one non-customer diagnostic marker write to sandbox Test only, followed by the bounded actual-preview read and a marker-only absence check in sandbox Production. A suitable diagnostic entity/handler and any code required would need separate approval first. This is not a client/lead/business fixture and is not evidence about all six functions by itself. No write test is necessary or justified merely because metadata inspection is currently blocked.

### Answers / decision

1. **Is preview demonstrably using Test?** No. Configured context is Production; effective preview target remains unverified.
2. **Are hosted functions demonstrably isolated?** No. Source review cannot attest deployment or effective bindings.
3. **Can sandbox activity affect real client data?** Safety is not established. Internal writers can affect whichever database their actual context authorizes; no protected Master access was observed or attempted. Do not equate external quarantine with database safety or assume the clone contains no copied real records.
4. **What is missing?** Actual preview/server correlation; effective sandbox Test/Production and Master exclusion bindings; per-handler deployed revision/digest and credential scopes; current real-session ownership enforcement; in-flight-work metadata where relevant; commit-bound historical test/build evidence.
5. **Safest next step?** Collect existing redacted platform routing/deployment attestation, no new probe or write.
6. **Approval needed?** Existing read-only evidence review is already approved. New tests or changes require explicit approval.
7. **Certification gate:** **BLOCKED**, not PASS and not an observed runtime FAIL. No unauthorized cross-environment access was demonstrated, and absence of evidence is not assurance of safety.

### Documentation references consulted

- https://docs.base44.com/documentation/managing-app-data/testing-your-data — documented Test-preview versus live-app Production behavior; documentation is not per-request proof.
- https://docs.base44.com/documentation/building-your-app/developer-tools — draft/preview function changes and published function versions can differ.
- https://docs.base44.com/developers/references/cli/commands/logs — preview/prod log modes, not a guaranteed database-resolution or revision attestation.
- Current platform workflow inventory — all three sandbox workflows inactive at audit time.
- Local source and historical documents cited above; no historical customer identifiers/content copied into this record.