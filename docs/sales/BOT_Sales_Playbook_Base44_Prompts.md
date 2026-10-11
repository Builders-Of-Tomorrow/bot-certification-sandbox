# BOT Sales Playbook — Base44 Prompt Pack

Prepared 25 September 2026 for **BOT’s OS Masters**, app **6aa32056f1351f25c4de0d2b**. Not the separate template app and not Vern's client app.

## What has been inspected

The existing `/sales` workspace already contains My Day, My Leads, Pipeline, Follow-ups, Conversations, Demos, Materials, My Sales and Commissions. Materials was a placeholder in `src/components/sales/EmptyTab.jsx`. Lead editing already uses `LeadSalesForm`, `LeadDetailSheet` and existing backend functions. This is not a request to recreate those systems.

The code read in `src/lib/salesHelpers.js` and `src/pages/Pipeline.jsx` still uses legacy status values: new_lead, qualified, ready_to_call, contacted, follow_up, discovery, proposal, negotiation, won and lost. `src/lib/leadSheetHelpers.js` also contains a separate lead_stage field. The agreed business pipeline is therefore NOT evidence that a live migration has been completed.

A pre-change code checkpoint was created: **Before-Sales-Playbook-Materials-2026-09-25**, ID **6ab6f20d048b16b79243f719**, commit **08bef5faa7c43c1dc6c6d335cefa88ea6a163fbd**. A code checkpoint is not a database backup or release certification.

The initial Materials integration was written directly through the Base44 editing connection. These prompts are saved implementation instructions, not evidence that Base44's AI builder has executed them. Reinspect the source before running any phase.

## Prompt 1 — verify and finish the existing Materials integration

Work ONLY in BOT’s OS Masters, app 6aa32056f1351f25c4de0d2b.

Apply BOT's Golden Rule: inspect first, preserve working systems, reuse one canonical source, make the smallest bounded change, verify with evidence, and never publish or claim PASS beyond the tests actually performed. Inspect current diffs and create a code checkpoint before further edits; do not overwrite concurrent work.

Read `src/pages/SalesWorkspace.jsx`, `src/components/sales/EmptyTab.jsx`, `src/components/sales/SalesMaterialsTab.jsx`, `src/content/botSalesPlaybook.md`, `src/global.d.ts`, existing sales role guards and package scripts. The intended integration already uses the existing Materials tab. Preserve it; do not create another sales workspace, route, CRM, Conversation entity or playbook database.

Use `src/content/botSalesPlaybook.md` as the single editable training source. It contains positioning, the locked pipeline, BOT Master Prospect Research Template, first-contact scripts, discovery, qualification, demo flow, proposal/pricing controls, objections, closing, handoff, nurture/follow-up, CRM discipline and rehearsal requirements. Do not generate a new competing pitch or replace the content with generic filler.

The exact business flow is Assigned → First Contact → Discovery → Demo → Proposal → Negotiation → Won / Lost. Won and Lost are alternatives; Nurture is separate. Make clear that training guidance does not itself migrate existing lead data.

Keep the Materials interface searchable, expandable and easy to copy by section or in full. Preserve black/gold styling, readable mobile type, accessible labels, keyboard support and at least 44-pixel action targets. A clipboard failure must show an honest fallback, not a success message. No AI calls or external services are needed to display or search static training content. No new dependency is needed unless inspection proves a specific gap.

Preserve the existing commission placeholder, auth/session behavior, data-loading rules, lead assignments, notes, permissions, billing and integrations. Do not send outreach, create appointments, charge money, activate clients or modify production records. Do not represent this feature as an access-security test.

Use owner-approved commercial records as the quote source of truth. Do not invent package names or entitlements. Earlier conversational labels Growth/Growth Plus/Advanced are not independent approval. Do not hard-code another pricing authority, quote unverified promotions, promise unlimited AI usage or fabricate security/results claims. Keep commercial gaps visible until an approved source is available.

Run the actual configured build, typecheck and targeted lint. Report commands, exit codes, files changed and any failures. Confirm by source inspection that this component adds no network or data writes. When browser verification is possible, test search, empty results, expansion, copying, narrow-screen layout and keyboard navigation. Label browser tests UNVERIFIED when not actually performed.

