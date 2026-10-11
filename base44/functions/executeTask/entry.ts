import { assertOwner, assertMissionApproval, assertSameWorkspace } from '../../shared/fieldSecurity.js';
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { base64UrlEncode, buildRawMime } from '../../shared/gmail.ts';
import { checkActionBoundaries } from '../../shared/actionBoundaries.js';

async function auditFail(base44, user, task, msg) {
  await base44.asServiceRole.entities.AuditLog.create({
    business_profile_id: task.business_profile_id || '',
    mission_id: task.mission_id || '',
    task_id: task.id,
    actor: user.email || user.id,
    action: 'task_execution_failed',
    tool: 'execute_task',
    input_summary: `task ${task.id}: ${msg}`,
    result: 'failed',
    external_id: task.id
  }).catch(() => {});
}

async function updateMissionProgress(base44, user, missionId) {
  if (!missionId) return;
  const mission = await base44.entities.Mission.get(missionId).catch(() => null);
  if (!mission || !['running', 'monitoring', 'approved'].includes(mission.status)) return;
  await assertMissionApproval(base44, user, mission);
  const tasks = await base44.entities.AITask.filter({ mission_id: missionId, business_profile_id: mission.business_profile_id }, '-created_date', 100).catch(() => []);
  const total = (tasks || []).length;
  const done = (tasks || []).filter((t) => t.status === 'completed').length;
  if (total === 0) return;
  const pct = Math.round((done / total) * 100);
  const update = { progress_percent: pct, progress: pct };
  if (done === total) update.status = 'monitoring';
  await base44.asServiceRole.entities.Mission.update(missionId, update).catch(() => {});
}

async function getConnector(base44, name) {
  try {
    return await base44.asServiceRole.connectors.getConnection(name);
  } catch (_) {
    return null;
  }
}

// Clone-only certification quarantine. Request fields cannot enable external writes.
const QUARANTINE_EXTERNAL_WRITES = true;

