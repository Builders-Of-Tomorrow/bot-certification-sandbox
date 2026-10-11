import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';

// Reassignment-aware activity history for a closer's lead.
//
// Policy (enforced here, not just in RLS):
//   - The caller must own the lead (or be admin) — RLS on Lead.get enforces
//     this. A closer cannot pull activity for a lead they do not own, so
//     other closers' leads and their notes are never exposed.
//   - All Conversation records linked to this lead are fetched via the
//     service role so a newly assigned closer can see the prior closer's
//     activity *summaries* (the shared timeline).
//   - Private fields — Conversation.notes and Conversation.transcript — are
//     stripped from any conversation the caller did NOT record. Only the
//     closer who created a conversation sees its private notes; everyone else
//     who now owns the lead sees only the shared summary + outcome.
//   - Lead.notes is shared running context (visible to the current owner).
//   - assignment_history and stage_history are returned in full so the new
//     closer sees who owned the lead before and how the stage progressed.
//
// This keeps a single activity timeline (the Conversation entity) and avoids
// duplicating it in contact_history or a separate log.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const leadId = String(body.lead_id || '').trim();
    if (!leadId) return Response.json({ error: 'lead_id is required.' }, { status: 400 });

    // RLS: a closer only loads their own lead; admin can load any. This is the
    // ownership gate — a closer cannot read activity for a lead they do not own.
    const lead = await base44.entities.Lead.get(leadId).catch(() => null);
    if (!lead) return Response.json({ error: 'Lead not found or not authorized.' }, { status: 404 });

    // Service role: read every conversation linked to this lead regardless of
    // which closer recorded it, so the newly assigned closer inherits the
    // shared activity timeline.
    const allConvos = await base44.asServiceRole.entities.Conversation.filter(
      { lead_id: leadId }, '-occurred_at', 200
    );

    const conversations = (allConvos || []).map((c) => {
      const mine = c.created_by_id === user.id || user.role === 'admin';
      if (mine) return c;
      // Strip private fields for conversations the caller did not record.
      const { notes, transcript, ...shared } = c;
      return shared;
    });

    // Newest-first for display, regardless of storage order (audit entries are
    // appended via $push, so sort descending by timestamp on read).
    const sortDesc = (arr: any[] | undefined) => Array.isArray(arr)
      ? [...arr].sort((a, b) => String(b.at).localeCompare(String(a.at)))
      : [];
    return Response.json({
      ok: true,
      lead,
      conversations,
      assignment_history: sortDesc(lead.assignment_history),
      stage_history: sortDesc(lead.stage_history),
    });
  } catch (error) {
    return Response.json({ error: (error as Error).message || 'Could not load activity.' }, { status: 500 });
  }
}