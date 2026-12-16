import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

/**
 * Public endpoint (no auth) — returns anonymized ProofEntry records for the
 * public /proof wall.
 *
 * ProofEntry RLS restricts reads to the owning workspace and admins, so this
 * reads with the service role. Because the output is world-readable, the
 * payload is a fixed, curated allowlist and NOTHING else:
 *   - outcomeType: a category from a FIXED vocabulary (never caller text)
 *   - revenueAttributed / hoursSaved: numeric totals only
 *   - createdMonth: 'YYYY-MM' (never the exact timestamp)
 *
 * Never returned: description, actual_outcome, evidence, notes, action text
 * (it is written from mission/task titles and can name a client or contact),
 * internal record ids, business/owner identifiers, or exact dates.
 *
 * Excludes any entry where is_sample is true.
 */

// Fixed category vocabulary. The public payload only ever contains one of these
// strings, so no free text — and therefore no business, customer, or deal
// detail — can reach the public wall.
const OUTCOME_CATEGORIES = [
  { label: 'Lead generation', pattern: /lead|prospect|inbound|enquir|inquir/i },
  { label: 'Follow-up', pattern: /follow[- ]?up|nurture|reminder/i },
  { label: 'Outreach', pattern: /outreach|cold|email|called|call|contact|message/i },
  { label: 'Booking', pattern: /book|appoint|schedul|calendar|demo/i },
  { label: 'Pipeline', pattern: /pipeline|deal|quote|proposal|sales|revenue|closed/i },
  { label: 'Customer response', pattern: /repl|respond|review|feedback|inquiry/i },
  { label: 'Reporting', pattern: /report|summary|weekly|digest|analytic/i },
  { label: 'Operations', pattern: /invoice|admin|task|workflow|process|automat|onboard/i },
];

function categorizeOutcome(value: any): string {
  const raw = String(value || '');
  for (const category of OUTCOME_CATEGORIES) {
    if (category.pattern.test(raw)) return category.label;
  }
  return 'Outcome';
}

function createdMonth(value: any): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${date.getUTCFullYear()}-${month}`;
}

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const entries = await base44.asServiceRole.entities.ProofEntry.list('-created_date', 100);

    const publicEntries = (entries || [])
      .filter((e: any) => e.is_sample !== true)
      .map((e: any) => ({
        outcomeType: categorizeOutcome(e.action),
        revenueAttributed: Number(e.revenue_attributed) || 0,
        hoursSaved: Number(e.hours_saved) || 0,
        createdMonth: createdMonth(e.created_date),
      }));

    return Response.json({ entries: publicEntries });
  } catch (error: any) {
    return Response.json({ error: error?.message || 'Failed to load proof entries' }, { status: 500 });
  }
}