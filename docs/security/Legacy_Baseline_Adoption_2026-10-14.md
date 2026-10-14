# Legacy configuration baseline adoption — sandbox review

Date: 2026-10-14. Scope: BOT Certification Sandbox (6acba3f0176155e7cebeec91).
Production app 6aa32056f1351f25c4de0d2b has NOT received this patch or migration.

## Verified production configuration (read only)
- Workspace: Builders of Tomorrow, 6ab0642e0e389e6697242ad3.
- Configuration: 6ab0642d567d054f36287577, created 2026-09-20.
- Existing configuration is general, website_required=false, ready_for_review,
  with the same 12 module IDs as Default Clean Client Template v1.1.
- Missing template_id, template_version and template_content_hash.
- Approved template: 6ab6290fb04fe90b18d522c3, created 2026-09-25.
- Recomputed template hash wskhm7 matches approved registry 6ac1f5a2295965ca647fe443.
- This establishes compatibility, NOT historical creation provenance.
- Profile client_configuration_id is null, while configuration references the
  correct profile; migration permits this legacy state without changing that link.
- Latest profile read: automation_level=recommend, automation_paused=false.
  The migration will refuse execution until automation is explicitly paused.
- Google OAuth record was separately saved before this patch; it is not part of
  the template migration and does not certify Gmail workflow outcomes.

## Patch
1. ClientConfiguration: three admin-only adoption metadata fields.
2. saveClientConfiguration: new adopt_template_baseline intent, routed to shared helper.
   All existing ordinary setup logic is preserved.
3. templateBaselineMigration.js: admin-only default dry run; explicit revision and
   existing-workspace confirmation for execution; full pre-change config in AuditLog;
   only template/adoption metadata changes, no workspace/lead/mission writes.
4. clientIsolation.ts: adopted baseline must have matching completed audit and current
   unrevoked approved template hash. Evidence explicitly says original creation
   provenance is unknown. All seven checks remain. Adoption metadata binds fingerprint.
5. Thirteen new offline regression tests.

## Validation
- 190/190 automated tests pass (node --test tests/*.test.mjs tests/*.test.cjs).
- Includes 13 migration tests: dry run zero writes; ID/business-data preservation;
  owner/closer/anonymous denial; wrong workspace/owner/backlink; revoked/draft/changed
  templates; incompatible modules/vertical/website; active automation/live launch;
  duplicate configurations; explicit revision confirmation; audit failure;
  interruption recovery; audit tampering; seven-check gate and fingerprint; endpoint.
- npm run build, npm run lint, npm run typecheck: exit 0.
- git diff --check: pass.
- These are sandbox SOURCE and mocked entity/API checks, not hosted-session/RLS proof.
  No live migration was invoked; live launch gate has not been rerun by this patch.

## Production procedure (separate approval required)
The clone contains older ordinary setup code than production. Port only the exact
new import/intent branch, helper, schema fields and gate edits; do not replace whole
production files with clone versions.
1. Re-read/backup production source and exact configuration, profile, approved template
   and registry. Obtain approval for the targeted production patch and migration.
2. Pause automation, retaining its prior state for recovery; do not enable workflows.
3. Validate targeted patch against current production source and hosted sandbox test session.
4. Call saveClientConfiguration with intent=adopt_template_baseline, existing IDs,
   reason and stable migration_attempt_id. dry_run defaults true.
5. Review plan; execute same attempt with dry_run=false,
   confirm_existing_workspace=true and exact expected_updated_at from plan.
6. Read back config/audit, check workspace and business data preservation, rerun all
   seven hosted launch checks. Do not activate automatically.
7. Original configuration is retained in audit.evidence.original_configuration for
   controlled recovery. A completion failure leaves the gate blocked and can be
   resumed with the same attempt; there is no automatic rollback of business data
   because business data is not modified.

## Limits
The platform does not provide a transaction/CAS for this multi-record operation.
There is a pre-write revision check but no claim of atomic concurrent admin edits.
Keep administrative configuration edits serialized during migration.
