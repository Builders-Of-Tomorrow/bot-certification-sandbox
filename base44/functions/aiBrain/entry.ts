import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

function recent(value, since) {
  if (!value) return false;
  const d = new Date(value);
  return !Number.isNaN(d.getTime()) && d >= since;
}

function safeMoney(value) {
  return Math.max(0, Number(value) || 0);
}

// Clone-only certification quarantine. Request fields cannot enable external services.
const QUARANTINE_EXTERNAL_SERVICES = true;

export default async function(req: Request): Promise<Response> {
  if (QUARANTINE_EXTERNAL_SERVICES) {
    return Response.json({ error: "External services are disabled in the certification sandbox.", code: "SANDBOX_EXTERNAL_SERVICE_BLOCKED" }, { status: 423 });
  }
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role === 'sales_closer') return Response.json({ error: 'Sales Closers cannot access the AI executive brain.' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const mode = String(body.mode || 'briefing');

    if (!['briefing', 'report', 'launch_advice'].includes(mode)) {
      return Response.json({ error: 'Unsupported brain mode' }, { status: 400 });
    }
    const profileId = String(body.business_profile_id || '').trim();
    if (!profileId) return Response.json({ error: 'Select a business workspace first.' }, { status: 400 });
    const profile = await base44.entities.BusinessProfile.get(profileId).catch(() => null);
    if (!profile || profile.id !== profileId) {
      return Response.json({ error: 'Selected client workspace not found or not authorized' }, { status: 404 });
    }

    if (mode === 'launch_advice') {
      // Launch advice must use the selected workspace exactly; never fall back
      // to a different client if the requested profile is inaccessible.
      if (!body.business_profile_id || profile.id !== String(body.business_profile_id)) {
        return Response.json({ error: 'Selected client workspace not found or not authorized' }, { status: 404 });
      }
      const launch = body.launch_id ? await base44.entities.ClientLaunch.get(String(body.launch_id)).catch(() => null) : null;
      if (!launch || launch.business_profile_id !== profile.id) return Response.json({ error: 'Selected launch not found in this workspace.' }, { status: 404 });
      const [launchTasks, connections, checklists, results] = await Promise.all([
        base44.entities.LaunchTask.filter({ launch_id: launch.id }, 'order', 100),
        base44.entities.LaunchConnection.filter({ launch_id: launch.id }, '-created_date', 100),
        base44.entities.LaunchTestChecklist.filter({ launch_id: launch.id }, '-created_date', 10),
        base44.entities.LaunchTestResult.filter({ launch_id: launch.id }, '-sequence', 200)
      ]);
      const checklist = checklists?.[0] || null;
      const priorities: Array<{ kind: string; action: string; evidence: string }> = [];
      if (!launch.first_outcome) priorities.push({ kind: 'scope', action: 'Confirm the first promised outcome with the client.', evidence: 'The launch has no first outcome.' });
      if (launch.blocker) priorities.push({ kind: 'blocker', action: launch.blocker_next_action || 'Assign a next action to clear the launch blocker.', evidence: launch.blocker });
      const waiting = launchTasks.filter(t => t.status === 'waiting_on_client');
      if (waiting.length) priorities.push({ kind: 'tasks', action: 'Request the missing client information or access.', evidence: `${waiting.length} task(s) waiting on the client.` });
      const blocked = launchTasks.filter(t => t.status === 'blocked');
      if (blocked.length) priorities.push({ kind: 'tasks', action: 'Resolve the blocked launch task before moving forward.', evidence: `${blocked.length} blocked task(s).` });
      const requiredConnections = connections.filter(c => c.required_for_outcome && c.status !== 'verified');
      if (requiredConnections.length) priorities.push({ kind: 'connections', action: 'Verify required account access with a recorded check.', evidence: requiredConnections.map(c => c.service_name).slice(0, 3).join(', ') });
      if (!checklist) priorities.push({ kind: 'tests', action: 'Create the end-to-end test checklist for the first outcome.', evidence: 'No test checklist exists.' });
      else {
        const missing = (checklist.steps || []).filter(step => {
          if (!step.required) return false;
          const latest = results.find(r => r.step_id === step.id);
          return !latest || latest.result !== 'passed' || !latest.reviewed_at || !(latest.evidence_file_uri || latest.evidence_link);
        });
        if (missing.length) priorities.push({ kind: 'tests', action: 'Run or review the required end-to-end test steps.', evidence: `${missing.length} required step(s) lack a reviewed pass with evidence.` });
      }
      if (!priorities.length) priorities.push({ kind: 'review', action: 'Review launch readiness and seek the owner approval required for go-live.', evidence: 'No blocker found in the recorded launch data.' });
      const snapshot = {
        client: profile.business_name || '', first_outcome: launch.first_outcome || '',
        stage: launch.stage || '', blocker: launch.blocker || '',
        task_counts: { total: launchTasks.length, waiting: waiting.length, blocked: blocked.length,
          ready_to_test: launchTasks.filter(t => t.status === 'ready_to_test').length },
        required_connections_unverified: requiredConnections.map(c => c.service_name).slice(0, 10),
        required_test_steps_unverified: checklist ? (checklist.steps || []).filter(step => {
          if (!step.required) return false;
          const latest = results.find(r => r.step_id === step.id);
          return !latest || latest.result !== 'passed' || !latest.reviewed_at || !(latest.evidence_link || latest.evidence_file_uri);
        }).map(step => step.label).slice(0, 10) : []
      };
      let ai_summary = null;
      if (body.use_ai === true) {
        try {
          const draft = await base44.asServiceRole.integrations.Core.InvokeLLM({
            prompt: `Give one brief, practical launch briefing using ONLY these recorded facts. Do not invent clients, account access, outcomes, tests, approval, or go-live readiness. Say when facts are missing. Recommend actions only; do not claim to have performed them.\n\n${JSON.stringify(snapshot)}`,
            response_json_schema: {
              type: 'object', properties: { summary: { type: 'string' } }, required: ['summary']
            },
            model: 'gemini_3_flash'
          });
          ai_summary = String(draft?.summary || '').slice(0, 700) || null;
        } catch (_e) { /* deterministic advice remains available */ }
      }
      return Response.json({
        ok: true, mode: 'launch_advice', generated_at: new Date().toISOString(),
        source: ai_summary ? 'ai_with_recorded_data' : 'recorded_data',
        ai_summary, priorities: priorities.slice(0, 3), snapshot,
        advisory_only: true, go_live_approved: false
      });
    }

    const scope = { business_profile_id: profile.id, is_sample: false };
    const [leads, tasks, aiTasks, approvals, opportunities, missions, proof, trust, memory, conversations] = await Promise.all([
      base44.entities.Lead.filter(scope, '-updated_date', 300),
      base44.entities.Task.filter(scope, '-updated_date', 300),
      base44.entities.AITask.filter(scope, '-updated_date', 300),
      base44.entities.Approval.filter(scope, '-updated_date', 200),
      base44.entities.Opportunity.filter(scope, '-opportunity_score', 100),
      base44.entities.Mission.filter(scope, '-updated_date', 100),
      base44.entities.ProofEntry.filter({ business_profile_id: profile.id }, '-created_date', 300),
      base44.entities.TrustProfile.filter(scope, '-trust_score', 50),
      base44.entities.BusinessMemory.filter(scope, '-updated_date', 100),
      base44.entities.Conversation.filter({ business_profile_id: profile.id }, '-occurred_at', 100)
    ]);

    const now = new Date();
    const start7 = new Date(now.getTime() - 7 * 86400000);
    const today = now.toISOString().slice(0, 10);
    const activeStages = ['new_lead', 'qualified', 'ready_to_call', 'contacted', 'follow_up', 'discovery', 'proposal', 'negotiation'];
    const activeLeads = leads.filter((l) => activeStages.includes(l.status));
    const followupsDue = activeLeads.filter((l) => l.next_follow_up && l.next_follow_up <= today);
    const demos = activeLeads.filter((l) => l.demo_status === 'booked');
    const onboardingBlocked = leads.filter((l) => ['in_progress', 'waiting_on_customer'].includes(l.onboarding_status));
    const wonThisWeek = leads.filter((l) => l.status === 'won' && recent(l.won_date || l.updated_date, start7));
    const lostThisWeek = leads.filter((l) => l.status === 'lost' && recent(l.lost_date || l.updated_date, start7));
    const openTasks = tasks.filter((t) => t.status !== 'done');
    const overdueTasks = openTasks.filter((t) => t.due_date && t.due_date < today);
    const pendingApprovals = approvals.filter((a) => a.status === 'pending');
    const activeMissions = missions.filter((m) => m.name !== 'Complete onboarding' && ['approved', 'planning', 'running', 'monitoring', 'awaiting_approval'].includes(m.status));
    const missionsCompletedThisWeek = missions.filter((m) => m.name !== 'Complete onboarding' && ['completed', 'partially_successful'].includes(m.status) && recent(m.updated_date, start7));
    const missionsFailedThisWeek = missions.filter((m) => m.name !== 'Complete onboarding' && ['failed', 'rolled_back', 'cancelled'].includes(m.status) && recent(m.updated_date, start7));
    const realProofWeek = proof.filter((p) => p.source === 'real' && !p.rollback_id && !p.disputed && recent(p.created_date, start7));
    const revenueAttributed = realProofWeek.reduce((s, p) => s + safeMoney(p.revenue_attributed), 0);
    const revenueInfluenced = realProofWeek.reduce((s, p) => s + safeMoney(p.revenue_influenced), 0);
    const cost = realProofWeek.reduce((s, p) => s + safeMoney(p.cost), 0);
    const leadsCreated = realProofWeek.reduce((s, p) => s + safeMoney(p.leads_created), 0);
    const customersCreated = realProofWeek.reduce((s, p) => s + safeMoney(p.customers_created), 0);
    const hoursSaved = realProofWeek.reduce((s, p) => s + safeMoney(p.hours_saved), 0);
    const trustChanged = trust.filter((t) => recent(t.last_reviewed, start7));
    // Defense-in-depth: exclude test opportunities via source field (secondary signal)
    const productionOpps = opportunities.filter((o) => o.source !== 'test');
    const topOpp = productionOpps.find((o) => ['new', 'reviewed'].includes(o.status)) || productionOpps[0] || null;

    const snapshot = {
      business: { name: profile.business_name, goals: profile.goals, automation_level: profile.automation_level },
      pipeline: {
        active_prospects: activeLeads.length,
        followups_due: followupsDue.length,
        demos_booked: demos.length,
        onboarding_blocked: onboardingBlocked.length,
        won_this_week: wonThisWeek.length,
        lost_this_week: lostThisWeek.length,
        stage_counts: leads.reduce((acc, lead) => { const key = lead.status || 'unknown'; acc[key] = (acc[key] || 0) + 1; return acc; }, {})
      },
      operations: { open_tasks: openTasks.length, overdue_tasks: overdueTasks.length, pending_approvals: pendingApprovals.length, active_missions: activeMissions.length },
      proof_this_week: { revenue_attributed: revenueAttributed, revenue_influenced: revenueInfluenced, cost, leads_created: leadsCreated, customers_created: customersCreated, hours_saved: hoursSaved, proof_entries: realProofWeek.length },
      missions_this_week: {
        completed: missionsCompletedThisWeek.map((m) => ({ name: m.name, status: m.status, outcome: m.outcome || '', expected_value: m.expected_value || 0, actual_cost: m.actual_cost || 0 })),
        failed_or_rolled_back: missionsFailedThisWeek.map((m) => ({ name: m.name, status: m.status, outcome: m.outcome || '' }))
      },
      trust_changes: trustChanged.map((t) => ({ capability: t.capability, score: t.trust_score, autonomy: t.autonomy_level, explanation: t.last_change_explanation || '' })),
      highest_ranked_opportunity: topOpp ? { title: topOpp.title, score: topOpp.opportunity_score, recommended_action: topOpp.recommended_action, priority_reason: topOpp.priority_reason, evidence: topOpp.evidence } : null,
      due_followups: followupsDue.slice(0, 10).map((l) => ({ business: l.business_name, contact: l.contact_name, due: l.next_follow_up, estimated_value: l.estimated_value || 0 })),
      overdue_tasks: overdueTasks.slice(0, 10).map((t) => ({ title: t.title, priority: t.priority, due: t.due_date })),
      recent_memory: memory.filter((m) => m.actively_used !== false).slice(0, 8).map((m) => ({ insight: m.insight, evidence: m.evidence, confidence: m.confidence, verification_tier: m.verification_tier || 'unverified' })),
      recent_email_context: conversations
        .filter((c) => c.channel === 'email')
        .slice(0, 10)
        .map((c) => ({
          lead_id: c.lead_id,
          direction: c.direction,
          occurred_at: c.occurred_at,
          summary: c.summary,
          ai_insights: c.ai_insights,
          next_step: c.next_step
        }))
    };

    if (mode === 'report') {
      const fallbackPriorities = [];
      if (pendingApprovals.length) fallbackPriorities.push(`Review ${pendingApprovals.length} pending approval${pendingApprovals.length === 1 ? '' : 's'}.`);
      if (followupsDue.length) fallbackPriorities.push(`Complete ${followupsDue.length} due prospect follow-up${followupsDue.length === 1 ? '' : 's'}.`);
      if (onboardingBlocked.length) fallbackPriorities.push(`Unblock ${onboardingBlocked.length} customer onboarding${onboardingBlocked.length === 1 ? '' : 's'}.`);
      if (overdueTasks.length) fallbackPriorities.push(`Resolve ${overdueTasks.length} overdue operational task${overdueTasks.length === 1 ? '' : 's'}.`);
      if (topOpp?.recommended_action) fallbackPriorities.push(topOpp.recommended_action);
      const fallback = {
        what_happened: `${activeLeads.length} active prospects, ${activeMissions.length} active missions, ${pendingApprovals.length} pending approvals, and ${realProofWeek.length} real proof entries are currently in the system.`,
        measurable_value: `$${revenueAttributed.toFixed(2)} revenue attributed, ${leadsCreated} leads, ${customersCreated} customers, and ${hoursSaved} hours saved were recorded as real proof in the last 7 days.`,
        underperformed: missionsFailedThisWeek.length ? `${missionsFailedThisWeek.length} mission${missionsFailedThisWeek.length === 1 ? '' : 's'} failed, were cancelled, or rolled back this week.` : 'No failed or rolled-back mission was recorded this week.',
        pipeline_change: `${wonThisWeek.length} won and ${lostThisWeek.length} lost in the last 7 days; ${followupsDue.length} follow-ups are currently due.`,
        recommendations_made: topOpp ? `Highest-ranked current opportunity: ${topOpp.title}.` : 'No current ranked opportunity is available.',
        missions_run: missionsCompletedThisWeek.length ? missionsCompletedThisWeek.map((m) => `${m.name} (${m.status})`).join('; ') : 'No mission completion was recorded this week.',
        trust_change: trustChanged.length ? trustChanged.map((t) => `${t.capability}: ${t.trust_score} — ${t.last_change_explanation || 'updated'}`).join('; ') : 'No trust score change was recorded this week.',
        needs_attention: pendingApprovals.length ? `${pendingApprovals.length} approval${pendingApprovals.length === 1 ? '' : 's'} need a decision.` : followupsDue.length ? `${followupsDue.length} prospect follow-up${followupsDue.length === 1 ? '' : 's'} are due.` : overdueTasks.length ? `${overdueTasks.length} operational task${overdueTasks.length === 1 ? '' : 's'} are overdue.` : 'No urgent owner action is currently recorded.',
        top_priorities: fallbackPriorities.slice(0, 3),
        highest_value_next_action: topOpp?.recommended_action || fallbackPriorities[0] || 'Add current business data and run Opportunity Radar.'
      };

      let report = fallback;
      if (body.use_ai === true) try {
        const llm = await base44.asServiceRole.integrations.Core.InvokeLLM({
          prompt: `You are BOT producing the weekly executive report for one business owner. Use ONLY the snapshot below. Never invent revenue, customers, wins, failures, dates, or causality. Clearly distinguish estimates from measured proof. If a field has no evidence, say so. Keep every field concise and useful.\n\nSNAPSHOT:\n${JSON.stringify(snapshot, null, 2)}\n\nReturn: what_happened, measurable_value, underperformed, pipeline_change, recommendations_made, missions_run, trust_change, needs_attention, top_priorities (exactly up to 3), highest_value_next_action.`,
          response_json_schema: {
            type: 'object',
            properties: {
              what_happened: { type: 'string' }, measurable_value: { type: 'string' }, underperformed: { type: 'string' }, pipeline_change: { type: 'string' },
              recommendations_made: { type: 'string' }, missions_run: { type: 'string' }, trust_change: { type: 'string' }, needs_attention: { type: 'string' },
              top_priorities: { type: 'array', items: { type: 'string' } }, highest_value_next_action: { type: 'string' }
            },
            required: ['what_happened','measurable_value','underperformed','pipeline_change','recommendations_made','missions_run','trust_change','needs_attention','top_priorities','highest_value_next_action']
          },
          model: 'gemini_3_flash'
        });
        report = { ...fallback, ...llm, top_priorities: Array.isArray(llm?.top_priorities) ? llm.top_priorities.slice(0, 3) : fallback.top_priorities };
      } catch (_) {}

      await base44.asServiceRole.entities.AuditLog.create({
        business_profile_id: profile.id,
        actor: user.email || user.id,
        action: 'weekly_executive_report_generated',
        tool: 'ai_brain',
        input_summary: `7-day report for ${profile.business_name}`,
        result: 'completed'
      }).catch(() => {});

      return Response.json({ ok: true, generated_at: now.toISOString(), report, snapshot });
    }

    const openAITasks = aiTasks.filter((t) => !['completed', 'cancelled', 'rejected'].includes(t.status));
    const context = { ...snapshot, open_ai_tasks: openAITasks.slice(0, 20).map((t) => ({ title: t.title, status: t.status, priority: t.priority, risk_level: t.risk_level })) };
    const prompt = `You are BOT, the AI business manager for ${profile.business_name}. Using ONLY this current business context, give a calm plain-language briefing and up to 3 priorities. Never invent facts.\n\n${JSON.stringify(context, null, 2)}`;
    const llm = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt,
      response_json_schema: {
        type: 'object',
        properties: {
          briefing: { type: 'object', properties: { what_happened: { type: 'string' }, what_improved: { type: 'string' }, what_needs_attention: { type: 'string' } }, required: ['what_happened','what_improved','what_needs_attention'] },
          recommended_decision: { type: 'string' }, top_priorities: { type: 'array', items: { type: 'string' } }
        },
        required: ['briefing','recommended_decision','top_priorities']
      },
      model: 'gemini_3_flash'
    });

    if (!llm?.briefing || ['what_happened', 'what_improved', 'what_needs_attention'].some(key => typeof llm.briefing[key] !== 'string') ||
        typeof llm.recommended_decision !== 'string' || !Array.isArray(llm.top_priorities) ||
        llm.top_priorities.some(item => typeof item !== 'string')) {
      return Response.json({ error: 'AI returned an incomplete briefing. Please try again.' }, { status: 502 });
    }
    return Response.json({
      ok: true,
      business_profile_id: profile.id,
      generated_at: now.toISOString(),
      advisory_only: true,
      briefing: llm.briefing,
      recommended_decision: llm.recommended_decision,
      top_priorities: (llm.top_priorities || []).slice(0, 3),
      automation_level: profile.automation_level || 'recommend',
      automation_paused: !!profile.automation_paused
    });
  } catch (error) {
    return Response.json({ error: error?.message || 'BOT briefing failed.' }, { status: 500 });
  }
}