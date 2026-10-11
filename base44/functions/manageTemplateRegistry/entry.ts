import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { computeTemplateContentHash } from '../../shared/clientScope.js';

// Manage the TemplateRegistry — admin-only. Supports two actions:
//   1. register   — create or update a registry entry for a template (approved)
//   2. revoke     — mark an approved entry as revoked (with a reason)
// Every action writes an AuditLog entry. The registry is what the
// template_provenance launch-gate check verifies against.

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || '').trim();

    if (user.role !== 'admin') {
      await base44.asServiceRole.entities.AuditLog.create({
        actor: user.email || user.id,
        action: 'template_registry_access_denied',
        tool: 'manageTemplateRegistry',
        input_summary: `Non-admin (role=${user.role}) attempted to manage template registry (action=${action || '?'})`,
        result: 'denied',
      }).catch(() => {});
      return Response.json({ error: 'Only admins can manage the Template Registry.' }, { status: 403 });
    }

    if (action === 'register') {
      const templateId = String(body.template_id || '').trim();
      if (!templateId) return Response.json({ error: 'template_id is required' }, { status: 400 });

      // Load the template to compute its content hash.
      const template = await base44.asServiceRole.entities.ClientTemplate
        .get(templateId)
        .catch(() => null);
      if (!template) return Response.json({ error: 'Template not found' }, { status: 404 });
      if (template.status !== 'approved') {
        return Response.json({ error: `Template "${template.name}" is not approved (status: ${template.status}).` }, { status: 400 });
      }

      const contentHash = computeTemplateContentHash(template);
      const now = new Date().toISOString();
      const actorName = user.full_name || user.email || user.id;

      // Find existing registry entry for this template_id + version + content_hash.
      const existing = await base44.asServiceRole.entities.TemplateRegistry
        .filter({ template_id: templateId, version: String(template.version), content_hash: contentHash }, '-approved_at', 10)
        .catch(() => []);

      let record;
      if (existing && existing.length > 0) {
        // Update the existing entry to approved (in case it was revoked).
        record = await base44.asServiceRole.entities.TemplateRegistry
          .update(existing[0].id, {
            status: 'approved',
            approved_by: user.id,
            approved_at: now,
            revoked_by: '',
            revoked_at: null,
            revoke_reason: '',
            template_name: template.name,
          });
        // Dedup race-created duplicates.
        for (let i = 1; i < existing.length; i++) {
          try { await base44.asServiceRole.entities.TemplateRegistry.delete(existing[i].id); } catch (_e) { /* concurrent dedup */ }
        }
      } else {
        record = await base44.asServiceRole.entities.TemplateRegistry.create({
          template_id: templateId,
          template_name: template.name,
          version: String(template.version),
          content_hash: contentHash,
          status: 'approved',
          approved_by: user.id,
          approved_at: now,
        });
      }

      // Audit.
      await base44.asServiceRole.entities.AuditLog.create({
        actor: user.email || user.id,
        action: 'template_registry_registered',
        tool: 'manageTemplateRegistry',
        input_summary: `Registered template "${template.name}" v${template.version} (hash ${contentHash}) in registry`,
        result: 'completed',
        external_id: record?.id,
      }).catch(() => {});

      return Response.json({ ok: true, registry_entry: record, content_hash: contentHash });
    }

    if (action === 'revoke') {
      const registryId = String(body.registry_id || '').trim();
      const revokeReason = String(body.revoke_reason || '').trim();
      if (!registryId) return Response.json({ error: 'registry_id is required' }, { status: 400 });
      if (!revokeReason) return Response.json({ error: 'revoke_reason is required' }, { status: 400 });

      const entry = await base44.asServiceRole.entities.TemplateRegistry
        .get(registryId)
        .catch(() => null);
      if (!entry) return Response.json({ error: 'Registry entry not found' }, { status: 404 });

      const now = new Date().toISOString();
      const updated = await base44.asServiceRole.entities.TemplateRegistry
        .update(registryId, {
          status: 'revoked',
          revoked_by: user.id,
          revoked_at: now,
          revoke_reason: revokeReason,
        });

      // Audit.
      await base44.asServiceRole.entities.AuditLog.create({
        actor: user.email || user.id,
        action: 'template_registry_revoked',
        tool: 'manageTemplateRegistry',
        input_summary: `Revoked template registry entry ${registryId} (template ${entry.template_id} v${entry.version})`,
        decision: `reason: ${revokeReason}`,
        result: 'completed',
        external_id: registryId,
      }).catch(() => {});

      return Response.json({ ok: true, registry_entry: updated });
    }

    return Response.json({ error: 'action must be "register" or "revoke"' }, { status: 400 });
  } catch (error: any) {
    return Response.json({ error: error.message || 'Could not manage template registry.' }, { status: 500 });
  }
}