// =============================================================================
// SHADOW EXECUTION — the core of BOT Shadow Mode Phase 1.
//
// This function lets BOT determine what it WOULD do without performing the
// real external action. It generates proposed payloads, evaluates all
// guardrails, and records ShadowAction entries — but NEVER:
//   - sends an email
//   - creates a calendar event
//   - charges money
//   - publishes content
//   - creates a booking
//   - updates an external system
//   - creates a ProofEntry (no revenue proof from shadow)
//   - modifies Trust Score
//   - modifies autonomy_level
//
// SAFETY: This function contains ZERO external API calls (no fetch to Gmail,
// Google Calendar, or any external service). It only reads entity records and
// calls InvokeLLM to generate proposed content. The proposed content is stored
// in a ShadowAction record but is never sent/executed.
// =============================================================================

import { assertOwner } from '../../shared/fieldSecurity.js';
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { evaluateShadowGuardrails } from '../../shared/shadowGuardrails.js';
import { CAT_CAP, RISK_SCORE, channelFor, isValidDraft, targetFor } from '../../shared/missionPlan.js';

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
    if (user.role === 'sales_closer') return Response.json({ error: 'Sales Closers cannot run shadow execution.' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const { mission_id } = body;
    if (!mission_id) return Response.json({ error: 'mission_id is required.' }, { status: 400 });

    const mission = await base44.entities.Mission.get(mission_id).catch(() => null);
    if (!mission) return Response.json({ error: 'Mission not found.' }, { status: 404 });
    assertOwner(user, mission, 'Mission');
    if (!mission.business_profile_id) return Response.json({ error: 'Mission is not linked to a Business Twin.' }, { status: 409 });

    // Idempotency: if ShadowActions already exist for this mission, return them
    const existing = await base44.entities.ShadowAction.filter(
      { mission_id, business_profile_id: mission.business_profile_id },
      '-created_date',
      50
    ).catch(() => []);
    if (existing && existing.length > 0) {
      return Response.json({ ok: true, shadow_actions: existing, reused: true });
    }

    const businessProfileId = mission.business_profile_id;
    const opportunityId = mission.originating_opportunity_id || mission.originating_opportunity || '';
    const opp = opportunityId ? await base44.entities.Opportunity.get(opportunityId).catch(() => null) : null;
    const capability = CAT_CAP[opp?.category] || 'customer_service';
    const taskRiskScore = RISK_SCORE[mission.risk_level] || 50;
    const perTaskCost = 0; // Shadow actions don't have a real cost; we estimate from mission

    // ── Try to shadow existing planned tasks first ──
    const existingTasks = await base44.entities.AITask.filter(
      { mission_id, business_profile_id: businessProfileId },
      '-created_date',
      50
    ).catch(() => []);

    const shadowActions = [];

    if (existingTasks && existingTasks.length > 0) {
      // Shadow existing planned tasks
      for (const task of existingTasks) {
        let channel = null;
        let payload = {};
        // Try to get channel + payload from linked approval evidence
        if (task.id) {
          const approvals = await base44.entities.Approval.filter(
            { task_id: task.id, business_profile_id: businessProfileId },
            '-created_date',
            1
          ).catch(() => []);
          const approval = approvals?.[0];
          if (approval?.evidence) {
            try {
              const parsed = JSON.parse(approval.evidence);
              channel = parsed.channel || null;
              payload = parsed.payload || {};
            } catch (_) {}
          }
        }
        if (!channel) channel = channelFor(task.required_tools);
        if (!channel) continue; // Skip non-executable tasks

        const guardrailResult = await evaluateShadowGuardrails(base44, {
          user,
          business_profile_id: businessProfileId,
          capability: task.capability || capability,
          channel,
          proposed_action: task.title,
          estimated_cost: Number(task.estimated_cost) || 0,
          risk_score: Number(task.risk_score) || taskRiskScore,
          task,
          mission,
        });

        const shadow = await base44.asServiceRole.entities.ShadowAction.create({
          business_profile_id: businessProfileId,
          owner_user_id: user.id,
          mission_id: mission.id,
          task_id: task.id,
          agent: task.owner_agent || task.agent || 'bot',
          capability: task.capability || capability,
          execution_mode: 'shadow',
          channel,
          proposed_action: String(task.title).slice(0, 500),
          target: targetFor(channel, payload),
          proposed_payload: payload,
          expected_outcome: String(task.goal || task.description || '').slice(0, 1000),
          expected_business_value: Number(mission.expected_value) || 0,
          expected_cost: Number(task.estimated_cost) || 0,
          calculated_risk: Number(task.risk_score) || taskRiskScore,
          guardrails_evaluated: guardrailResult.guardrails,
          would_allow: guardrailResult.would_allow,
          block_reasons: guardrailResult.block_reasons,
          approvals_required: guardrailResult.approvals_required,
          evaluation: { decision: 'pending' },
          is_sample: false,
        });
        shadowActions.push(shadow);
      }
    } else {
      // ── No existing tasks — generate a shadow plan via LLM ──
      const profile = await base44.entities.BusinessProfile.get(businessProfileId).catch(() => null);
      const relatedLeadIds = Array.isArray(opp?.related_customers_leads) ? opp.related_customers_leads.map(String).slice(0, 12) : [];
      const targetLeads = (await Promise.all(relatedLeadIds.map((id) => base44.entities.Lead.get(id).catch(() => null))))
        .filter((lead) => lead && (!lead.business_profile_id || lead.business_profile_id === businessProfileId))
        .map((lead) => ({ id: lead.id, business_name: lead.business_name, contact_name: lead.contact_name, email: lead.email, phone: lead.phone, status: lead.status }));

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

Return 3 to 6 short, actionable tasks. Each task: title (max 80 chars), description (one sentence), owner_agent (one of: executive, research, sales, marketing, seo, customer_success), required_tools (array such as "email","calendar","analytics","crm","lead","payment","publish","booking"). Use "email" for follow-up/outreach emails, "calendar" for booking/reminders, "crm"/"lead" for lead or pipeline actions, "payment" for spend/charge actions, "publish" for content/social posts, "booking" for scheduling.`;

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
      } catch (_) {
        return Response.json({ error: 'Could not generate shadow plan — please retry.' }, { status: 502 });
      }

      const planned = rawTasks.filter((t) => t && t.title).map((t) => ({
        title: String(t.title).slice(0, 200),
        description: String(t.description || '').slice(0, 800),
        owner_agent: String(t.owner_agent || '').slice(0, 50),
        required_tools: Array.isArray(t.required_tools) ? t.required_tools.map(String).slice(0, 10) : [],
        channel: channelFor(t.required_tools)
      }));

      // Generate payloads for executable tasks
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

RULES
- email: subject, body, and to only when a real recipient is known; otherwise to="".
- calendar: title, start/end ISO datetimes, description, attendee only when known.
- lead: never invent a person, email, phone, business, or lead_id. Create only with real contact name + email; move stage only with a real lead_id.
- payment: amount, recipient, description, reason. This is a PROPOSED transaction only.
- publish: content, destination/platform, caption. This is PROPOSED content only.
- booking: title, start/end, attendee, description. This is a PROPOSED booking only.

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
                          status: { type: 'string' }, notes: { type: 'string' }, lead_id: { type: 'string' },
                          amount: { type: 'number' }, recipient: { type: 'string' }, content: { type: 'string' },
                          destination: { type: 'string' }, platform: { type: 'string' }, caption: { type: 'string' }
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
          // Safe failure: tasks without valid drafts still get shadow records with empty payloads
        }
      }

      const perTaskCost = planned.length > 0 ? Math.max(0, Number(mission.expected_cost || 0)) / planned.length : 0;

      for (let i = 0; i < planned.length; i++) {
        const t = planned[i];
        if (!t.channel) continue; // Skip non-executable tasks

        const payload = payloads[i] || {};
        const guardrailResult = await evaluateShadowGuardrails(base44, {
          user,
          business_profile_id: businessProfileId,
          capability,
          channel: t.channel,
          proposed_action: t.title,
          estimated_cost: perTaskCost,
          risk_score: taskRiskScore,
          task: { approval_required: true, requires_approval: true },
          mission,
        });

        const shadow = await base44.asServiceRole.entities.ShadowAction.create({
          business_profile_id: businessProfileId,
          owner_user_id: user.id,
          mission_id: mission.id,
          task_id: '',
          agent: t.owner_agent || 'bot',
          capability,
          execution_mode: 'shadow',
          channel: t.channel,
          proposed_action: String(t.title).slice(0, 500),
          target: targetFor(t.channel, payload),
          proposed_payload: payload,
          expected_outcome: String(t.description || mission.goal || '').slice(0, 1000),
          expected_business_value: Number(mission.expected_value) || 0,
          expected_cost: perTaskCost,
          calculated_risk: taskRiskScore,
          guardrails_evaluated: guardrailResult.guardrails,
          would_allow: guardrailResult.would_allow,
          block_reasons: guardrailResult.block_reasons,
          approvals_required: guardrailResult.approvals_required,
          evaluation: { decision: 'pending' },
          is_sample: false,
        });
        shadowActions.push(shadow);
      }
    }

    // Audit — record that shadow execution was run (no external side effect)
    await base44.asServiceRole.entities.AuditLog.create({
      business_profile_id: businessProfileId,
      mission_id: mission.id,
      actor: user.email || user.id,
      action: 'shadow_execution_run',
      tool: 'run_shadow_execution',
      input_summary: `mission ${mission.id}: ${shadowActions.length} shadow actions generated`,
      decision: 'shadow',
      result: `${shadowActions.length} shadow actions`,
      external_id: mission.id,
    }).catch(() => {});

    return Response.json({ ok: true, shadow_actions: shadowActions });
  } catch (error) {
    return Response.json({ error: error?.message || 'Shadow execution failed.' }, { status: error?.status || 500 });
  }
}