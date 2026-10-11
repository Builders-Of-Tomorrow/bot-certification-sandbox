# Targeted sales reset — offline core completed

Date: 2026-09-26. App: BOT's OS Masters, `6aa32056f1351f25c4de0d2b`.

## Recovery point

Before any edits, saved `Before-Targeted-Sales-Reset-2026-09-26`.
Checkpoint ID: `6ab751f64232412b888f8048`.
Code commit: `5b0bac267dcc9f4568907d1c455400fcb41067c6`.
This is a code recovery point, not a verified database backup or a certification that the baseline is defect-free. No earlier checkpoint was restored: the historical candidates inspected already contained both legacy pipeline fields.

## Implemented, but not activated

- `src/lib/salesPipelineCore.js`: a dependency-free canonical pipeline and conditional sales-save command builder. `Lead.status` is the sole proposed pipeline authority. `lead_stage` is not writable through the new command builder.
- Exact stages: Assigned → First Contact → Discovery → Demo → Proposal → Negotiation → Won / Lost; Nurture is separate. Unassigned and Needs review are queues, not extra pipeline stages.
- Legacy/unknown values remain visible for review and are never silently converted. Existing notes can still be represented as a save without migrating the stage.
- Commands require authenticated server-supplied identity, verified workspace membership, matching lead ownership where applicable, and an expected record version. Prepared updates include tenant, owner, status and version predicates. A future executor must require `updated === 1` and handle conflicts explicitly.
- First Contact requires scoped conversation evidence, not an attempted call or voicemail. Demo booking/completion remains independent. Won requires deliberate lead-specific confirmation and has no payment, activation or revenue side effects.
- `tests/salesPipelineCore.test.mjs`: fictional fixtures only, with no SDK or external network access. Includes stage classification, command validation, protected-field rejection, note/follow-up round trips and simulated stale/reassigned-record conflicts.
- Added `npm run test:sales-core` and `npm run typecheck:sales-core`. No dependency changes.

## Executed verification

| Check | Result | Evidence scope |
| --- | --- | --- |
| Node test runner | 73 passed; 0 failed | OFFLINE UNIT/FIXTURE PASS; not a live database test |
| Dedicated core typecheck | Exit 0 | STATIC_PASS |
| Existing app lint | Exit 0 | STATIC_PASS; its existing configuration does not lint every project file |
| Existing app typecheck | Exit 0 | STATIC_PASS; dedicated core typecheck was run separately |
| Existing app build command | Exit 0 | STATIC_PASS; no publishing performed |
| Live import search | No references from app/runtime files | Core is not connected to live screens or functions |
| Real closer/direct SDK/RLS tests | Not run | NOT_TESTED |
| Browser/iPhone end-to-end tests | Not run | NOT_TESTED |
| Database backup/restore verification | Not completed | BLOCKED: attempted privileged CLI export was blocked before execution; no verified data export was produced |

Existing validation command logs were written to sandbox path `/tmp/bot-sales-validation.1lu1Ch`; that temporary path is not durable backup storage.

## Unchanged

No production records, entity schemas, RLS, backend functions, workflows, existing screens, materials, pricing, payment systems, integrations, or user accounts were changed. No migration, rollback, outreach, appointment, charge, deployment or publish operation was performed. New core/test files and package scripts are the only implementation changes, alongside this handoff document.

## Required before live integration

1. Complete an authorized sales-data export through an available normal export route. Preserve Lead and Conversation records, IDs, tenant links, assignments, notes, histories and timestamps. Validate completeness and recovery without writing to production. Do not retry a blocked privileged operation or treat a code checkpoint as a database backup.
2. Establish a genuinely isolated runtime environment. Do not assume an editor Test Data toggle routes backend functions away from production. Do not use `is_sample` as a security or isolation boundary.
3. Integrate the core with existing screens and server functions, not a second Sales Workspace. Coordinate the Lead.status schema, every reader/writer, import handling and conversation-triggered automation. Keep raw legacy values available until each migration decision is reviewed. The new command builder intentionally does not perform migration or execute writes.
4. Implement server-derived workspace membership and field protections on direct entity writes; this core alone does not resolve the existing RLS bypass risk. Its identity/membership/conversation arguments must never be trusted from browser request bodies. Preserve the single Conversation timeline and verify private-note visibility on reassignment.
5. Run actual admin/closer/cross-tenant, direct-write and save/reload tests in isolation, including assignment, note persistence, stages, follow-ups and duplicate/retry handling. Verify backend deployment can import the shared core. Coordinate any stage-history reason schema extension. Only then switch live readers/writers with reviewed data changes and rollback protection.

Do not report the sales reset, data backup, permission fix or live workflow as complete. Only the isolated core and the recorded offline/static checks are complete.
