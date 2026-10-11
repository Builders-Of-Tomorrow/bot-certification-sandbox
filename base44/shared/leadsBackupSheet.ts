// Shared helpers for the BOT Commander leads-backup Google Sheet.
// Used by createLeadsBackupSheet and appendLeadToBackupSheet so the column
// layout and Sheets-token retrieval stay in one place.

export const LEAD_BACKUP_COLUMNS = [
  "Dedup Key",
  "Lead ID",
  "Business Name",
  "Contact Name",
  "Email",
  "Phone",
  "Industry",
  "Location",
  "Website",
  "Lead Source",
  "Status",
  "Estimated Value",
  "Created Date (BOT)",
  "Backed Up At",
];

// Number of backup columns (A..N). Keep in sync with LEAD_BACKUP_COLUMNS.
export const LEAD_BACKUP_LAST_COLUMN = "N";

export async function getSheetsToken(base44) {
  const { accessToken } = await base44.asServiceRole.connectors.getConnection("googlesheets");
  if (!accessToken) throw new Error("Google Sheets connection not found");
  return accessToken;
}

export function sheetUrl(id) {
  return `https://docs.google.com/spreadsheets/d/${id}/edit`;
}