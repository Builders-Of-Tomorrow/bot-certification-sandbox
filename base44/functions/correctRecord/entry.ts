import { assertOwner } from '../../shared/fieldSecurity.js';
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { applyProofTrustImpact } from '../../shared/trust.js';
import { syncMemoryProvenance } from '../../shared/memoryProvenance.js';

const CAT_CAP = {
  sales: 'lead_follow_up', marketing: 'email_marketing', seo: 'seo', website: 'website_changes',
  reputation: 'reviews', operations: 'customer_service', competitive: 'email_marketing', financial: 'payments'
};

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role === 'sales_closer') return Response.json({ error: 'Sales Closers cannot correct owner proof or business memory.' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const { entity, id, notes, corrected_values } = body;
    if (!['proof', 'memory'].includes(entity)) return Response.json({ error: "entity must be 'proof' or 'memory'." }, { status: 400 });
    if (!id) return Response.json({ error: 'id is required.' }, { status: 400 });
    if (!notes || !String(notes).trim()) return Response.json({ error: 'Please add a note explaining the correction.' }, { status: 400 });

    const actor = user.email || user.id;
    const cv = corrected_values || {};
    const now = new Date().toISOString();
    const PROOF_NUM = ['revenue_attributed', 'revenue_influenced', 'leads_created', 'bookings_created', 'customers_created', 'cost'];

    if (entity === 'proof') {
      const record = await base44.entities.ProofEntry.get(id).catch(() => null);
      if (!record) return Response.json({ error: 'Record not found.' }, { status: 404 });
      assertOwner(user, record, 'ProofEntry');
      if (user.role !== 'admin' && Object.keys(cv).length) {
        return Response.json({ error: 'Only admins may replace proof figures or evidence. Submit correction notes instead.' }, { status: 403 });
      }
      const changes = [];
      for (const k of [...PROOF_NUM, 'actual_outcome']) {
        if (cv[k] == null) continue;
        const oldVal = record[k] != null ? String(record[k]) : '';
        const newVal = k === 'actual_outcome' ? String(cv[k]) : String(Number(cv[k]));
        if (newVal !== oldVal) changes.push({ field: k, old: oldVal, new: newVal });
      }
      const hist = [...(record.correction_history || []), { at: now, by: actor, notes: String(notes).slice(0, 1000), changes }];
      const update = { disputed: true, correction_notes: String(notes).slice(0, 1000), ...(user.role === 'admin' ? { correction_history: hist } : {}) };
      for (const k of PROOF_NUM) if (cv[k] != null) update[k] = Number(cv[k]);
      if (cv.actual_outcome != null) update.actual_outcome = String(cv.actual_outcome).slice(0, 1500);
      const updated = await base44.asServiceRole.entities.ProofEntry.update(id, update);

      // ── Proof → Trust: corrected/disputed entries are negative evidence ──
      // A correction means the original claim was inaccurate. This applies a
      // negative trust impact (rejected tier), incremental to whatever was
      // already applied. Idempotent: if already rejected, delta is 0.
      let trustResult = null;
      try {
        let capability = 'customer_service';
        const oppId = record.opportunity_id || '';
        if (oppId) {
          const opp = await base44.entities.Opportunity.get(oppId).catch(() => null);
          if (opp?.category && CAT_CAP[opp.category]) capability = CAT_CAP[opp.category];
        }
        trustResult = await applyProofTrustImpact(base44.asServiceRole, {
          proofEntryId: id,
          missionId: record.mission_id || '',
          agent: record.agent || '',
          newTier: 'rejected',
          outcome: cv.actual_outcome ? String(cv.actual_outcome).slice(0, 200) : (record.actual_outcome || ''),
          evidenceSource: `correction: ${String(notes).slice(0, 100)}`,
          actor,
          capability,
          business_profile_id: record.business_profile_id || '',
          owner_user_id: record.owner_user_id || record.created_by_id || '',
        });
      } catch (trustErr) {
        await base44.asServiceRole.entities.AuditLog.create({ business_profile_id: record.business_profile_id || '', actor, action: 'proof_trust_impact_failed', tool: 'correct_record', input_summary: `Trust impact failed for ${id}: ${String(trustErr?.message || trustErr).slice(0, 200)}`, result: 'failed', error: String(trustErr?.message || trustErr) }).catch(() => {});
      }

      // ── Proof → Memory: corrected/disputed proof marks linked memory as rejected ──
      const memorySync = await syncMemoryProvenance(base44, id, 'rejected').catch(() => null);

      await base44.asServiceRole.entities.AuditLog.create({ business_profile_id: record.business_profile_id || '', actor, action: 'proof_corrected', tool: 'correct_record', input_summary: `proof ${id}: ${String(notes).slice(0, 200)}`, decision: `fields: ${changes.map((c) => c.field).join(', ') || 'note only'}`, result: 'corrected', external_id: id });
      return Response.json({ ok: true, record: updated, trust: trustResult, memory_sync: memorySync });
    }

    const record = await base44.entities.BusinessMemory.get(id).catch(() => null);
    if (!record) return Response.json({ error: 'Record not found.' }, { status: 404 });
    assertOwner(user, record, 'BusinessMemory');
    const changes = [];
    if (cv.insight != null && String(cv.insight).trim() !== String(record.insight || '').trim()) changes.push({ field: 'insight', old: String(record.insight || ''), new: String(cv.insight) });
    const hist = [...(record.correction_history || []), { at: now, by: actor, notes: String(notes).slice(0, 1000), changes }];
    const update = { disputed: true, correction_notes: String(notes).slice(0, 1000), correction_history: hist, verification_tier: 'rejected', verification_updated_at: now };
    if (cv.insight != null) update.insight = String(cv.insight).slice(0, 500);
    // verification_tier/verification_updated_at are admin-write fields; ownership
    // is verified above, so write through the service role.
    const updated = await base44.asServiceRole.entities.BusinessMemory.update(id, update);
    await base44.asServiceRole.entities.AuditLog.create({ business_profile_id: record.business_profile_id || '', actor, action: 'memory_corrected', tool: 'correct_record', input_summary: `memory ${id}: ${String(notes).slice(0, 200)}`, decision: `fields: ${changes.map((c) => c.field).join(', ') || 'note only'}`, result: 'corrected', external_id: id });
    return Response.json({ ok: true, record: updated });
  } catch (error) {
    return Response.json({ error: error.message }, { status: error?.status || 500 });
  }
}