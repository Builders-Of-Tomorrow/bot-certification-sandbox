import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

/**
 * Public endpoint (no auth) — returns anonymized ProofEntry records for the
 * public /proof wall. ProofEntry RLS blocks unauthenticated reads, so the
 * service role reads the records and we return ONLY the anonymized fields
 * needed for the wall: outcome type, revenue_attributed, hours_saved, and a
 * short description. No business identifiers, owner info, or raw evidence.
 *
 * Excludes any entry where is_sample is true.
 */
export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const entries = await base44.asServiceRole.entities.ProofEntry.list('-created_date', 100);

    const publicEntries = entries
      .filter((e: any) => e.is_sample !== true)
      .map((e: any) => ({
        id: e.id,
        outcomeType: e.action || 'Outcome',
        revenueAttributed: Number(e.revenue_attributed) || 0,
        hoursSaved: Number(e.hours_saved) || 0,
        description: e.description || e.actual_outcome || '',
        createdDate: e.created_date,
      }));

    return Response.json({ entries: publicEntries });
  } catch (error: any) {
    return Response.json({ error: error?.message || 'Failed to load proof entries' }, { status: 500 });
  }
}