export default async function(req) {
  let base44 = null;
  let lockedTaskId = null;
  try {
    base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    // Sales Closers must never trigger service-role task execution (sends
    // email/calendar actions on the admin's behalf via shared connectors).
    if (user.role === 'sales_closer') return Response.json({ error: 'Sales Closers cannot execute tasks.' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const { approval_id } = body;
    if (!approval_id) return Response.json({ error: 'approval_id is required.' }, { status: 400 });

    const approval = await base44.entities.Approval.get(approval_id).catch(() => null);
    if (!approval) return Response.json({ error: 'Approval not found.' }, { status: 404 });
    assertOwner(user, approval, 'Approval');
    if (!approval.task_id) return Response.json({ error: 'This approval is not tied to an executable task.' }, { status: 400 });

    const task = await base44.entities.AITask.get(approval.task_id).catch(() => null);
    if (!task) return Response.json({ error: 'Task not found.' }, { status: 404 });
    assertOwner(user, task, 'AITask');
    assertSameWorkspace(approval, task);
    if ((task.mission_id || '') !== (approval.mission_id || '')) return Response.json({ error: 'Approval and task mission do not match.' }, { status: 403 });
    if (task.mission_id) {
      const mission = await base44.entities.Mission.get(task.mission_id).catch(() => null);
      assertOwner(user, mission, 'Mission');
      assertSameWorkspace(task, mission);
      await assertMissionApproval(base44, user, mission);
      if (['cancelled', 'rolled_back', 'failed'].includes(mission.status)) return Response.json({ error: 'Mission is not executable.' }, { status: 409 });
    }
    if (task.status === 'completed') return Response.json({ ok: true, already_done: true, proof_entry_id: task.proof_entry_id || null });

    const blockExecution = async (message, status = 409) => {
      await auditFail(base44, user, task, message);
      return Response.json({ error: message }, { status });
    };

    if (approval.status !== 'approved') {
      return await blockExecution(`Approval must be explicitly approved before execution. Current status: ${approval.status || 'unknown'}.`, 409);
    }
    if (approval.business_profile_id && task.business_profile_id && approval.business_profile_id !== task.business_profile_id) {
      return await blockExecution('Approval and task belong to different business workspaces.', 403);
    }
    if (task.status !== 'approved') {
      return await blockExecution(`Task must be in approved status before execution. Current status: ${task.status || 'unknown'}.`, 409);
    }

    let channel = null;
    let payload = {};
    try {
      const parsed = JSON.parse(approval.evidence || '{}');
      channel = parsed.channel || null;
      payload = parsed.payload || {};
    } catch (_) {}
    if (!channel) {
      const tools = (task.required_tools || []).map((t) => String(t).toLowerCase());
      if (tools.includes('email')) channel = 'email';
      else if (tools.includes('calendar')) channel = 'calendar';
      else if (tools.includes('crm') || tools.includes('lead')) channel = 'lead';
    }
    if (!channel) return await blockExecution('No executable channel for this task.', 422);

    if (QUARANTINE_EXTERNAL_WRITES && channel !== "lead") {
      return Response.json({ error: "External actions are disabled in the certification sandbox.", code: "SANDBOX_EXTERNAL_ACTION_BLOCKED" }, { status: 423 });
    }

    const executionKey = String(body.idempotency_key || `approval:${approval.id}:task:${task.id}`);
    if (task.execution_running && task.execution_started_at) {
      const ageMs = Date.now() - new Date(task.execution_started_at).getTime();
      if (ageMs < 5 * 60 * 1000) return Response.json({ error: 'This task is already executing.' }, { status: 429 });
    }
    if (task.execution_idempotency_key === executionKey && task.proof_entry_id) {
      return Response.json({ ok: true, already_done: true, proof_entry_id: task.proof_entry_id });
    }
    await base44.asServiceRole.entities.AITask.update(task.id, {
      execution_running: true,
      execution_started_at: new Date().toISOString(),
      execution_idempotency_key: executionKey
    });
    lockedTaskId = task.id;

    // Enforce TrustProfile per-task limits (allowed_spend, max_risk_score,
    // allowed_actions, prohibited_actions).
    // A spend/risk limit of 0 means "not set" — no enforcement.
    // Action boundaries are ALWAYS enforced when a TrustProfile exists —
    // approval, autonomy, and trust do NOT override a prohibited action.
    let trustProfile = null;
    if (task.capability && task.business_profile_id) {
      const trustProfiles = await base44.entities.TrustProfile.filter({
        capability: task.capability,
        business_profile_id: task.business_profile_id
      }, '-created_date', 1).catch(() => []);
      trustProfile = trustProfiles?.[0] || null;
      if (trustProfile) {
        const spendLimit = Number(trustProfile.allowed_spend) || 0;
        const riskLimit = Number(trustProfile.max_risk_score) || 0;
        const taskCost = Number(task.estimated_cost) || 0;
        const taskRisk = Number(task.risk_score) || 0;
        if (spendLimit > 0 && taskCost > spendLimit) {
          await auditFail(base44, user, task, `trust limit: cost ${taskCost} > allowed ${spendLimit}`);
          return Response.json({ error: `This task's estimated cost (${taskCost}) exceeds the ${task.capability.replace(/_/g, ' ')} trust limit (${spendLimit}). Reduce the cost or adjust the trust limit.` }, { status: 403 });
        }
        if (riskLimit > 0 && taskRisk > riskLimit) {
          await auditFail(base44, user, task, `trust limit: risk ${taskRisk} > max ${riskLimit}`);
          return Response.json({ error: `This task's risk score (${taskRisk}) exceeds the ${task.capability.replace(/_/g, ' ')} risk limit (${riskLimit}). Reduce the risk or adjust the trust limit.` }, { status: 403 });
        }
      }
    }

    // ── Action boundary enforcement (defense-in-depth) ──────────────────
    // prohibited_actions and allowed_actions are enforced AGAIN on live
    // execution, using the SAME shared interpreter as Shadow Mode. Approval
    // does NOT override a prohibited action. Autonomy does NOT override.
    // Trust does NOT override.
    const actionForBoundary = task.title || task.goal || task.description || channel;
    const boundarySources = [];

    // TrustProfile boundaries (allowed_actions, prohibited_actions)
    if (trustProfile) {
      boundarySources.push({
        label: 'trust_profile',
        allowed_actions: trustProfile.allowed_actions || [],
        prohibited_actions: trustProfile.prohibited_actions || [],
      });
    }

    // BusinessProfile boundaries (excluded_actions, prohibited_actions)
    if (task.business_profile_id) {
      const profile = await base44.entities.BusinessProfile.get(task.business_profile_id).catch(() => null);
      if (profile) {
        const profileProhibited = [
          ...(profile.excluded_actions || []),
          ...(profile.prohibited_actions || []),
        ];
        if (profileProhibited.length > 0) {
          boundarySources.push({
            label: 'business_profile',
            allowed_actions: [],
            prohibited_actions: profileProhibited,
          });
        }
      }
    }

    for (const src of boundarySources) {
      const result = checkActionBoundaries({
        proposed_action: actionForBoundary,
        channel,
        allowed_actions: src.allowed_actions,
        prohibited_actions: src.prohibited_actions,
      });
      if (result.blocked) {
        // Detailed audit log for action-boundary blocks
        await base44.asServiceRole.entities.AuditLog.create({
          business_profile_id: task.business_profile_id || '',
          mission_id: task.mission_id || '',
          task_id: task.id,
          actor: user.email || user.id,
          action: 'task_execution_blocked_action_boundary',
          tool: 'execute_task',
          input_summary: `task ${task.id}: channel=${channel} capability=${task.capability || ''} action="${String(actionForBoundary).slice(0, 200)}"`,
          decision: 'blocked',
          evidence: `source=${src.label} rule=${result.matched_rule}${result.matched_value ? ` matched="${result.matched_value}"` : ''} reason=${result.reason}`,
          result: 'execution_blocked',
          external_id: task.id,
        }).catch(() => {});
        return Response.json({
          error: `Execution blocked by ${src.label} action boundary: ${result.reason}`,
          blocked_by: src.label,
          matched_rule: result.matched_rule,
          matched_value: result.matched_value,
        }, { status: 403 });
      }
    }

    let executionResult = {};
    let proofEvidence = '';

    if (channel === 'email') {
      const { to, subject, body: emailBody } = payload;
      if (!to || !subject || !emailBody) return await blockExecution('Email payload is incomplete (need to, subject, body).', 422);
      const connection = await getConnector(base44, 'gmail');
      if (!connection?.accessToken) return await blockExecution('Gmail is not connected to BOT: Business Operating System yet.', 503);
      const raw = base64UrlEncode(buildRawMime({ from: 'me', to, subject, body: emailBody }));
      const resp = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${connection.accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ raw })
      });
      if (!resp.ok) {
        const errText = await resp.text().catch(() => '');
        await auditFail(base44, user, task, `gmail send ${resp.status}`);
        return Response.json({ error: `Gmail send failed (${resp.status}).`, detail: errText.slice(0, 300) }, { status: 502 });
      }
      const data = await resp.json().catch(() => ({}));
      executionResult = { message_id: data.id };
      proofEvidence = `Email to ${to} — "${subject}"`;
    } else if (channel === 'calendar') {
      const { title, start, end, attendee, description } = payload;
      if (!title || !start || !end) return await blockExecution('Calendar payload is incomplete (need title, start, end).', 422);
      const startMs = Date.parse(start);
      if (!Number.isFinite(startMs) || startMs < Date.now()) return await blockExecution('Calendar event start is in the past or invalid. Re-run the mission to redraft it.', 422);
      const connection = await getConnector(base44, 'googlecalendar');
      if (!connection?.accessToken) return await blockExecution('Google Calendar is not connected to BOT: Business Operating System yet.', 503);
      const eventBody = {
        summary: String(title).slice(0, 200),
        description: String(description || '').slice(0, 1000),
        start: { dateTime: start },
        end: { dateTime: end },
        ...(attendee ? { attendees: [{ email: String(attendee) }] } : {})
      };
      const resp = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${connection.accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(eventBody)
      });
      if (!resp.ok) {
        const errText = await resp.text().catch(() => '');
        await auditFail(base44, user, task, `calendar create ${resp.status}`);
        return Response.json({ error: `Calendar event creation failed (${resp.status}).`, detail: errText.slice(0, 300) }, { status: 502 });
      }
      const data = await resp.json().catch(() => ({}));
      executionResult = { event_id: data.id, html_link: data.htmlLink };
      proofEvidence = `Event "${title}" ${start} → ${end}${attendee ? ` with ${attendee}` : ''}`;
    } else if (channel === 'lead') {
      const { action } = payload;
      if (action === 'create_lead') {
        if (!payload.contact_name || !/^\S+@\S+\.\S+$/.test(String(payload.email || ''))) return await blockExecution('A real contact name and valid email are required before BOT can create a lead.', 422);
        const lead = await base44.asServiceRole.entities.Lead.create({
          business_profile_id: task.business_profile_id || '',
          owner_user_id: user.id,
          contact_name: String(payload.contact_name || '').slice(0, 100),
          email: String(payload.email || '').slice(0, 200),
          phone: String(payload.phone || '').slice(0, 50),
          business_name: String(payload.business_name || '').slice(0, 200),
          industry: String(payload.industry || '').slice(0, 100),
          location: String(payload.location || '').slice(0, 200),
          status: payload.status || 'new_lead',
          notes: String(payload.notes || '').slice(0, 1000),
          lead_source: 'bot_mission'
        });
        executionResult = { lead_id: lead.id };
        proofEvidence = `Created lead: ${payload.contact_name || payload.email || lead.id}`;
      } else if (action === 'move_stage') {
        const leadId = payload.lead_id;
        if (!leadId) return await blockExecution('move_stage requires lead_id.', 422);
        const lead = await base44.asServiceRole.entities.Lead.get(leadId).catch(() => null);
        if (!lead) return await blockExecution('Lead not found.', 404);
        const isAdmin = user.role === 'admin';
        if (!isAdmin && lead.owner_user_id !== user.id) return await blockExecution('You do not have access to this lead.', 403);
        if (task.business_profile_id && lead.business_profile_id && lead.business_profile_id !== task.business_profile_id) {
          return await blockExecution('Lead belongs to a different business workspace.', 403);
        }
        const updated = await base44.asServiceRole.entities.Lead.update(leadId, { status: payload.status || 'contacted' });
        executionResult = { lead_id: leadId, status: updated.status };
        proofEvidence = `Moved lead ${leadId} to ${updated.status}`;
      } else {
        return await blockExecution(`Unknown lead action: ${action}`, 422);
      }
    }

    const existingProof = await base44.entities.ProofEntry.filter({
      business_profile_id: task.business_profile_id || '',
      outcome_idempotency_key: `task_execution:${task.id}`
    }, '-created_date', 1).catch(() => []);
    const proof = existingProof?.[0] || await base44.asServiceRole.entities.ProofEntry.create({
      business_profile_id: task.business_profile_id || '',
      owner_user_id: task.owner_user_id || user.id,
      outcome_idempotency_key: `task_execution:${task.id}`,
      mission_id: task.mission_id || '',
      task_id: task.id,
      opportunity_id: task.opportunity_id || '',
      agent: task.owner_agent || task.agent || 'bot',
      action: task.title,
      evidence: proofEvidence,
      business_reason: task.goal || task.description || '',
      actual_outcome: `Executed ${channel} action.`,
      source: 'real',
      owner_approval: true,
      leads_created: channel === 'lead' && payload.action === 'create_lead' ? 1 : 0,
      bookings_created: channel === 'calendar' ? 1 : 0,
      trust_impact: 0
    });

    await base44.asServiceRole.entities.AITask.update(task.id, { status: 'completed', completed_at: new Date().toISOString(), proof_entry_id: proof.id, execution_running: false });
    await updateMissionProgress(base44, user, task.mission_id);
    await base44.asServiceRole.entities.AuditLog.create({
      business_profile_id: task.business_profile_id || '',
      mission_id: task.mission_id || '',
      actor: user.email || user.id,
      action: 'task_executed',
      tool: 'execute_task',
      input_summary: `task ${task.id}: ${channel}`,
      decision: 'approved',
      result: 'completed',
      external_id: proof.id,
      external_provider: channel === 'lead' ? 'internal' : channel
    });

    return Response.json({ ok: true, channel, execution: executionResult, proof });
  } catch (error) {
    return Response.json({ error: error?.message || 'Task execution failed.' }, { status: error?.status || 500 });
  } finally {
    if (base44 && lockedTaskId) {
      await base44.asServiceRole.entities.AITask.update(lockedTaskId, { execution_running: false }).catch(() => {});
    }
  }
}