STOP after this bounded Materials work. Do not publish, change production schemas or migrate stages. Return DONE / FAILED / UNVERIFIED with evidence and the smallest next step.

## Prompt 2 — audit and plan the canonical pipeline alignment

Work ONLY in BOT’s OS Masters, app 6aa32056f1351f25c4de0d2b. This phase is READ-ONLY planning. Do not apply code patches, schema changes, record updates, migrations or deployments.

Inspect all writers/readers of Lead.status and Lead.lead_stage, including sales/admin forms, import paths, backend functions, workflow triggers, notifications, dashboard counts, reassignment handling and stage-history display. Inspect the actual schemas and read-only aggregate status counts in the intended workspace. Do not rely on old counts, admin-only screenshots or assumptions about real users.

Plan one canonical Lead.status flow matching Assigned → First Contact → Discovery → Demo → Proposal → Negotiation → Won / Lost, with Nurture as a separate branch. Keep call_status, demo_status, dates, next_task, next-action owner and contact history as supporting fields. Do not add another authoritative stage field or a second pipeline entity. Identify a shared stage definition usable by frontend and backend without creating incompatible duplicated arrays.

Propose an explicit old-to-new mapping with evidence, affected counts and exceptions. Do not assume every new_lead is assigned; check ownership. Do not guess how qualified, ready_to_call or follow_up map from their names alone. Demo booked/completed is supporting evidence, not permission for an automatic bulk transition. Preserve unknown/unmapped records visibly for owner review, never silently drop them into Assigned.

Preserve original values, IDs, owners, workspace scoping, conversation links, private notes, stage history, won/lost dates and revenue records. Specify how legacy lead_stage conflicts will be reconciled without destroying history. Include a dry-run report, code checkpoint, real data backup/rollback prerequisites, idempotency, concurrency checks and pause/abort conditions. A code checkpoint alone is not a data rollback plan.

Specify server-side allowed transitions, authorization and validation. No frontend-only ownership controls. Do not auto-mark Won from a demo or verbal agreement, mark payments collected, calculate payable commission or activate a client from status alone. Do not trigger customer outreach while migrating.

Deliver: inspected paths, current field usage, aggregate counts or an explicit access limitation, mapping table with ambiguous cases, minimal source-patch plan, test plan, rollback requirements and required owner decisions. STOP for explicit migration approval. This prompt does not authorize the migration.

## Prompt 3 — verify the closer experience without certifying untested work

Reinspect the current source and phase results in BOT’s OS Masters. Do not assume that saved prompts, a successful build or an admin preview mean the salesperson is ready.

First verify the Materials feature with the existing configured build/typecheck/lint and, where available, actual browser interaction at a narrow mobile width and desktop width. Check search, collapsed sections, full/section copy including failure fallback, accessible focus, readable text, navigation back to the existing workspace and no sign-out caused by scrolling. Preserve existing behavior and only repair issues attributable to the approved scope.

For authorization and persistence tests, use correctly authenticated sales_closer identities and an isolated test environment. If either prerequisite is missing, report UNVERIFIED and stop those tests; do not create production fixtures, fabricate a role through local storage, substitute an admin account or bypass consent.

With those prerequisites available, test assigned-lead access; another closer's lead denial; direct-write bypass prevention; shared versus private conversation fields; reassignment history; save/reload persistence; stage-transition validation; unknown legacy-stage behavior; next actions; and Won/Lost/Nurture handling. Verify server/API results, not just UI hiding. Never send real outreach, change real billing, run production migrations or activate a client during tests.

Use only fictional isolated fixtures. Show fixture IDs and cleanup evidence without exposing credentials or client data. Do not claim concurrency/idempotency protection unless the relevant tests actually run.

Return a test matrix: test, environment, authenticated role, expected behavior, observed result and PASS / FAIL / UNVERIFIED. Separate compiler/lint success from browser, backend and production verification. List remaining readiness blockers, the exact changes made and a named checkpoint. Do not call an untested state release-ready. STOP without publishing.

## Efficient execution rule

Use one bounded phase at a time. Reuse work that already satisfies the requirement; do not rebuild it just because this pack describes it. Stop on an unresolved data-migration or authorization prerequisite. Preserve evidence and report limitations rather than spending credits on repeated broad redesigns.
