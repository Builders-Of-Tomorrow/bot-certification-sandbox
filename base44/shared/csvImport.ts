// Shared CSV parsing utilities for backend import functions.
// Plain module — no Deno.serve. Imported by functions that parse uploaded CSV files.

export const norm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');

// Build a mapping from canonical field names to column indices, using alias lists.
// `aliases` is an object: { canonicalField: [alias1, alias2, ...] }
export function buildHeaderMap(headers, aliases) {
  const map = {};
  for (const field of Object.keys(aliases)) {
    for (let i = 0; i < headers.length; i++) {
      if (map[field] !== undefined) continue;
      if (aliases[field].includes(norm(headers[i]))) map[field] = i;
    }
  }
  return map;
}

// RFC-4180-ish CSV parser: handles quoted fields, escaped quotes, commas/newlines inside quotes.
export function parseCSV(text) {
  text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const rows = [];
  let row = [], field = '', inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += c;
    } else {
      if (c === '"') inQuotes = true;
      else if (c === ',') { row.push(field); field = ''; }
      else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
      else field += c;
    }
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}