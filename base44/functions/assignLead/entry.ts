import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';

// Admin-only: assigns or reassigns a Lead to a Sales Closer (or business owner).
// Preserves a full assignment-history audit trail on the Lead record. Closers
// cannot call this — they cannot reassign leads or change ownership.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Only admins can assign leads.' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const leadId = String(body.lead_id || '').trim();
    const assignTo = String(body.assign_to_user_id || '').trim();
    const reason = String(body.reason || '').slice(0, 500);
    if (!leadId) return Response.json({ error: 'lead_id is required.' }, { status: 400 });
    if (!assignTo) return Response.json({ error: 'assign_to_user_id is required.' }, { status: 400 });

    // Admin can read any lead (RLS); plain client enforces auth.
    const lead = await base44.entities.Lead.get(leadId).catch(() => null);
    if (!lead) return Response.json({ error: 'Lead not found.' }, { status: 404 });

    // Validate the target user exists and is a closer or business owner.
    const target = await base44.entities.User.get(assignTo).catch(() => null);
    if (!target) return Response.json({ error: 'Target user not found.' }, { status: 404 });
    if (!['sales_closer', 'user'].includes(target.role)) {
      return Response.json({ error: 'Leads can only be assigned to Sales Closers or business owners.' }, { status: 400 });
    }

    // Prevent duplicate / no-op ownership: a lead has exactly one owner_user_id.
    // Reassigning to the current owner is a no-op (no duplicate history entry).
    if (lead.owner_user_id === assignTo) {
      return Response.json({ ok: true, lead, assignment: null, unchanged: true, message: 'Lead is already assigned to this closer.' });
    }

    const entry = {
      at: new Date().toISOString(),
      from_user_id: lead.owner_user_id || '',
      to_user_id: assignTo,
      by_user_id: user.id,
      by_name: user.full_name || user.email || user.id,
      reason,
    };

    // Atomic $set + $push avoids the lost-update race of read-modify-write on
    // assignment_history (two concurrent reassignments could clobber each
    // other's audit entry).
    await base44.asServiceRole.entities.Lead.updateMany(
      { id: leadId },
      { $set: { owner_user_id: assignTo }, $push: { assignment_history: entry } }
    );

    const updated = await base44.entities.Lead.get(leadId).catch(() => null);
    if (!updated) {
      return Response.json({ error: 'Lead not found after assignment.' }, { status: 404 });
    }
    if (Array.isArray(updated.assignment_history)) {
      updated.assignment_history = [...updated.assignment_history].sort((a, b) => String(b.at).localeCompare(String(a.at)));
    }
    return Response.json({ ok: true, lead: updated, assignment: entry });
  } catch (error) {
    return Response.json({ error: (error as Error).message || 'Assignment failed.' }, { status: 500 });
  }
}