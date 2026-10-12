import { assertOwner } from '../../shared/fieldSecurity.js';
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { parseCSV, buildHeaderMap } from '../../shared/csvImport.ts';

// Flexible column-name matching so users don't have to match exact headers.
const HEADER_ALIASES = {
  business_name: ['business_name', 'business', 'company', 'businessname', 'company_name'],
  contact_name: ['contact_name', 'contact', 'person', 'decision_maker', 'contactname'],
  phone: ['phone', 'phone_number', 'tel', 'mobile', 'number'],
  email: ['email', 'e_mail', 'email_address', 'e-mail'],
  industry: ['industry', 'vertical'],
  location: ['location', 'city', 'address', 'region'],
  website: ['website', 'url', 'site', 'web'],
  lead_source: ['lead_source', 'source'],
  status: ['status', 'stage', 'pipeline_stage', 'pipeline'],
  estimated_value: ['estimated_value', 'value', 'deal_value', 'est_value'],
  next_follow_up: ['next_follow_up', 'follow_up', 'follow_up_date', 'next_followup'],
  notes: ['notes', 'note', 'comments'],
};

const VALID_STATUSES = new Set([
  'new_lead', 'qualified', 'ready_to_call', 'contacted', 'follow_up',
  'discovery', 'proposal', 'negotiation', 'won', 'lost',
]);

const toDate = (s) => {
  if (!s) return undefined;
  const t = Date.parse(s);
  return isNaN(t) ? undefined : new Date(t).toISOString().slice(0, 10);
};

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
    if (user.role === 'sales_closer') return Response.json({ error: 'Sales Closers cannot import leads.' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const fileUrl = String(body.file_url || '').trim();
    const businessProfileId = String(body.business_profile_id || '').trim();
    if (!fileUrl) return Response.json({ error: 'file_url is required' }, { status: 400 });
    if (!businessProfileId) return Response.json({ error: 'business_profile_id is required' }, { status: 400 });

    const profile = await base44.entities.BusinessProfile.get(businessProfileId).catch(() => null);
    if (!profile) return Response.json({ error: 'Business workspace not found or not accessible.' }, { status: 404 });
    assertOwner(user, profile, 'BusinessProfile');

    const res = await fetch(fileUrl);
    if (!res.ok) return Response.json({ error: 'Could not download the uploaded CSV file.' }, { status: 502 });
    const text = await res.text();
    const rows = parseCSV(text);
    if (rows.length < 2) return Response.json({ error: 'CSV needs a header row plus at least one prospect row.' }, { status: 400 });

    const col = buildHeaderMap(rows[0], HEADER_ALIASES);
    if (col.business_name === undefined) {
      return Response.json({ error: 'CSV must include a business_name column (aliases: company, name, business).' }, { status: 400 });
    }

    const records = [];
    const errors = [];
    let skipped = 0;
    for (let r = 1; r < rows.length; r++) {
      const row = rows[r];
      if (!row || row.every((c) => String(c || '').trim() === '')) { skipped++; continue; }
      const get = (f) => col[f] !== undefined ? String(row[col[f]] || '').trim() : '';
      const businessName = get('business_name');
      if (!businessName) { skipped++; errors.push(`Row ${r + 1}: missing business name.`); continue; }
      let status = get('status') || 'new_lead';
      if (!VALID_STATUSES.has(status)) status = 'new_lead';
      const estVal = get('estimated_value');
      records.push({
        business_profile_id: businessProfileId,
        owner_user_id: user.id,
        business_name: businessName.slice(0, 200),
        contact_name: get('contact_name').slice(0, 200),
        phone: get('phone'),
        email: get('email'),
        industry: get('industry'),
        location: get('location'),
        website: get('website'),
        lead_source: get('lead_source') || 'csv_import',
        status,
        lead_stage: 'new',
        customer_status: status === 'won' ? 'active' : status === 'lost' ? 'inactive' : 'prospect',
        estimated_value: estVal === '' ? 0 : (Number(estVal) || 0),
        next_follow_up: toDate(get('next_follow_up')),
        notes: get('notes'),
        is_sample: false,
      });
      if (records.length >= 500) { errors.push('Reached the 500-row import limit.'); break; }
    }

    let imported = 0;
    if (records.length) {
      const created = await base44.asServiceRole.entities.Lead.bulkCreate(records);
      imported = Array.isArray(created) ? created.length : 0;
    }
    return Response.json({ imported, skipped, errors: errors.slice(0, 20), total: records.length });
  } catch (error) {
    return Response.json({ error: error.message }, { status: error?.status || 500 });
  }
}