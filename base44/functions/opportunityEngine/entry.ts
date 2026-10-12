import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

const VALID_CATEGORIES = ['sales', 'marketing', 'seo', 'reputation', 'competitive', 'website', 'operations', 'financial'];
const ACTIVE_LEAD_STAGES = ['new_lead', 'qualified', 'ready_to_call', 'contacted', 'follow_up', 'discovery', 'proposal', 'negotiation'];

function asDate(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function daysSince(value) {
  const d = asDate(value);
  if (!d) return null;
  return Math.floor((Date.now() - d.getTime()) / 86400000);
}

// Clone-only certification quarantine. Request fields cannot enable external services.
const QUARANTINE_EXTERNAL_SERVICES = true;

export default async function(req) {
  if (QUARANTINE_EXTERNAL_SERVICES) {
    return Response.json({ error: "External services are disabled in the certification sandbox.", code: "SANDBOX_EXTERNAL_SERVICE_BLOCKED" }, { status: 423 });
  }
  let base44 = null;
  let profile = null;
  try {
    base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role === 'sales_closer') return Response.json({ error: 'Sales Closers cannot run the Opportunity Engine.' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    if (body.business_profile_id) {
      profile = await base44.entities.BusinessProfile.get(body.business_profile_id).catch(() => null);
    }
    if (!profile) {
      const mine = await base44.entities.BusinessProfile.filter({ created_by_id: user.id }, '-updated_date', 1).catch(() => []);
      profile = mine?.[0] || null;
    }
    if (!profile) {
      const visible = await base44.entities.BusinessProfile.list('-updated_date', 1).catch(() => []);
      profile = visible?.[0] || null;
    }
    if (!profile) return Response.json({ error: 'Build your Business Twin first — no Business Profile found.' }, { status: 409 });

    if (profile.scan_running && profile.scan_started_at) {
      const ageMs = Date.now() - new Date(profile.scan_started_at).getTime();
      if (ageMs < 5 * 60 * 1000) {
        return Response.json({ error: 'A scan is already in progress. Please wait a moment and try again.' }, { status: 429 });
      }
    }

    await base44.entities.BusinessProfile.update(profile.id, {
      scan_running: true,
      scan_started_at: new Date().toISOString()
    });

    const scoped = { business_profile_id: profile.id, is_sample: false };
    const [memory, leads, tasks, goals, proof, missions, existing] = await Promise.all([
      base44.entities.BusinessMemory.filter(scoped, '-created_date', 30).catch(() => []),
      base44.entities.Lead.filter(scoped, '-created_date', 300).catch(() => []),
      base44.entities.Task.filter(scoped, '-created_date', 300).catch(() => []),
      base44.entities.BusinessGoal.filter(scoped, '-created_date', 50).catch(() => []),
      base44.entities.ProofEntry.filter(scoped, '-created_date', 200).catch(() => []),
      base44.entities.Mission.filter(scoped, '-created_date', 100).catch(() => []),
      base44.entities.Opportunity.filter(scoped, '-created_date', 100).catch(() => [])
    ]);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayIso = today.toISOString().slice(0, 10);
    const weekOut = new Date(today.getTime() + 7 * 86400000);
    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000);

    const activeLeads = leads.filter((l) => ACTIVE_LEAD_STAGES.includes(l.status));
    const overdueFollowups = activeLeads.filter((l) => l.next_follow_up && l.next_follow_up < todayIso);
    const dueToday = activeLeads.filter((l) => l.next_follow_up === todayIso);
    const upcomingFollowups = activeLeads.filter((l) => {
      const d = asDate(l.next_follow_up);
      return d && d > today && d <= weekOut;
    });
    const highValueLeads = activeLeads
      .filter((l) => Number(l.estimated_value || 0) > 0)
      .sort((a, b) => Number(b.estimated_value || 0) - Number(a.estimated_value || 0))
      .slice(0, 10);
    const stalledLeads = activeLeads.filter((l) => {
      const age = daysSince(l.last_contacted || l.created_date);
      return age != null && age >= 7 && !l.next_follow_up;
    });
    const bookedDemos = activeLeads.filter((l) => l.demo_status === 'booked');
    const onboardingBlocked = leads.filter((l) => ['in_progress', 'waiting_on_customer'].includes(l.onboarding_status));
    const won = leads.filter((l) => l.status === 'won');
    const lost = leads.filter((l) => l.status === 'lost');
    const closed = won.length + lost.length;
    const conversionRate = closed ? Math.round((won.length / closed) * 1000) / 10 : null;
    const activeCustomers = leads.filter((l) => l.customer_status === 'active' || l.status === 'won');
    const recurringCustomers = leads.filter((l) => l.recurring_customer === true);
    const websiteLeads = leads.filter((l) => String(l.lead_source || '').toLowerCase().includes('website'));

    const openTasks = tasks.filter((t) => t.status !== 'done');
    const overdueTasks = openTasks.filter((t) => t.due_date && t.due_date < todayIso);
    const urgentTasks = openTasks.filter((t) => t.priority === 'urgent' || t.priority === 'high');

    const recentProof = proof.filter((p) => asDate(p.created_date) && asDate(p.created_date) >= thirtyDaysAgo);
    const revenueAttributed30d = recentProof.reduce((sum, p) => sum + Number(p.revenue_attributed || 0), 0);
    const revenueInfluenced30d = recentProof.reduce((sum, p) => sum + Number(p.revenue_influenced || 0), 0);
    const hoursSaved30d = recentProof.reduce((sum, p) => sum + Number(p.hours_saved || 0), 0);
    const missionCost30d = recentProof.reduce((sum, p) => sum + Number(p.cost || 0), 0);

    const pipelineCounts = {};
    leads.forEach((lead) => { pipelineCounts[lead.status || 'unknown'] = (pipelineCounts[lead.status || 'unknown'] || 0) + 1; });

    const operational = {
      total_prospects: activeLeads.length,
      pipeline_counts: pipelineCounts,
      overdue_followups: overdueFollowups.map((l) => ({ id: l.id, business: l.business_name, contact: l.contact_name, due: l.next_follow_up, stage: l.status, estimated_value: l.estimated_value || 0 })),
      followups_due_today: dueToday.map((l) => ({ id: l.id, business: l.business_name, contact: l.contact_name, estimated_value: l.estimated_value || 0 })),
      followups_next_7_days: upcomingFollowups.length,
      high_value_leads: highValueLeads.map((l) => ({ id: l.id, business: l.business_name, contact: l.contact_name, stage: l.status, estimated_value: l.estimated_value || 0, next_follow_up: l.next_follow_up || null })),
      stalled_leads: stalledLeads.map((l) => ({ id: l.id, business: l.business_name, contact: l.contact_name, stage: l.status, days_since_contact: daysSince(l.last_contacted || l.created_date) })),
      booked_demos: bookedDemos.map((l) => ({ id: l.id, business: l.business_name, contact: l.contact_name, demo_at: l.demo_at || null })),
      onboarding_blocked: onboardingBlocked.map((l) => ({ id: l.id, business: l.business_name, status: l.onboarding_status })),
      active_customers: activeCustomers.length,
      recurring_customers: recurringCustomers.length,
      website_leads: websiteLeads.length,
      conversion_rate_pct: conversionRate,
      open_tasks: openTasks.length,
      overdue_tasks: overdueTasks.map((t) => ({ id: t.id, title: t.title, priority: t.priority, due: t.due_date, category: t.category })),
      urgent_open_tasks: urgentTasks.map((t) => ({ id: t.id, title: t.title, priority: t.priority, due: t.due_date || null, category: t.category })),
      active_missions: missions.filter((m) => ['approved', 'planning', 'running', 'monitoring', 'awaiting_approval'].includes(m.status)).length,
      revenue_attributed_30d: revenueAttributed30d,
      revenue_influenced_30d: revenueInfluenced30d,
      mission_cost_30d: missionCost30d,
      hours_saved_30d: hoursSaved30d
    };

    const dueLeadMap = new Map([...overdueFollowups, ...dueToday].map((lead) => [lead.id, lead]));
    const dueLeads = [...dueLeadMap.values()];
    const signalOps = [];
    if (dueLeads.length > 0) {
      const value = dueLeads.reduce((sum, lead) => sum + Number(lead.estimated_value || 0), 0);
      const names = dueLeads.slice(0, 4).map((lead) => lead.business_name || lead.contact_name).filter(Boolean).join(', ');
      signalOps.push({
        title: `Follow up with ${dueLeads.length} due prospect${dueLeads.length === 1 ? '' : 's'}`,
        category: 'sales',
        description: `${dueLeads.length} active prospect${dueLeads.length === 1 ? ' has' : 's have'} a follow-up due now. These conversations are closer to revenue than lower-priority cosmetic work.`,
        evidence: `${overdueFollowups.length} overdue and ${dueToday.length} due today${names ? `: ${names}` : ''}.`,
        affected_goal: 'Improve lead follow-up and sales conversion',
        estimated_revenue_impact: value,
        estimated_cost: 0,
        estimated_time: `${Math.max(10, dueLeads.length * 10)} minutes`,
        confidence_score: 95,
        urgency: overdueFollowups.length > 0 ? 'high' : 'medium',
        risk_level: 'low',
        recommended_action: 'Contact the due prospects now, record the result, and set the next follow-up before moving to lower-priority work.',
        priority_reason: 'A warm or active prospect with a due follow-up is a direct near-term revenue opportunity and should outrank speculative design or awareness work.',
        required_agents: ['sales'],
        related_lead_ids: dueLeads.map((lead) => lead.id)
      });
    }
    if (bookedDemos.length > 0) {
      const value = bookedDemos.reduce((sum, lead) => sum + Number(lead.estimated_value || 0), 0);
      signalOps.push({
        title: `Prepare for ${bookedDemos.length} booked demo${bookedDemos.length === 1 ? '' : 's'}`,
        category: 'sales',
        description: 'Booked demos are high-intent sales events and need preparation, a clear outcome target, and a follow-up plan.',
        evidence: `${bookedDemos.length} active lead${bookedDemos.length === 1 ? ' has' : 's have'} demo_status=booked.`,
        affected_goal: 'Win and successfully onboard the first real BOT customers',
        estimated_revenue_impact: value,
        estimated_cost: 0,
        estimated_time: `${Math.max(20, bookedDemos.length * 20)} minutes`,
        confidence_score: 94,
        urgency: 'high',
        risk_level: 'low',
        recommended_action: 'Prepare each demo around the prospect’s stated problem, desired outcome, objections, and one clear next step.',
        priority_reason: 'A scheduled demo is a concrete conversion event with stronger purchase intent than general marketing activity.',
        required_agents: ['sales', 'executive'],
        related_lead_ids: bookedDemos.map((lead) => lead.id)
      });
    }
    if (onboardingBlocked.length > 0) {
      signalOps.push({
        title: `Unblock ${onboardingBlocked.length} customer onboarding${onboardingBlocked.length === 1 ? '' : 's'}`,
        category: 'operations',
        description: 'Customer onboarding is in progress or waiting on the customer. Unblocking delivery protects time-to-value and retention.',
        evidence: onboardingBlocked.slice(0, 5).map((lead) => `${lead.business_name || lead.contact_name}: ${lead.onboarding_status}`).join('; '),
        affected_goal: 'Successfully onboard BOT customers',
        estimated_revenue_impact: 0,
        estimated_cost: 0,
        estimated_time: `${Math.max(15, onboardingBlocked.length * 10)} minutes`,
        confidence_score: 92,
        urgency: 'high',
        risk_level: 'low',
        recommended_action: 'Identify the exact missing onboarding item for each customer and send or complete the smallest next action.',
        priority_reason: 'Existing customers waiting for value should be protected before starting low-impact optional work.',
        required_agents: ['customer_success', 'executive'],
        related_lead_ids: onboardingBlocked.map((lead) => lead.id)
      });
    }
    if (overdueTasks.length > 0) {
      signalOps.push({
        title: `Clear ${overdueTasks.length} overdue operational task${overdueTasks.length === 1 ? '' : 's'}`,
        category: 'operations',
        description: 'Important unfinished work is past its due date and may be blocking sales, delivery, or customer follow-through.',
        evidence: overdueTasks.slice(0, 5).map((task) => `${task.title} (${task.priority}, due ${task.due_date})`).join('; '),
        affected_goal: 'Reduce unfinished operational work',
        estimated_revenue_impact: 0,
        estimated_cost: 0,
        estimated_time: 'Review now',
        confidence_score: 90,
        urgency: urgentTasks.some((task) => overdueTasks.some((overdue) => overdue.id === task.id)) ? 'high' : 'medium',
        risk_level: 'low',
        recommended_action: 'Complete, reschedule with a reason, or remove the blocker for each overdue task.',
        priority_reason: 'Overdue committed work creates immediate operational risk and should be resolved before optional improvements.',
        required_agents: ['executive'],
        related_lead_ids: []
      });
    }
    if (stalledLeads.length > 0 && dueLeads.length === 0) {
      const value = stalledLeads.reduce((sum, lead) => sum + Number(lead.estimated_value || 0), 0);
      signalOps.push({
        title: `Re-engage ${stalledLeads.length} stalled prospect${stalledLeads.length === 1 ? '' : 's'}`,
        category: 'sales',
        description: 'Active prospects have gone at least seven days without contact and have no next follow-up scheduled.',
        evidence: stalledLeads.slice(0, 5).map((lead) => `${lead.business_name || lead.contact_name}: ${daysSince(lead.last_contacted || lead.created_date)} days`).join('; '),
        affected_goal: 'Reduce missed leads',
        estimated_revenue_impact: value,
        estimated_cost: 0,
        estimated_time: `${Math.max(10, stalledLeads.length * 10)} minutes`,
        confidence_score: 90,
        urgency: 'medium',
        risk_level: 'low',
        recommended_action: 'Re-engage the stalled prospects and schedule a concrete next follow-up for each one.',
        priority_reason: 'Existing pipeline value is more immediate than creating new speculative work.',
        required_agents: ['sales'],
        related_lead_ids: stalledLeads.map((lead) => lead.id)
      });
    }

    const openTitles = new Set(existing
      .filter((o) => o.status === 'new' || o.status === 'reviewed')
      .map((o) => String(o.title || '').trim().toLowerCase()));

    const businessContext = {
      business_name: profile.business_name,
      industry: profile.industry,
      business_type: profile.business_type,
      service_area: profile.service_area,
      services: profile.services,
      products: profile.products,
      products_services: profile.products_services,
      ideal_customers: profile.ideal_customers,
      common_problems: profile.common_problems,
      competitors: profile.competitors,
      customer_segments: profile.customer_segments,
      goals: profile.goals,
      structured_goals: goals.map((g) => ({ title: g.title, kpi: g.kpi, baseline: g.baseline, target: g.target, status: g.status, progress: g.progress })),
      kpis: profile.kpis,
      value_proposition: profile.value_proposition,
      sales_positioning: profile.sales_positioning,
      automation_level: profile.automation_level,
      budget_limits: profile.budget_limits,
      prohibited_actions: profile.prohibited_actions || profile.excluded_actions || []
    };

    const memoryText = memory
      .filter((m) => m.actively_used !== false)
      .map((m) => {
        const tier = m.verification_tier || 'unverified';
        const label = tier === 'system_verified' ? '[SYSTEM-VERIFIED] '
          : tier === 'owner_verified' ? '[OWNER-VERIFIED] '
          : tier === 'rejected' ? '[REJECTED — do not treat as fact] '
          : '[UNVERIFIED] ';
        return `- ${label}${m.insight}${m.evidence ? ` (evidence: ${m.evidence})` : ''}`;
      })
      .join('\n');

    const prompt = `You are BOT, an AI business operating system. Your job is to tell the owner what to focus on NEXT based on real business evidence, not cosmetic activity.\n\nBUSINESS TWIN:\n${JSON.stringify(businessContext, null, 2)}\n\nLIVE OPERATING DATA:\n${JSON.stringify(operational, null, 2)}\n\nBUSINESS MEMORY:\n${memoryText || '(none yet)'}\n\nGenerate 3 to 6 concrete opportunities. Prioritize, in order of business value and urgency: overdue or due lead follow-up, high-value/stalled prospects, booked demos, onboarding blockers, revenue or retention opportunities, important overdue work, conversion bottlenecks, then lower-priority marketing/website ideas. Do NOT rank a cosmetic website change above a due high-value sales action unless evidence clearly supports it.\n\nUse only evidence supplied above. Do not invent leads, customers, results, market facts or financial performance. If data is sparse, say that in evidence and recommend a data-gathering action rather than fabricating facts. Use CAD for money.\n\nFor each opportunity return:\n- title: short action-oriented title\n- category: one of ${VALID_CATEGORIES.join(', ')}\n- description: what is happening and why it matters\n- evidence: specific business data supporting it\n- affected_goal: business goal/KPI advanced\n- estimated_revenue_impact: realistic CAD estimate; use 0 when unsupported\n- estimated_cost: realistic one-time CAD cost\n- estimated_time: rough effort\n- confidence_score: 0-100 based on evidence quality\n- urgency: low | medium | high | critical\n- risk_level: low | medium | high | critical\n- recommended_action: exact next step\n- priority_reason: concise explanation of why this ranks above lower-priority work\n- related_lead_ids: array containing ONLY real lead IDs shown in LIVE OPERATING DATA when the opportunity targets specific leads; otherwise []\n- required_agents: array drawn from executive, research, sales, marketing, seo, customer_success`;

    let raw = [...signalOps];
    let llmFailed = false;
    try {
      const llmResp = await base44.asServiceRole.integrations.Core.InvokeLLM({
        prompt,
        response_json_schema: {
          type: 'object',
          properties: {
            opportunities: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' }, category: { type: 'string' }, description: { type: 'string' },
                  evidence: { type: 'string' }, affected_goal: { type: 'string' }, estimated_revenue_impact: { type: 'number' },
                  estimated_cost: { type: 'number' }, estimated_time: { type: 'string' }, confidence_score: { type: 'number' },
                  urgency: { type: 'string' }, risk_level: { type: 'string' }, recommended_action: { type: 'string' },
                  priority_reason: { type: 'string' }, related_lead_ids: { type: 'array', items: { type: 'string' } }, required_agents: { type: 'array', items: { type: 'string' } }
                },
                required: ['title', 'category', 'description', 'evidence', 'recommended_action', 'priority_reason']
              }
            }
          },
          required: ['opportunities']
        }
      });
      raw = [...signalOps, ...(Array.isArray(llmResp?.opportunities) ? llmResp.opportunities : [])];
    } catch (llmErr) {
      llmFailed = true;
      await base44.asServiceRole.entities.AuditLog.create({
        business_profile_id: profile.id,
        actor: user.email || user.id,
        action: 'opportunity_scan',
        tool: 'opportunity_engine',
        input_summary: `scan for ${profile.business_name || 'business'}`,
        result: 'failed',
        error: String(llmErr?.message || llmErr),
        external_provider: 'llm'
      }).catch(() => {});
      if (signalOps.length === 0) {
        return Response.json({ ok: false, created: 0, error: 'Scan failed — please retry in a moment.' }, { status: 502 });
      }
    }

    const validLeadIds = new Set(leads.map((lead) => String(lead.id)));
    const urgencyW = { low: 0.2, medium: 0.5, high: 0.85, critical: 1 };
    const riskInv = { low: 1, medium: 0.75, high: 0.4, critical: 0.1 };
    const toCreate = [];

    for (const o of raw) {
      if (!o?.title || !VALID_CATEGORIES.includes(o.category)) continue;
      const titleKey = String(o.title).trim().toLowerCase();
      if (openTitles.has(titleKey)) continue;

      const rev = Math.max(0, Number(o.estimated_revenue_impact) || 0);
      const conf = Math.min(100, Math.max(0, Number(o.confidence_score) || 0));
      const cost = Math.max(0, Number(o.estimated_cost) || 0);
      const urgency = ['low', 'medium', 'high', 'critical'].includes(o.urgency) ? o.urgency : 'medium';
      const risk = ['low', 'medium', 'high', 'critical'].includes(o.risk_level) ? o.risk_level : 'medium';
      const revNorm = Math.min(rev / 10000, 1) * 100;
      const evidenceBonus = /(overdue|due today|follow.?up|proposal|demo|onboarding|stalled)/i.test(`${o.title} ${o.evidence}`) ? 12 : 0;
      const score = Math.min(100, Math.round(revNorm * 0.3 + conf * 0.35 + (urgencyW[urgency] || 0.5) * 20 + (riskInv[risk] || 0.75) * 10 + evidenceBonus));
      const approvalRequired = cost >= 50 || risk === 'high' || risk === 'critical';
      const relatedLeadIds = Array.isArray(o.related_lead_ids)
        ? [...new Set(o.related_lead_ids.map(String).filter((id) => validLeadIds.has(id)))].slice(0, 20)
        : [];

      toCreate.push({
        business_profile_id: profile.id,
        title: String(o.title).slice(0, 200),
        category: o.category,
        description: String(o.description || '').slice(0, 1500),
        source: 'business_operating_data',
        evidence: String(o.evidence || '').slice(0, 1200),
        affected_goal: String(o.affected_goal || '').slice(0, 250),
        estimated_revenue_impact: rev,
        estimated_cost: cost,
        estimated_time: String(o.estimated_time || '').slice(0, 100),
        confidence_score: conf,
        confidence: conf,
        urgency,
        risk_level: risk,
        recommended_action: String(o.recommended_action || '').slice(0, 1000),
        priority_reason: String(o.priority_reason || '').slice(0, 800),
        required_agents: Array.isArray(o.required_agents) ? o.required_agents.map(String).slice(0, 10) : [],
        related_customers_leads: relatedLeadIds,
        approval_required: approvalRequired,
        opportunity_score: score,
        status: 'new',
        mission_status: 'none',
        discovered_date: todayIso,
        is_sample: false
      });
      openTitles.add(titleKey);
    }

    toCreate.sort((a, b) => b.opportunity_score - a.opportunity_score);
    const created = toCreate.length ? await base44.entities.Opportunity.bulkCreate(toCreate) : [];

    await base44.asServiceRole.entities.AuditLog.create({
      business_profile_id: profile.id,
      actor: user.email || user.id,
      action: 'opportunity_scan',
      tool: 'opportunity_engine',
      input_summary: `scan for ${profile.business_name || 'business'} using ${leads.length} leads, ${tasks.length} tasks, ${proof.length} proof entries`,
      evidence: JSON.stringify({ overdue_followups: overdueFollowups.length, due_today: dueToday.length, overdue_tasks: overdueTasks.length, active_customers: activeCustomers.length }),
      result: llmFailed ? 'completed_with_deterministic_signals_only' : 'completed',
      external_provider: llmFailed ? 'internal_signals' : 'llm'
    }).catch(() => {});

    return Response.json({ ok: true, created: created.length, opportunities: created, operating_snapshot: operational });
  } catch (error) {
    return Response.json({ error: error?.message || 'Opportunity scan failed.' }, { status: 500 });
  } finally {
    if (base44 && profile) {
      await base44.entities.BusinessProfile.update(profile.id, {
        scan_running: false,
        last_scan_at: new Date().toISOString()
      }).catch(() => {});
    }
  }
}