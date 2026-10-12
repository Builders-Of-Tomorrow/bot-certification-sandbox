import { assertOwner, assertMissionApproval } from '../../shared/fieldSecurity.js';
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { CAT_CAP, RISK_SCORE, channelFor, isValidDraft } from '../../shared/missionPlan.js';

// Clone-only certification quarantine. Request fields cannot enable external services.
const QUARANTINE_EXTERNAL_SERVICES = true;

export default async function(req) {
  if (QUARANTINE_EXTERNAL_SERVICES) {
    return Response.json({ error: "External services are disabled in the certification sandbox.", code: "SANDBOX_EXTERNAL_SERVICE_BLOCKED" }, { status: 423 });
  }
  let base44 = null;
  let lockedMissionId = null;
  try {
    base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role === 'sales_closer') return Response.json({ error: 'Sales Closers cannot run missions.' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const { mission_id } = body;
    if (!mission_id) return Response.json({ error: 'mission_id is required.' }, { status: 400 });

    const mission = await base44.entities.Mission.get(mission_id).catch(() => null);
    if (!mission) return Response.json({ error: 'Mission not found.' }, { status: 404 });
    assertOwner(user, mission, 'Mission');
    if (!['approved', 'planning', 'proposed', 'running', 'monitoring'].includes(mission.status)) {
      return Response.json({ error: `Mission is ${mission.status}. Approve it before execution.` }, { status: 409 });
    }
    await assertMissionApproval(base44, user, mission);

    if (mission.execution_running && mission.execution_started_at) {
      const ageMs = Date.now() - new Date(mission.execution_started_at).getTime();
      if (ageMs < 5 * 60 * 1000) return Response.json({ error: 'This mission is already being planned or started.' }, { status: 429 });
    }
    const missionExecutionKey = String(body.idempotency_key || `mission_plan:${mission.id}`);
    await base44.asServiceRole.entities.Mission.update(mission.id, {
      execution_running: true,
      execution_started_at: new Date().toISOString(),
      execution_idempotency_key: missionExecutionKey
    });
    lockedMissionId = mission.id;

    const existingTasks = await base44.entities.AITask.filter({ mission_id, business_profile_id: mission.business_profile_id, is_sample: false }, '-created_date', 50).catch(() => []);
    if ((mission.status === 'running' || mission.status === 'monitoring') && (existingTasks || []).length > 0) {
      return Response.json({ ok: true, tasks: existingTasks, duplicated: true });
    }
    if ((existingTasks || []).length > 0) {
      await base44.asServiceRole.entities.Mission.update(mission.id, { status: 'running', progress_percent: 15, progress: 15 });
      return Response.json({ ok: true, tasks: existingTasks, reused: true });
    }

    const opportunityId = mission.originating_opportunity_id || mission.originating_opportunity || '';
    const opp = opportunityId ? await base44.entities.Opportunity.get(opportunityId).catch(() => null) : null;

    const profile = mission.business_profile_id
      ? await base44.entities.BusinessProfile.get(mission.business_profile_id).catch(() => null)
      : (await base44.entities.BusinessProfile.list('-updated_date', 1).catch(() => []))[0] || null;
    const businessProfileId = mission.business_profile_id || profile?.id || '';
    if (!businessProfileId) return Response.json({ error: 'Mission is not linked to a Business Twin.' }, { status: 409 });

    const relatedLeadIds = Array.isArray(opp?.related_customers_leads) ? opp.related_customers_leads.map(String).slice(0, 12) : [];
    const targetLeads = (await Promise.all(relatedLeadIds.map((id) => base44.entities.Lead.get(id).catch(() => null))))
      .filter((lead) => lead && (!lead.business_profile_id || lead.business_profile_id === businessProfileId))
      .map((lead) => ({ id: lead.id, business_name: lead.business_name, contact_name: lead.contact_name, email: lead.email, phone: lead.phone, status: lead.status, next_follow_up: lead.next_follow_up, estimated_value: lead.estimated_value || 0 }));

    const planPrompt = `You are BOT, an AI business operating system. Create a concise execution plan for this mission as a short list of tasks.

MISSION:
Name: ${mission.name}
Goal: ${mission.goal || ''}
Description: ${mission.description || ''}
Success condition: ${mission.success_condition || ''}
Risk level: ${mission.risk_level || 'medium'}
Budget: ${mission.budget != null ? mission.budget : ''}
Expected value: ${mission.expected_value != null ? mission.expected_value : ''}
Assigned agents: ${(mission.assigned_agents || []).join(', ')}

OPPORTUNITY CONTEXT:
${opp ? JSON.stringify({ title: opp.title, category: opp.category, recommended_action: opp.recommended_action, evidence: opp.evidence, priority_reason: opp.priority_reason }) : 'none'}

REAL TARGET LEADS (use only these IDs/contacts; may be empty):
${JSON.stringify(targetLeads, null, 2)}

Return 3 to 6 short, actionable tasks. Each task: title (max 80 chars), description (one sentence), owner_agent (one of: executive, research, sales, marketing, seo, customer_success), required_tools (array such as "email","calendar","analytics","crm","lead"). Use "email" for follow-up/outreach emails, "calendar" for booking/reminders, "crm"/"lead" for lead or pipeline actions.`;

    let rawTasks = [];
    try {
      const llmResp = await base44.asServiceRole.integrations.Core.InvokeLLM({
        prompt: planPrompt,
        response_json_schema: {
          type: 'object',
          properties: {
            tasks: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  description: { type: 'string' },
                  owner_agent: { type: 'string' },
                  required_tools: { type: 'array', items: { type: 'string' } }
                },
                required: ['title']
              }
            }
          },
          required: ['tasks']
        }
      });
      rawTasks = (llmResp && Array.isArray(llmResp.tasks)) ? llmResp.tasks : [];
    } catch (llmErr) {
      await base44.asServiceRole.entities.AuditLog.create({
        actor: user.email || user.id,
        action: 'mission_execution_started',
        tool: 'run_mission',
        input_summary: `mission ${mission.id}: plan failed`,
        result: 'failed',
        error: String(llmErr?.message || llmErr),
        external_id: mission.id
      }).catch(() => {});
      return Response.json({ error: 'Could not build the execution plan — please retry in a moment.' }, { status: 502 });
    }

    const planned = rawTasks.filter((t) => t && t.title).map((t) => ({
      title: String(t.title).slice(0, 200),
      description: String(t.description || '').slice(0, 800),
      owner_agent: String(t.owner_agent || '').slice(0, 50),
      required_tools: Array.isArray(t.required_tools) ? t.required_tools.map(String).slice(0, 10) : [],
      channel: channelFor(t.required_tools)
    }));

    if (planned.length === 0) {
      await base44.asServiceRole.entities.AuditLog.create({
        actor: user.email || user.id,
        action: 'mission_execution_started',
        tool: 'run_mission',
        input_summary: `mission ${mission.id}: empty plan`,
        result: 'failed',
        external_id: mission.id
      }).catch(() => {});
      return Response.json({ error: 'The plan came back empty — please retry.' }, { status: 422 });
    }

    const executable = planned.map((t, i) => ({ ...t, idx: i })).filter((t) => t.channel);
    let payloads = {};
    if (executable.length > 0) {
      const draftList = executable.map((t) => `[${t.idx}] channel: ${t.channel} | title: ${t.title} | description: ${t.description}`).join('\n');
      const draftPrompt = `You are BOT, drafting the EXACT payload needed to execute each task below. Fill every relevant field with ready-to-use content based only on the supplied context.

BUSINESS CONTEXT
Name: ${profile?.business_name || 'this business'}
Services: ${(profile?.services || []).join(', ') || profile?.core_offers || 'professional services'}
Ideal customers: ${profile?.ideal_customers || 'small and mid-size businesses'}
Service area: ${profile?.service_area || 'local'}
Mission: ${mission.name} — ${mission.goal || ''}
Target leads: ${JSON.stringify(targetLeads)}

TASKS TO DRAFT
${draftList}

TODAY: ${new Date().toISOString()} (UTC)

RULES
- email: subject, body, and to only when a real recipient is known; otherwise to="".
- calendar: title, start/end ISO datetimes, description, attendee only when known. start and end MUST be in the future relative to TODAY (default: a weekday within the next 7 days, business hours).
- Never use a year earlier than TODAY's year.
- lead: never invent a person, email, phone, business, or lead_id. Create only with real contact name + email; move stage only with a real lead_id.

Return one payload object per task in the same order, tagged with index and channel. Never fabricate missing customer data.`;
      try {
        const draftResp = await base44.asServiceRole.integrations.Core.InvokeLLM({
          prompt: draftPrompt,
          response_json_schema: {
            type: 'object',
            properties: {
              payloads: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    index: { type: 'number' },
                    channel: { type: 'string' },
                    payload: {
                      type: 'object',
                      properties: {
                        to: { type: 'string' }, subject: { type: 'string' }, body: { type: 'string' },
                        title: { type: 'string' }, start: { type: 'string' }, end: { type: 'string' }, attendee: { type: 'string' },
                        description: { type: 'string' }, action: { type: 'string' }, contact_name: { type: 'string' },
                        email: { type: 'string' }, business_name: { type: 'string' }, industry: { type: 'string' },
                        status: { type: 'string' }, notes: { type: 'string' }, lead_id: { type: 'string' }
                      },
                      additionalProperties: true
                    }
                  },
                  required: ['index', 'channel', 'payload']
                }
              }
            },
            required: ['payloads']
          }
        });
        (draftResp?.payloads || []).forEach((p) => {
          if (p && typeof p.index === 'number' && p.payload && typeof p.payload === 'object') payloads[p.index] = p.payload;
        });
      } catch (_) {
        // Safe failure: executable tasks with no valid draft remain recommendations.
      }
    }

    const capability = CAT_CAP[opp?.category] || 'customer_service';
    const perTaskCost = planned.length > 0 ? Math.max(0, Number(mission.expected_cost || 0)) / planned.length : 0;
    const taskRiskScore = RISK_SCORE[mission.risk_level] || 50;

    const toCreate = planned.map((t, i) => {
      const hasDraft = !!t.channel && isValidDraft(t.channel, payloads[i]);
      return {
        business_profile_id: businessProfileId,
        owner_user_id: mission.owner_user_id || user.id,
        title: t.title,
        goal: mission.goal || '',
        description: t.description,
        owner_agent: t.owner_agent,
        agent: t.owner_agent,
        capability,
        status: hasDraft ? 'awaiting_approval' : 'planned',
        priority: 'medium',
        risk_level: mission.risk_level || 'medium',
        risk_score: taskRiskScore,
        estimated_cost: Math.round(perTaskCost * 100) / 100,
        approval_required: !!hasDraft,
        requires_approval: !!hasDraft,
        required_tools: t.required_tools,
        mission_id: mission.id,
        ...(opportunityId ? { opportunity_id: opportunityId } : {}),
        is_sample: false
      };
    });
    const created = await base44.asServiceRole.entities.AITask.bulkCreate(toCreate);

    const approvalsToCreate = [];
    created.forEach((task, i) => {
      const channel = planned[i].channel;
      const payload = payloads[i];
      if (channel && isValidDraft(channel, payload)) {
        approvalsToCreate.push({
          title: task.title,
          business_profile_id: businessProfileId,
          owner_user_id: mission.owner_user_id || user.id,
          mission_id: mission.id,
          mission: mission.id,
          task_id: task.id,
          opportunity: opportunityId,
          proposed_action: task.title,
          recommended_action: task.title,
          reason: String(task.description || '').slice(0, 500),
          description: String(task.description || '').slice(0, 1000),
          expected_benefit: mission.goal || '',
          expected_outcome: mission.goal || '',
          estimated_value: Number(mission.expected_value) || 0,
          estimated_cost: Number(mission.expected_cost) || 0,
          max_cost: Number(mission.expected_cost) || 0,
          evidence: JSON.stringify({ channel, payload }),
          risk_level: mission.risk_level || 'medium',
          confidence: mission.confidence != null ? mission.confidence : null,
          rollback_plan: '',
          status: 'pending',
          is_sample: false
        });
      }
    });
    if (approvalsToCreate.length > 0) await base44.asServiceRole.entities.Approval.bulkCreate(approvalsToCreate);

    await base44.asServiceRole.entities.Mission.update(mission.id, { status: 'running', progress_percent: 15, progress: 15 });

    await base44.asServiceRole.entities.AuditLog.create({
      business_profile_id: businessProfileId,
      mission_id: mission.id,
      opportunity_id: opportunityId,
      actor: user.email || user.id,
      action: 'mission_execution_started',
      tool: 'run_mission',
      input_summary: `mission ${mission.id}: ${toCreate.length} tasks, ${approvalsToCreate.length} awaiting approval`,
      result: 'running',
      external_id: mission.id
    }).catch(() => {});

    return Response.json({ ok: true, tasks: created, approvals_created: approvalsToCreate.length });
  } catch (error) {
    return Response.json({ error: error?.message || 'Mission execution planning failed.' }, { status: error?.status || 500 });
  } finally {
    if (base44 && lockedMissionId) {
      await base44.asServiceRole.entities.Mission.update(lockedMissionId, { execution_running: false }).catch(() => {});
    }
  }
}