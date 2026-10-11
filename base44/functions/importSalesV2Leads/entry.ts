import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

const REQUIRED_FIELDS = ['business_name', 'phone', 'industry'];
const ALL_FIELDS = ['business_name', 'phone', 'industry', 'contact_name', 'email', 'location', 'website', 'notes'];

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    // Only admins and sales closers can import V2 leads.
    if (user.role !== 'admin' && user.role !== 'sales_closer') {
      return Response.json({ error: 'Only admins and sales closers can import V2 leads.' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const rows = Array.isArray(body.rows) ? body.rows : [];
    const requestedUserId = String(body.user_id || '').trim();

    if (rows.length === 0) return Response.json({ error: 'No rows provided.' }, { status: 400 });

    // Admins can import on behalf of another user; closers can only import for themselves.
    const ownerId = user.role === 'admin' && requestedUserId ? requestedUserId : user.id;

    const errors = {};
    const duplicates = {};
    let skipped = 0;
    const validRows = [];

    // First pass: validate and collect valid rows.
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i] || {};
      const rowNum = i + 1;

      // Skip blank rows (all recognized fields empty).
      const isBlank = ALL_FIELDS.every((f) => !String(row[f] || '').trim());
      if (isBlank) { skipped++; continue; }

      const businessName = String(row.business_name || '').trim();
      const phone = String(row.phone || '').trim();
      const industry = String(row.industry || '').trim();

      // Validate required fields.
      const missing = [];
      if (!businessName) missing.push('business_name');
      if (!phone) missing.push('phone');
      if (!industry) missing.push('industry');
      if (missing.length) {
        errors[rowNum] = `Missing required field(s): ${missing.join(', ')}.`;
        skipped++;
        continue;
      }

      validRows.push({ rowNum, row, businessName, phone, industry });

      if (validRows.length >= 500) {
        skipped += (rows.length - i);
        errors[rowNum] = 'Reached the 500-row import limit.';
        break;
      }
    }

    // Batch dedup: fetch existing leads matching any valid row's phone.
    const dedupMap = new Map(); // "phone_lower|business_name_lower" → existing lead id
    if (validRows.length) {
      const phones = [...new Set(validRows.map(r => r.phone))];
      const existing = await base44.asServiceRole.entities.SalesV2Lead.filter(
        { phone: { $in: phones } },
        { limit: 500, fields: ['id', 'phone', 'business_name'] }
      );
      const existingItems = existing.items || existing;
      for (const lead of existingItems) {
        const key = `${String(lead.phone || '').toLowerCase()}|${String(lead.business_name || '').toLowerCase()}`;
        if (!dedupMap.has(key)) dedupMap.set(key, lead.id);
      }
    }

    // Second pass: check duplicates and build records.
    const records = [];
    for (const vr of validRows) {
      const key = `${vr.phone.toLowerCase()}|${vr.businessName.toLowerCase()}`;
      const existingId = dedupMap.get(key);
      if (existingId) {
        duplicates[vr.rowNum] = existingId;
        skipped++;
        continue;
      }

      records.push({
        business_name: vr.businessName.slice(0, 200),
        contact_name: String(vr.row.contact_name || '').trim().slice(0, 200),
        phone: vr.phone,
        email: String(vr.row.email || '').trim(),
        industry: vr.industry,
        location: String(vr.row.location || '').trim(),
        website: String(vr.row.website || '').trim(),
        notes: String(vr.row.notes || '').trim(),
        owner_user_id: ownerId,
        v2_key: crypto.randomUUID(),
        stage: 'assigned',
        lead_source: 'csv_import',
        priority: 'unscored',
        estimated_value: 0,
        assignment_history: [{ at: new Date().toISOString(), from_user_id: '', to_user_id: ownerId, by_user_id: user.id, reason: 'CSV import' }],
        stage_history: [],
      });
    }

    let created = 0;
    if (records.length) {
      const result = await base44.asServiceRole.entities.SalesV2Lead.bulkCreate(records);
      const createdLeads = Array.isArray(result) ? result : [];
      created = createdLeads.length;

      // Create intake log and stage audit for each new lead.
      const now = new Date().toISOString();
      const intakeLogs = createdLeads.map((lead) => ({
        lead_id: lead.id,
        created_by_user_id: user.id,
        created_at: now,
      }));
      const stageAudits = createdLeads.map((lead) => ({
        lead_id: lead.id,
        from_stage: '',
        to_stage: 'assigned',
        changed_by_user_id: user.id,
        reason: 'CSV import',
        changed_at: now,
      }));
      if (intakeLogs.length) {
        await base44.asServiceRole.entities.SalesV2IntakeLog.bulkCreate(intakeLogs);
      }
      if (stageAudits.length) {
        await base44.asServiceRole.entities.SalesV2StageAudit.bulkCreate(stageAudits);
      }
    }

    return Response.json({ created, skipped, errors, duplicates });
  } catch (error) {
    return Response.json({ error: error.message }, { status: error?.status || 500 });
  }
}