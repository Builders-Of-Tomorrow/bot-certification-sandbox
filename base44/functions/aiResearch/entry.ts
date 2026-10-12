import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { secrets } from 'base44:runtime';

const RESEARCH_TYPES = [
  'general_web_research', 'company_research', 'competitor_research',
  'market_research', 'lead_research', 'industry_research',
  'news_research', 'website_research', 'seo_research'
];

// Clone-only certification quarantine. Request fields cannot enable external services.
const QUARANTINE_EXTERNAL_SERVICES = true;

export default async function(req) {
  if (QUARANTINE_EXTERNAL_SERVICES) {
    return Response.json({ error: "External services are disabled in the certification sandbox.", code: "SANDBOX_EXTERNAL_SERVICE_BLOCKED" }, { status: 423 });
  }
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    // Sales Closers must not consume admin-paid research credits (Exa API).
    if (user.role === 'sales_closer') return Response.json({ error: 'Sales Closers do not have access to research.' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const { query, research_type = 'general_web_research', max_results } = body;
    if (!query || typeof query !== 'string' || query.trim().length === 0) return Response.json({ error: 'A research query is required.' }, { status: 400 });
    if (query.length > 500) return Response.json({ error: 'Query is too long (max 500 characters).' }, { status: 400 });
    if (!RESEARCH_TYPES.includes(research_type)) return Response.json({ error: 'Unsupported research type.' }, { status: 400 });
    const limit = Math.min(Math.max(parseInt(max_results, 10) || 5, 1), 10);

    const run = await base44.entities.ResearchRun.create({ query: query.trim(), research_type, status: 'in_progress' });
    const apiKey = secrets.get('EXA_API_KEY');
    if (!apiKey) {
      await base44.entities.ResearchRun.update(run.id, { status: 'failed', error: 'Exa API key not configured.', completed_at: new Date().toISOString() });
      await base44.asServiceRole.entities.AuditLog.create({ actor: user.email || user.id, action: 'research_web', tool: 'exa', input_summary: query.trim().slice(0, 200), result: 'failed', error: 'Exa API key not configured', external_id: run.id }).catch(() => {});
      return Response.json({ error: 'Research is not configured. Set EXA_API_KEY in app settings.' }, { status: 503 });
    }

    let searchResp;
    try {
      searchResp = await fetch('https://api.exa.ai/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey },
        body: JSON.stringify({ query: query.trim(), numResults: limit, useAutoprompt: true, contents: { text: { maxCharacters: 1000 }, highlights: { numSentences: 3, numHighlights: 3 } } })
      });
    } catch (e) {
      await base44.entities.ResearchRun.update(run.id, { status: 'failed', error: 'Network error contacting Exa.', completed_at: new Date().toISOString() });
      return Response.json({ error: 'Research provider unreachable.' }, { status: 502 });
    }

    if (!searchResp.ok) {
      await base44.entities.ResearchRun.update(run.id, { status: 'failed', error: 'Exa request failed.', completed_at: new Date().toISOString() });
      return Response.json({ error: 'Research provider returned an error.' }, { status: 502 });
    }

    const data = await searchResp.json().catch(() => ({}));
    const rawResults = Array.isArray(data?.results) ? data.results : [];
    const normalized = rawResults.slice(0, limit).map((r) => {
      const score = typeof r.score === 'number' ? r.score : null;
      const snippet = Array.isArray(r.highlights) && r.highlights.length > 0 ? r.highlights.join(' ').slice(0, 1000) : String(r.text || '').slice(0, 1000);
      return {
        research_run_id: run.id,
        title: String(r.title || '').slice(0, 300),
        url: String(r.url || '').slice(0, 500),
        source: String(r.url || '').slice(0, 200),
        author: String(r.author || '').slice(0, 200),
        published_at: r.publishedDate || null,
        snippet,
        content: String(r.text || '').slice(0, 2000),
        relevance: score,
        confidence: score === null ? 'low' : (score > 0.5 ? 'high' : 'medium')
      };
    });

    if (normalized.length > 0) await base44.entities.ResearchResult.bulkCreate(normalized);
    await base44.entities.ResearchRun.update(run.id, { status: 'completed', completed_at: new Date().toISOString(), summary: normalized.length > 0 ? `${normalized.length} source${normalized.length === 1 ? '' : 's'} reviewed.` : 'No sources found for this query.' });
    await base44.asServiceRole.entities.AuditLog.create({ actor: user.email || user.id, action: 'research_web', tool: 'exa', input_summary: query.trim().slice(0, 200), decision: 'auto_executed', result: 'completed', external_provider: 'exa', external_id: run.id }).catch(() => {});

    return Response.json({
      run_id: run.id,
      research_type,
      query: query.trim(),
      summary: normalized.length > 0 ? `${normalized.length} source${normalized.length === 1 ? '' : 's'} reviewed.` : 'No sources found for this query.',
      results: normalized.map((n) => ({ title: n.title, url: n.url, source: n.source, author: n.author, published_at: n.published_at, snippet: n.snippet, confidence: n.confidence, relevance: n.relevance }))
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}