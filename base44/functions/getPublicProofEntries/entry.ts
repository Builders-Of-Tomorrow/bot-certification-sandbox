import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

/**
 * Public endpoint (no auth) — returns ProofEntry records that an admin has
 * explicitly published to the public /proof wall.
 *
 * ProofEntry RLS blocks unauthenticated reads, so the service role reads the
 * records, but ONLY those where public_display === true (an admin opt-in;
 * the field is admin-write-only). Sample, test and simulation records are
 * excluded. Only the wall's display fields are returned — no owner info,
 * business identifiers, or raw evidence.
 */
export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const entries = await base44.asServiceRole.entities.ProofEntry.filter(
      { public_display: true },
      '-created_date',
      100
    );

    const publicEntries = entries
      .filter((e: any) => e.is_sample !== true && e.source !== 'test' && e.source !== 'simulation')
      .map((e: any) => ({
        id: e.id,
        outcomeType: e.action || 'Outcome',
        revenueAttributed: Number(e.revenue_attributed) || 0,
        hoursSaved: Number(e.hours_saved) || 0,
        description: String(e.description || e.actual_outcome || '').slice(0, 500),
        createdDate: e.created_date,
      }));

    return Response.json({ entries: publicEntries });
  } catch (error: any) {
    return Response.json({ error: error?.message || 'Failed to load proof entries' }, { status: 500 });
  }
}