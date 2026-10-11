import { assertOwner } from '../../shared/fieldSecurity.js';
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

// Closer-facing lead update. Whitelists sales fields only — a closer can never
// change owner_user_id, assignment_history, business_profile_id, or
// stage_history through this path (prevents reassignment / cross-workspace
// escalation / audit-tampering). RLS restricts the read to the closer's own
// leads; this adds field-level control and server-side stage auditing.
//
// No automation: this function never sends outreach, books calls, changes
// prices, or auto-marks a sale won. The closer manually sets status, dates,
// and notes. won_date/lost_date are set manually by the closer when they move
// a deal to won/lost — they are NOT auto-derived.
const EDITABLE = new Set([
  'status', 'lead_stage', 'priority', 'next_follow_up', 'next_task',
  'next_action_owner', 'notes', 'last_contacted', 'estimated_value',
  'demo_status', 'demo_at', 'onboarding_status', 'recurring_customer',
  'recurring_revenue', 'call_status', 'contact_method', 'person_spoken_with',
  'what_they_said', 'what_they_cared_about', 'questions_objections',
  'interest', 'demo_outcome', 'offer_presented', 'offer_date',
  'won_date', 'lost_date', 'lost_reason',
  'do_not_contact', 'do_not_contact_reason',
]);

// These fields are optional in the Lead schema, but the closer form represents
// an empty value as "". Writing "" into a date/date-time field fails schema
// validation. Empty values therefore mean "clear this field" and are handled
// with $unset instead of $set.
const OPTIONAL_TEMPORAL = new Set([
  'next_follow_up', 'last_contacted', 'demo_at', 'offer_date', 'won_date', 'lost_date',
]);

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const leadId = String(body.lead_id || '').trim();
    const fields = body.fields || {};
    if (!leadId) return Response.json({ error: 'lead_id is required.' }, { status: 400 });

    // RLS: a closer only loads their own lead; admin can load any.
    const lead = await base44.entities.Lead.get(leadId).catch(() => null);
    if (!lead) return Response.json({ error: 'Lead not found or not authorized.' }, { status: 404 });

    assertOwner(user, lead, 'Lead');
    const protectedFields = ['owner_user_id', 'owner', 'assignment_history', 'stage_history', 'do_not_contact', 'do_not_contact_reason'];
    if (user.role !== 'admin') {
      for (const key of protectedFields) {
        if (key in fields && JSON.stringify(fields[key] ?? '') !== JSON.stringify(lead[key] ?? (key === 'do_not_contact' ? false : ''))) {
          return Response.json({ error: key + ' can only be changed by an admin.' }, { status: 403 });
        }
      }
    }
    const setFields: Record<string, any> = {};
    const unsetFields: Record<string, any> = {};
    for (const key of Object.keys(fields)) {
      if (!EDITABLE.has(key) || (user.role !== 'admin' && protectedFields.includes(key))) continue;
      const value = fields[key];
      if (OPTIONAL_TEMPORAL.has(key) && (value === '' || value == null)) {
        unsetFields[key] = '';
      } else {
        setFields[key] = value;
      }
    }
    // Explicitly excluded: owner_user_id, assignment_history, business_profile_id,
    // stage_history, is_sample.

    if (Object.keys(setFields).length === 0 && Object.keys(unsetFields).length === 0) {
      return Response.json({ ok: true, lead, unchanged: true });
    }

    // Atomic write: $set for normal fields, $unset for cleared optional dates,
    // and $push for stage_history. The server-derived owner filter is
    // enforced at the exact service-role write, including if an admin reassigns the lead
    // while the closer has the sheet open.
    const ops: Record<string, any> = {};
    if (Object.keys(setFields).length) ops.$set = setFields;
    if (Object.keys(unsetFields).length) ops.$unset = unsetFields;

    const stageChanged = !!setFields.status && setFields.status !== lead.status;
    if (stageChanged) {
      ops.$push = {
        stage_history: {
          at: new Date().toISOString(),
          from_stage: lead.status || '',
          to_stage: setFields.status,
          by_user_id: user.id,
          by_name: user.full_name || user.email || user.id,
        },
      };
    }

    // If the stage changed, include the stage we read in the query. A concurrent
    // stage change then produces updated=0 instead of writing a stale audit entry.
    const query = { id: leadId, ...(stageChanged ? { status: lead.status } : {}), ...(user.role !== 'admin' ? { owner_user_id: user.id } : {}) };
    const result = await base44.asServiceRole.entities.Lead.updateMany(query, ops);
    if (!result || result.updated !== 1) {
      return Response.json({ error: 'Lead changed or was reassigned while saving. Reload and try again.' }, { status: 409 });
    }

    const updated = await base44.entities.Lead.get(leadId).catch(() => null);
    if (!updated) {
      return Response.json({ error: 'Lead not found or no longer assigned to you.' }, { status: 404 });
    }
    // Newest-first for display, regardless of storage order.
    if (Array.isArray(updated.stage_history)) {
      updated.stage_history = [...updated.stage_history].sort((a, b) => String(b.at).localeCompare(String(a.at)));
    }
    return Response.json({ ok: true, lead: updated });
  } catch (error) {
    return Response.json({ error: (error as Error).message || 'Save failed.' }, { status: error?.status || 500 });
  }
}
