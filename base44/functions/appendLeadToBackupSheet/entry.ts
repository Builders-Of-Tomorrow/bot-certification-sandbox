import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import {
  getSheetsToken,
  LEAD_BACKUP_LAST_COLUMN,
  sheetUrl,
} from '../../shared/leadsBackupSheet.ts';

// Appends one lead row to the backup spreadsheet, with idempotency:
// before appending, it reads the Dedup Key column and skips if the key
// already exists — so retries (e.g. from a workflow) never create a
// duplicate row. Admin-only during the verification phase.
//
// Payload: { spreadsheetId, idempotencyKey, lead: { id, business_name,
//   contact_name, email, phone, industry, location, website, lead_source,
//   status, estimated_value, created_date } }
// Clone-only certification quarantine. Request fields cannot enable external writes.
const QUARANTINE_EXTERNAL_WRITES = true;

export default async function(req) {
  if (QUARANTINE_EXTERNAL_WRITES) {
    return Response.json({ error: "External actions are disabled in the certification sandbox.", code: "SANDBOX_EXTERNAL_ACTION_BLOCKED" }, { status: 423 });
  }
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admins only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const spreadsheetId = String(body.spreadsheetId || '').trim();
    const idempotencyKey = String(body.idempotencyKey || '').trim();
    const lead = body.lead || {};
    if (!spreadsheetId) return Response.json({ error: 'spreadsheetId required' }, { status: 400 });
    if (!idempotencyKey) return Response.json({ error: 'idempotencyKey required' }, { status: 400 });

    const token = await getSheetsToken(base44);

    // Dedup check: read the Dedup Key column (A) and skip if the key exists.
    const readRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Leads!A:A`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!readRes.ok) {
      const errText = await readRes.text();
      return Response.json({ error: `Sheets read failed: ${readRes.status} ${errText}` }, { status: 502 });
    }
    const readData = await readRes.json();
    const existingKeys = ((readData.values || []).flat()).map(String);
    // Row 1 is the header — drop it before checking.
    const dataKeys = existingKeys.slice(1);
    if (dataKeys.includes(idempotencyKey)) {
      return Response.json({
        status: 'duplicate_skipped',
        idempotencyKey,
        spreadsheetId,
        url: sheetUrl(spreadsheetId),
      });
    }

    const row = [
      idempotencyKey,
      lead.id || '',
      lead.business_name || '',
      lead.contact_name || '',
      lead.email || '',
      lead.phone || '',
      lead.industry || '',
      lead.location || '',
      lead.website || '',
      lead.lead_source || '',
      lead.status || '',
      lead.estimated_value ?? '',
      lead.created_date || '',
      new Date().toISOString(),
    ];

    const appendRange = `Leads!A:${LEAD_BACKUP_LAST_COLUMN}`;
    const appendRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${appendRange}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values: [row] }),
      }
    );
    if (!appendRes.ok) {
      const errText = await appendRes.text();
      return Response.json({ error: `Sheets append failed: ${appendRes.status} ${errText}` }, { status: 502 });
    }
    const appendData = await appendRes.json();

    return Response.json({
      status: 'appended',
      idempotencyKey,
      spreadsheetId,
      url: sheetUrl(spreadsheetId),
      updatedRange: appendData.updates?.updatedRange,
      updatedRows: appendData.updates?.updatedRows,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}