import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { readOwned, writeAudit } from '../../shared/fieldSecurity.js';

const FIELDS = new Set(["business_profile_id", "business_name", "owner_user_id", "contact_name", "phone", "email", "industry", "location", "website", "lead_source", "services_interested", "assessment_answers", "notes", "status", "last_contacted", "next_follow_up", "owner", "estimated_value", "tags", "demo_status", "demo_at", "onboarding_status", "customer_status", "recurring_customer", "recurring_revenue", "won_date", "lost_date", "lost_reason", "is_sample", "lead_stage", "priority", "bot_fit_score", "bot_fit_explanation", "decision_maker_role", "facebook", "other_profiles", "public_address", "contact_verification_status", "contact_verification_source", "contact_verification_date", "next_task", "next_action_owner", "overview_description", "main_services", "customers_served", "service_area", "approx_distance_km", "year_established", "how_customers_inquire", "verified_strengths", "recent_activity", "bot_opportunities", "sales_pitch", "call_status", "contact_method", "person_spoken_with", "what_they_said", "what_they_cared_about", "questions_objections", "interest", "demo_outcome", "offer_presented", "offer_date", "do_not_contact", "do_not_contact_reason", "digital_presence", "priority_scoring", "research_sources", "contact_history", "assignment_history", "stage_history"]);
const LOCKED = new Set(['owner_user_id', 'owner', 'assignment_history', 'stage_history', 'do_not_contact', 'do_not_contact_reason']);
const DATES = new Set(['last_contacted', 'next_follow_up', 'demo_at', 'won_date', 'lost_date', 'offer_date', 'contact_verification_date']);

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!['admin', 'user', 'sales_closer'].includes(user.role)) return Response.json({ error: 'Forbidden' }, { status: 403 });
    const body = await req.json();
    const fields = body.fields || {};
    const lead = body.lead_id ? await readOwned(base44, user, 'Lead', body.lead_id) : null;
    const values = {};
    const unset = {};
    for (const [key, value] of Object.entries(fields)) {
      if (!FIELDS.has(key)) return Response.json({ error: 'Unsupported lead field: ' + key }, { status: 400 });
      // Ownership changes always use assignLead. History is server-generated.
      const adminEditable = user.role === 'admin' && ['owner', 'do_not_contact', 'do_not_contact_reason'].includes(key);
      if (LOCKED.has(key) && !adminEditable) {
        const expected = lead?.[key] ?? (key === 'owner_user_id' ? user.id : key === 'do_not_contact' ? false : key.endsWith('_history') ? [] : '');
        if (JSON.stringify(value ?? '') !== JSON.stringify(expected)) return Response.json({ error: key + ' can only be changed by the authorized admin flow.' }, { status: 403 });
        continue;
      }
      if (DATES.has(key) && (value === '' || value == null)) unset[key] = '';
      else values[key] = value;
    }
    const profileId = values.business_profile_id || lead?.business_profile_id;
    if (profileId && (!lead || values.business_profile_id !== undefined)) {
      await readOwned(base44, user, 'BusinessProfile', profileId);
    }
    if (!lead) {
      if (!String(values.business_name || '').trim()) return Response.json({ error: 'Business name is required.' }, { status: 400 });
      // A closer may create an unscoped self-owned lead; a supplied workspace
      // must belong to the caller. Ownership never comes from request fields.
      const created = await base44.asServiceRole.entities.Lead.create({ ...values, owner_user_id: user.id, assignment_history: [], stage_history: [], ...(user.role !== 'admin' ? { do_not_contact: false, do_not_contact_reason: '' } : {}) });
      await writeAudit(base44, user, { action: 'lead_created', business_profile_id: profileId || '', tool: 'save_client_lead', external_id: created.id, result: 'created' });
      return Response.json({ ok: true, lead: created });
    }
    const changedStage = values.status !== undefined && values.status !== lead.status;
    const ops = {};
    if (Object.keys(values).length) ops.$set = values;
    if (Object.keys(unset).length) ops.$unset = unset;
    if (changedStage) ops.$push = { stage_history: { at: new Date().toISOString(), from_stage: lead.status || '', to_stage: values.status, by_user_id: user.id, by_name: user.full_name || user.email || user.id } };
    if (!Object.keys(ops).length) return Response.json({ ok: true, lead, unchanged: true });
    const result = await base44.asServiceRole.entities.Lead.updateMany({ id: lead.id, ...(user.role !== 'admin' ? { owner_user_id: user.id } : {}), ...(changedStage ? { status: lead.status } : {}) }, ops);
    if (result?.updated !== 1) return Response.json({ error: 'Lead changed or was reassigned. Reload and try again.' }, { status: 409 });
    return Response.json({ ok: true, lead: await readOwned(base44, user, 'Lead', lead.id) });
  } catch (error) {
    return Response.json({ error: error.message || 'Lead save failed.' }, { status: error.status || 500 });
  }
}
