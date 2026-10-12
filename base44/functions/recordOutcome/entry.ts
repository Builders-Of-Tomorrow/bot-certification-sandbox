import { assertOwner, assertMissionApproval } from '../../shared/fieldSecurity.js';
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { applyTrustChange } from '../../shared/trust.js';
import { getVerificationTier } from '../../shared/proofVerification.js';

const CAT_CAP = {
  sales: 'lead_follow_up', marketing: 'email_marketing', seo: 'seo', website: 'website_changes',
  reputation: 'reviews', operations: 'customer_service', competitive: 'email_marketing', financial: 'payments'
};

const MAX_AMOUNT = 50_000_000;
const MAX_ROI_PCT = 10_000;

// Clone-only certification quarantine. Request fields cannot enable external services.
const QUARANTINE_EXTERNAL_SERVICES = true;

export default async function(req) {
  if (QUARANTINE_EXTERNAL_SERVICES) {
    return Response.json({ error: "External services are disabled in the certification sandbox.", code: "SANDBOX_EXTERNAL_SERVICE_BLOCKED" }, { status: 423 });
  }
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role === 'sales_closer') return Response.json({ error: 'Sales Closers cannot record mission outcomes.' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const { mission_id } = body;
    let { leads_created, bookings_created, customers_created, revenue_attributed, revenue_influenced, cost, hours_saved, outcome_notes } = body;
    if (!mission_id) return Response.json({ error: 'mission_id is required.' }, { status: 400 });

    const mission = await base44.entities.Mission.get(mission_id).catch(() => null);
    if (!mission) return Response.json({ error: 'Mission not found.' }, { status: 404 });
    assertOwner(user, mission, 'Mission');
    await assertMissionApproval(base44, user, mission);
    const outcomeKey = String(body.outcome_idempotency_key || `mission_outcome:${mission.id}`);
    const existingProof = await base44.entities.ProofEntry.filter({
      business_profile_id: mission.business_profile_id || '',
      outcome_idempotency_key: outcomeKey
    }, '-created_date', 1).catch(() => []);
    if (existingProof?.[0]) {
      return Response.json({ ok: true, reused: true, mission_status: mission.status, proof: existingProof[0] });
    }
    if (['completed', 'partially_successful', 'failed', 'rolled_back', 'cancelled'].includes(mission.status)) {
      return Response.json({ error: `An outcome is already recorded for this mission (${mission.status}). Use Dispute/Correct to amend it.` }, { status: 409 });
    }

    // Owners may close a finished workflow, but never supply the figures that
    // certify its results. Reconcile immutable server-generated task proof.
    let clientNotes = '';
    // Owner-reported: a non-admin closes a mission whose tasks were not all
    // executed with BOT proof (e.g. advice-only tasks). The figures are kept,
    // but marked unverified + owner_reported: they never count toward verified
    // value or Trust until an admin or a connected system verifies them.
    let ownerReported = false;
    if (user.role !== 'admin') {
      const tasks = await base44.entities.AITask.filter({ mission_id: mission.id, business_profile_id: mission.business_profile_id }, '-created_date', 100);
      const evidenced = tasks.length > 0 && tasks.length < 100 && tasks.every(t => t.status === 'completed' && t.proof_entry_id);
      if (!evidenced) {
        ownerReported = true;
        clientNotes = String(outcome_notes || '').slice(0, 1000);
        outcome_notes = `Owner-reported outcome (not yet verified)${clientNotes ? `: ${clientNotes}` : '.'}`;
      }
    }
    if (user.role !== 'admin' && !ownerReported) {
      const tasks = await base44.entities.AITask.filter({ mission_id: mission.id, business_profile_id: mission.business_profile_id }, '-created_date', 100);
      const totals = { leads_created: 0, bookings_created: 0, customers_created: 0, revenue_attributed: 0, revenue_influenced: 0, cost: 0, hours_saved: 0 };
      const seen = new Set();
      for (const task of tasks) {
        assertOwner(user, task, 'AITask');
        const proof = await base44.entities.ProofEntry.get(task.proof_entry_id).catch(() => null);
        assertOwner(user, proof, 'ProofEntry');
        if (seen.has(proof.id) || proof.task_id !== task.id || proof.mission_id !== mission.id || proof.business_profile_id !== mission.business_profile_id || proof.source !== 'real' || proof.outcome_idempotency_key !== `task_execution:${task.id}`) {
          return Response.json({ error: 'Task proof is incomplete, duplicated or does not match this mission.' }, { status: 403 });
        }
        seen.add(proof.id);
        for (const key of Object.keys(totals)) {
          const value = Number(proof[key] || 0);
          if (!Number.isFinite(value) || value < 0) return Response.json({ error: 'Task proof requires admin review.' }, { status: 403 });
          totals[key] += value;
        }
      }
      // Existing forms send blank numeric inputs as zero. A nonzero submission
      // must agree with the independently read evidence; it is never authority.
      for (const key of Object.keys(totals)) {
        if (Number(body[key] || 0) !== 0 && Number(body[key]) !== totals[key]) {
          return Response.json({ error: 'Only admins may replace measured figures. Submit a proof dispute instead.' }, { status: 403 });
        }
      }
      ({ leads_created, bookings_created, customers_created, revenue_attributed, revenue_influenced, cost, hours_saved } = totals);
      clientNotes = String(outcome_notes || '').slice(0, 1000);
      outcome_notes = `Outcome reconciled from ${tasks.length} completed BOT task proof records.`;
    }

    const n = (v) => Math.max(0, Number(v) || 0);
    const leadN = n(leads_created), bookN = n(bookings_created), custN = n(customers_created);
    const revA = n(revenue_attributed), revI = n(revenue_influenced), costN = n(cost), hoursN = n(hours_saved);
    const estProfit = revA - costN;
    const roi = costN > 0 ? Math.round((estProfit / costN) * 100) : (estProfit > 0 ? 100 : 0);
    const success = revA > 0 || leadN > 0 || bookN > 0 || custN > 0 || hoursN > 0;

    if (revA > MAX_AMOUNT || revI > MAX_AMOUNT || costN > MAX_AMOUNT) {
      return Response.json({ error: 'Unusually large outcome value entered. Please verify the figures.' }, { status: 422 });
    }
    if (costN > 0 && roi > MAX_ROI_PCT) {
      return Response.json({ error: 'Unusually high ROI entered. Please verify the revenue and cost figures.' }, { status: 422 });
    }

    const opportunityId = mission.originating_opportunity_id || mission.originating_opportunity || '';
    const opp = opportunityId ? await base44.entities.Opportunity.get(opportunityId).catch(() => null) : null;

    const proof = await base44.asServiceRole.entities.ProofEntry.create({
      business_profile_id: mission.business_profile_id || '',
      owner_user_id: mission.owner_user_id || user.id,
      outcome_idempotency_key: outcomeKey,
      opportunity_id: opportunityId,
      mission_id: mission.id,
      agent: (mission.assigned_agents || []).join(', ') || 'bot',
      action: mission.name,
      evidence: opp?.evidence || '',
      business_reason: mission.goal || '',
      cost: costN,
      estimated_value: Number(mission.expected_value) || 0,
      actual_outcome: String(outcome_notes || (success ? 'Successful outcome recorded.' : 'No measurable outcome.')),
      leads_created: leadN,
      bookings_created: bookN,
      customers_created: custN,
      hours_saved: hoursN,
      revenue_influenced: revI,
      revenue_attributed: revA,
      estimated_profit: estProfit,
      roi,
      confidence: mission.confidence != null ? mission.confidence : null,
      owner_approval: !!mission.approval_required,
      trust_impact: 0,
      trust_applied_tier: 'unverified',
      verification_tier: 'unverified',
      owner_reported: ownerReported,
      source: 'real',
      ...(clientNotes ? { correction_notes: clientNotes } : {})
    });

    const expected = Number(mission.expected_value) || 0;
    const expectedCost = Number(mission.expected_cost) || 0;
    let lessonResp = null;
    try {
      const lessonPrompt = `You are BOT learning from a completed business mission. Turn this outcome into ONE concise, specific lesson for this business.\n\nMission: ${mission.name}\nGoal: ${mission.goal || ''}\nExpected value: ${mission.expected_value}\nCategory: ${opp?.category || 'general'}\nActual results: ${leadN} leads, ${bookN} bookings, ${custN} customers, $${revA} revenue attributed, $${revI} influenced, $${costN} cost.\nNotes: ${outcome_notes || 'none'}\n\nReturn a single insight, brief evidence, business impact and confidence score 0-100.`;
      lessonResp = await base44.asServiceRole.integrations.Core.InvokeLLM({
        prompt: lessonPrompt,
        response_json_schema: {
          type: 'object', properties: { insight: { type: 'string' }, evidence: { type: 'string' }, business_impact: { type: 'string' }, confidence_score: { type: 'number' } }, required: ['insight']
        }
      });
    } catch (llmErr) {
      await base44.asServiceRole.entities.AuditLog.create({ business_profile_id: mission.business_profile_id || '', mission_id: mission.id, actor: user.email || user.id, action: 'memory_generation_failed', tool: 'record_outcome', input_summary: `mission ${mission.id}`, result: 'failed', error: String(llmErr?.message || llmErr) });
    }

    let memory = null;
    if (lessonResp && lessonResp.insight) {
      // proof_entry_id / verification fields are admin-write; mission ownership
      // was verified above, so create through the service role with an owner.
      memory = await base44.asServiceRole.entities.BusinessMemory.create({
        business_profile_id: mission.business_profile_id || '',
        owner_user_id: mission.owner_user_id || user.id,
        is_sample: false,
        insight: String(lessonResp.insight).slice(0, 500),
        category: opp?.category || 'general',
        evidence: String(lessonResp.evidence || outcome_notes || '').slice(0, 1000),
        confidence_score: Math.min(100, Math.max(0, Number(lessonResp.confidence_score) || 0)),
        confidence: Math.min(100, Math.max(0, Number(lessonResp.confidence_score) || 0)),
        data_source: 'mission_outcome', observations: 1, related_mission: mission.id,
        business_impact: String(lessonResp.business_impact || '').slice(0, 500), actively_used: true, disputed: false,
        proof_entry_id: proof.id,
        verification_tier: getVerificationTier(proof),
        verification_updated_at: new Date().toISOString()
      });
    }

    const cap = CAT_CAP[opp?.category] || 'customer_service';
    const parts = [];
    let delta = 0;
    // Unverified outcomes do NOT create positive Trust merely because BOT
    // claimed success. Positive Trust comes only from verification (owner or
    // system). Failures remain negative regardless of verification.
    if (success) { parts.push('unverified success (no positive trust — await verification)'); }
    else { delta -= 3; parts.push('no measurable result (-3)'); }
    let estimate_accuracy = 100, cost_accuracy = 100;
    if (expected > 0) {
      const err = Math.abs(revA - expected) / expected;
      estimate_accuracy = Math.round(Math.max(0, Math.min(100, 100 - err * 100)));
      if (err <= 0.2) { delta += 1; parts.push('accurate estimate (+1)'); }
      else if (err > 2) { delta -= 1; parts.push('estimate missed (-1)'); }
    }
    if (expectedCost > 0) {
      const cerr = Math.abs(costN - expectedCost) / expectedCost;
      cost_accuracy = Math.round(Math.max(0, Math.min(100, 100 - cerr * 100)));
      if (cerr <= 0.25) { delta += 1; parts.push('on-budget (+1)'); }
      else if (cerr > 2) { delta -= 1; parts.push('cost overrun (-1)'); }
    }
    delta = Math.max(-8, Math.min(6, delta));

    // Owner-reported figures are self-entered, so they must not move Trust in
    // either direction. Trust is applied later if the entry is verified.
    const trustResult = ownerReported
      ? { delta: 0, score: null, explanation: 'Owner-reported outcome — Trust unchanged until an admin or connected system verifies it.' }
      : await applyTrustChange(base44.asServiceRole, {
          capability: cap,
          business_profile_id: mission.business_profile_id,
          owner_user_id: mission.owner_user_id || user.id,
          delta,
          reason: `Outcome on "${mission.name}": ${parts.join(', ')}`,
          actor: user.email || user.id,
          success,
          rollback: false,
          metrics: { estimate_accuracy, cost_accuracy }
        });

    await base44.asServiceRole.entities.ProofEntry.update(proof.id, { trust_impact: trustResult.delta }).catch(() => {});

    const missionStatus = success ? (expected > 0 && revA >= expected ? 'completed' : 'partially_successful') : 'failed';
    await base44.asServiceRole.entities.Mission.update(mission.id, {
      status: missionStatus,
      actual_cost: costN,
      attributed_revenue: revA,
      outcome: String(outcome_notes || (success ? 'Completed.' : 'Failed — no measurable outcome.')),
      progress_percent: 100,
      progress: 100,
      learning_summary: lessonResp?.insight ? String(lessonResp.insight).slice(0, 500) : ''
    });
    if (opportunityId) {
      await base44.entities.Opportunity.update(opportunityId, { mission_status: 'completed' }).catch(() => {});
    }

    await base44.asServiceRole.entities.AuditLog.create({ business_profile_id: mission.business_profile_id || '', mission_id: mission.id, opportunity_id: opportunityId, proof_entry_id: proof.id, actor: user.email || user.id, action: 'mission_outcome_recorded', tool: 'record_outcome', input_summary: `mission ${mission.id}: ${missionStatus}`, decision: ownerReported ? 'owner_reported (unverified)' : 'reconciled', result: missionStatus, external_id: proof.id });

    return Response.json({ ok: true, owner_reported: ownerReported, mission_status: missionStatus, trust_delta: trustResult.delta, trust_score: trustResult.score, trust_explanation: trustResult.explanation, proof, memory });
  } catch (error) {
    return Response.json({ error: error.message }, { status: error?.status || 500 });
  }
}