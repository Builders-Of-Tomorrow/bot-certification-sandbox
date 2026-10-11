import { assertOwner } from '../../shared/fieldSecurity.js';
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role === 'sales_closer') return Response.json({ error: 'Sales Closers cannot create missions.' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const opportunityId = String(body.opportunity_id || '').trim();
    if (!opportunityId) return Response.json({ error: 'opportunity_id is required.' }, { status: 400 });

    const opportunity = await base44.entities.Opportunity.get(opportunityId).catch(() => null);
    if (!opportunity) return Response.json({ error: 'Opportunity not found.' }, { status: 404 });
    // SDK response may show is_sample=false even when true is stored (platform bug),
    // so source === 'test' is the reliable secondary signal.
    if (opportunity.is_sample || opportunity.source === 'test') return Response.json({ error: 'Sample/test opportunities cannot create real missions.' }, { status: 409 });
    if (!opportunity.business_profile_id) return Response.json({ error: 'Opportunity is not linked to a Business Twin.' }, { status: 409 });

    const profile = await base44.entities.BusinessProfile.get(opportunity.business_profile_id).catch(() => null);
    if (!profile) return Response.json({ error: 'Business Twin not found or not accessible.' }, { status: 404 });
    assertOwner(user, profile, 'BusinessProfile');

    const existing = await base44.entities.Mission.filter({
      business_profile_id: opportunity.business_profile_id,
      originating_opportunity_id: opportunity.id,
      is_sample: false
    }, '-created_date', 1).catch(() => []);
    if (existing?.[0]) {
      return Response.json({ ok: true, mission: existing[0], reused: true });
    }

    const approvalRequired = user.role !== 'admin' || !!opportunity.approval_required;
    const mission = await base44.asServiceRole.entities.Mission.create({
      business_profile_id: opportunity.business_profile_id,
      owner_user_id: profile.created_by_id || user.id,
      name: String(opportunity.title || 'BOT Mission').slice(0, 200),
      goal: String(opportunity.affected_goal || opportunity.recommended_action || opportunity.title || '').slice(0, 600),
      description: String(opportunity.description || '').slice(0, 1500),
      originating_opportunity: opportunity.id,
      originating_opportunity_id: opportunity.id,
      business_kpi: String(opportunity.affected_goal || '').slice(0, 250),
      expected_value: Math.max(0, Number(opportunity.estimated_revenue_impact) || 0),
      expected_cost: Math.max(0, Number(opportunity.estimated_cost) || 0),
      budget: Math.max(0, Number(opportunity.estimated_cost) || 0),
      actual_cost: 0,
      risk_level: opportunity.risk_level || 'medium',
      confidence: Number(opportunity.confidence_score ?? opportunity.confidence ?? 0),
      status: approvalRequired ? 'awaiting_approval' : 'approved',
      progress: 0,
      progress_percent: 0,
      assigned_agents: Array.isArray(opportunity.required_agents) ? opportunity.required_agents : [],
      approval_required: approvalRequired,
      approval_requirements: approvalRequired ? 'Owner approval required before execution because of cost/risk policy.' : '',
      success_condition: String(opportunity.recommended_action || opportunity.affected_goal || 'Complete the recommended action and record a measurable outcome.').slice(0, 800),
      rollback_strategy: 'Stop remaining actions and preserve the audit/proof history if the mission underperforms.',
      is_sample: false
    });

    let approval = null;
    if (approvalRequired) {
      approval = await base44.asServiceRole.entities.Approval.create({
        business_profile_id: opportunity.business_profile_id,
        owner_user_id: profile.created_by_id || user.id,
        mission_id: mission.id,
        mission: mission.id,
        opportunity: opportunity.id,
        title: `Approve mission: ${String(opportunity.title || 'BOT Mission').slice(0, 160)}`,
        proposed_action: String(opportunity.recommended_action || opportunity.title || '').slice(0, 800),
        recommended_action: String(opportunity.recommended_action || opportunity.title || '').slice(0, 800),
        reason: String(opportunity.priority_reason || opportunity.description || '').slice(0, 700),
        description: String(opportunity.description || '').slice(0, 1000),
        expected_benefit: String(opportunity.affected_goal || '').slice(0, 500),
        expected_outcome: String(opportunity.recommended_action || '').slice(0, 500),
        estimated_value: Math.max(0, Number(opportunity.estimated_revenue_impact) || 0),
        estimated_cost: Math.max(0, Number(opportunity.estimated_cost) || 0),
        max_cost: Math.max(0, Number(opportunity.estimated_cost) || 0),
        evidence: String(opportunity.evidence || '').slice(0, 1000),
        risk_level: opportunity.risk_level || 'medium',
        confidence: Number(opportunity.confidence_score ?? opportunity.confidence ?? 0),
        rollback_plan: 'Cancel before execution or stop remaining mission actions.',
        status: 'pending',
        is_sample: false
      });
    }

    await base44.entities.Opportunity.update(opportunity.id, {
      status: 'mission_created',
      mission_status: 'proposed'
    });

    await base44.asServiceRole.entities.AuditLog.create({
      business_profile_id: opportunity.business_profile_id,
      mission_id: mission.id,
      opportunity_id: opportunity.id,
      approval_id: approval?.id || '',
      actor: user.email || user.id,
      action: 'mission_created_from_opportunity',
      tool: 'create_mission_from_opportunity',
      input_summary: `${opportunity.title} → mission ${mission.id}`,
      decision: approvalRequired ? 'awaiting owner approval' : 'approved for planning',
      result: mission.status
    }).catch(() => {});

    return Response.json({ ok: true, mission, approval, reused: false });
  } catch (error) {
    console.error('createMissionFromOpportunity error', error);
    return Response.json({ error: error?.message || 'Could not create mission.' }, { status: error?.status || 500 });
  }
}
