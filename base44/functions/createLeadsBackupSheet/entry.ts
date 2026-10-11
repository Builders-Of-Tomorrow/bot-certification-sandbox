import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import {
  getSheetsToken,
  LEAD_BACKUP_COLUMNS,
  LEAD_BACKUP_LAST_COLUMN,
  sheetUrl,
} from '../../shared/leadsBackupSheet.ts';

// Creates a fresh, empty backup spreadsheet with a header row on a "Leads"
// sheet. Admin-only. Returns the spreadsheet id, shareable URL, and title.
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

    const token = await getSheetsToken(base44);
    const title = `BOT Commander — Leads Backup (${new Date().toISOString().slice(0, 10)})`;

    const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        properties: { title },
        sheets: [{ properties: { title: 'Leads' } }],
      }),
    });
    if (!createRes.ok) {
      const errText = await createRes.text();
      return Response.json({ error: `Sheets create failed: ${createRes.status} ${errText}` }, { status: 502 });
    }
    const created = await createRes.json();
    const spreadsheetId = created.spreadsheetId;

    // Write the header row.
    const headerRange = `Leads!A1:${LEAD_BACKUP_LAST_COLUMN}1`;
    const headerRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${headerRange}?valueInputOption=RAW`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values: [LEAD_BACKUP_COLUMNS] }),
      }
    );
    if (!headerRes.ok) {
      const errText = await headerRes.text();
      return Response.json({ error: `Header write failed: ${headerRes.status} ${errText}` }, { status: 502 });
    }

    return Response.json({
      spreadsheetId,
      url: sheetUrl(spreadsheetId),
      title,
      columns: LEAD_BACKUP_COLUMNS,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}