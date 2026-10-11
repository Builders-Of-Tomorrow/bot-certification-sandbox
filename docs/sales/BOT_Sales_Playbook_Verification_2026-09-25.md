# BOT Sales Playbook — verification record

Date: 25 September 2026
App: BOT’s OS Masters — 6aa32056f1351f25c4de0d2b
Release status: DRAFT; NOT PUBLISHED; LIVE USER VERIFICATION PENDING.

## Completed scope

Reused the existing `/sales` Materials tab rather than creating a second workspace. Added one canonical static Markdown playbook and a searchable, expandable component with section/full-copy controls and an honest clipboard fallback. Re-exported that component through the existing EmptyTab module; left Commissions unchanged. Added Vite client type declarations so the raw Markdown import is type-checked. Saved a three-phase Base44 prompt pack.

The playbook follows Assigned → First Contact → Discovery → Demo → Proposal → Negotiation → Won / Lost, with Nurture separate. It includes the established BOT Master Prospect Research Template, scripts, discovery, demo guidance, objections, approved-pricing controls, closing/handoff and follow-up discipline. It does not create a second pricing authority or certify product readiness.

This work used Base44's direct editing tools. The AI-builder chat was not used to execute the saved prompt pack.

## Tests actually run

- PASS — targeted ESLint for src/components/sales/SalesMaterialsTab.jsx and src/components/sales/EmptyTab.jsx; exit 0.
- PASS — npm run build; exit 0.
- PASS — npm run typecheck; exit 0.
- PASS — Node source/content assertions for the explicit 14-section title sequence, exact locked pipeline, separate Nurture path, search predicate and no-result behavior, clipboard fallback code, 44-pixel target classes, Materials re-export, unchanged Commissions export and absence of new backend/network calls in the component; exit 0.

Diagnostics: the first shell check started in `/` rather than `/app`, so it did not test the app. Checks were rerun from `/app`. The first type check identified the missing raw-text type declaration, which was repaired before the successful rerun. An initial content test incorrectly expected 15 sections; it was corrected to compare all 14 explicit section titles and then passed. No application section was removed to make the test pass.

## Explicit limits

Browser rendering, clipboard interaction, keyboard interaction, actual iPhone scrolling/session behavior and a real sales_closer login were NOT tested in this pass. Source assertions and a successful build are not substitutes for those tests.

No RLS, reassignment privacy, direct-write bypass, server concurrency, migration idempotency or actual saved-record persistence test was run. Previous readiness gaps remain UNVERIFIED.

Existing stage values were inspected in src/lib/salesHelpers.js and src/pages/Pipeline.jsx; legacy lead_stage was identified in src/lib/leadSheetHelpers.js. No lead records or production schemas were changed, no status migration was run and no updated status counts were queried. The locked business decision is not a completed live pipeline migration.

No messages were sent, appointments booked, payments taken, commissions calculated, clients activated or app publication requested. No backend functions, workflows, entity schemas or access-control code were edited in this change set.

## Checkpoints and saved instructions

Pre-change checkpoint: Before-Sales-Playbook-Materials-2026-09-25
ID: 6ab6f20d048b16b79243f719
Commit: 08bef5faa7c43c1dc6c6d335cefa88ea6a163fbd

Prompt pack: docs/sales/BOT_Sales_Playbook_Base44_Prompts.md
Training source: src/content/botSalesPlaybook.md
Component: src/components/sales/SalesMaterialsTab.jsx

The next bounded phase is the read-only canonical-pipeline audit and migration plan. Production migration and publication require separate approval. Do not rebuild the completed Materials integration.
