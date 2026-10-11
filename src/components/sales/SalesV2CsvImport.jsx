import React, { useState, useRef, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import { Upload, FileUp, Loader2, Download, AlertCircle, CheckCircle2 } from "lucide-react";

const TEMPLATE_COLUMNS = ["business_name", "phone", "industry", "contact_name", "email", "location", "website", "notes"];
const REQUIRED_COLUMNS = ["business_name", "phone", "industry"];

const HEADER_ALIASES = {
  business_name: ["business_name", "business", "company", "businessname", "company_name"],
  contact_name: ["contact_name", "contact", "person", "decision_maker", "contactname"],
  phone: ["phone", "phone_number", "tel", "mobile", "number"],
  email: ["email", "e_mail", "email_address", "e-mail"],
  industry: ["industry", "vertical"],
  location: ["location", "city", "address", "region"],
  website: ["website", "url", "site", "web"],
  notes: ["notes", "note", "comments"],
};

const norm = (s) => String(s || "").trim().toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, "");

function buildHeaderMap(headers) {
  const map = {};
  for (const field of Object.keys(HEADER_ALIASES)) {
    for (let i = 0; i < headers.length; i++) {
      if (map[field] !== undefined) continue;
      if (HEADER_ALIASES[field].includes(norm(headers[i]))) map[field] = i;
    }
  }
  return map;
}

function parseCSV(text) {
  text = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const rows = [];
  let row = [], field = "", inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += c;
    } else {
      if (c === '"') inQuotes = true;
      else if (c === ",") { row.push(field); field = ""; }
      else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
      else field += c;
    }
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows;
}

function downloadTemplate() {
  const csv = TEMPLATE_COLUMNS.join(",") + "\n" + ",".repeat(TEMPLATE_COLUMNS.length - 1) + "\n";
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "sales-v2-import-template.csv";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function SalesV2CsvImport({ onImported }) {
  const { user } = useAuth();
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState([]);
  const [colMap, setColMap] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef(null);

  const reset = () => {
    setFileName(""); setRows([]); setColMap({});
    setError(""); setResult(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const handleFile = useCallback(async (file) => {
    if (!file) return;
    setError(""); setResult(null); setFileName(file.name);
    try {
      const text = await file.text();
      const parsed = parseCSV(text);
      if (parsed.length < 2) {
        setError("CSV needs a header row plus at least one prospect row.");
        setRows([]); setColMap({});
        return;
      }
      const map = buildHeaderMap(parsed[0]);
      const missing = REQUIRED_COLUMNS.filter((c) => map[c] === undefined);
      if (missing.length) {
        setError(`Missing required column(s): ${missing.join(", ")}.`);
        setRows([]); setColMap({});
        return;
      }
      setColMap(map);
      setRows(parsed.slice(1).filter((r) => r.some((c) => String(c || "").trim() !== "")));
    } catch {
      setError("Could not read the CSV file.");
      setRows([]); setColMap({});
    }
  }, []);

  const onDrop = useCallback((e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const onDragOver = useCallback((e) => { e.preventDefault(); setDragging(true); }, []);
  const onDragLeave = useCallback(() => setDragging(false), []);

  const onSelectFile = (e) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  const handleImport = async () => {
    if (!rows.length || busy) return;
    setBusy(true); setError(""); setResult(null);
    try {
      const mappedRows = rows.map((row) => ({
        business_name: getVal(row, "business_name"),
        phone: getVal(row, "phone"),
        industry: getVal(row, "industry"),
        contact_name: getVal(row, "contact_name"),
        email: getVal(row, "email"),
        location: getVal(row, "location"),
        website: getVal(row, "website"),
        notes: getVal(row, "notes"),
      }));
      const res = await base44.functions.invoke("importSalesV2Leads", { rows: mappedRows, user_id: user?.id });
      const data = res.data;
      if (data?.error) throw new Error(data.error);
      setResult(data);
      if (onImported) onImported();
    } catch (e) {
      setError(e?.message || "Import failed.");
    } finally {
      setBusy(false);
    }
  };

  const getVal = (row, field) => colMap[field] !== undefined ? String(row[colMap[field]] || "").trim() : "";

  return (
    <div className="bot-card p-4 sm:p-5">
      <div className="mb-3 flex items-center gap-2">
        <Upload className="h-4 w-4 text-gold" />
        <h3 className="font-heading text-sm font-semibold text-foreground">Import prospects from CSV</h3>
      </div>

      <div className="mb-4 rounded-md border border-gold/30 bg-gold/5 px-3 py-2.5">
        <p className="text-xs text-gold">
          <span className="font-semibold">Required columns:</span>{" "}
          <span className="font-mono">business_name</span>,{" "}
          <span className="font-mono">phone</span>,{" "}
          <span className="font-mono">industry</span>
        </p>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Optional: contact_name, email, location, website, notes
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label
          onDrop={onDrop}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          className={`flex flex-1 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed px-4 py-6 text-center transition-colors ${
            dragging ? "border-gold bg-gold/10" : "border-white/15 hover:bg-white/5"
          }`}
        >
          <FileUp className="h-5 w-5 text-gold" />
          <span className="text-xs text-muted-foreground">
            {fileName || "Drop a CSV here or click to browse"}
          </span>
          <input ref={inputRef} type="file" accept=".csv,text/csv" className="hidden" onChange={onSelectFile} />
        </label>
        <button
          onClick={downloadTemplate}
          className="inline-flex items-center gap-1.5 self-start rounded-md border border-gold/30 px-3 py-2 text-xs text-gold transition-colors hover:bg-gold/10 sm:self-center"
        >
          <Download className="h-3.5 w-3.5" />
          Download sample template
        </button>
      </div>

      {error && (
        <div className="mt-3 flex items-start gap-2 rounded-md border border-red-500/30 bg-red-500/5 p-2.5 text-xs text-red-300">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {rows.length > 0 && !result && (
        <div className="mt-4">
          <p className="mb-2 text-xs text-muted-foreground">
            {rows.length} row{rows.length === 1 ? "" : "s"} ready to import. Review below before confirming.
          </p>
          <div className="max-h-64 overflow-auto rounded-md border border-border bot-scrollbar">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-card">
                <tr className="border-b border-border">
                  {TEMPLATE_COLUMNS.map((h) => (
                    <th key={h} className={`px-2 py-1.5 font-mono text-[10px] uppercase tracking-wider whitespace-nowrap ${
                      REQUIRED_COLUMNS.includes(h) ? "text-gold" : "text-muted-foreground"
                    }`}>
                      {h}{REQUIRED_COLUMNS.includes(h) ? " *" : ""}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr key={i} className="border-b border-border/50">
                    {TEMPLATE_COLUMNS.map((h) => (
                      <td key={h} className="px-2 py-1.5 text-foreground/90 whitespace-nowrap">{getVal(row, h) || "—"}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex items-center justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={reset} disabled={busy}>Cancel</Button>
            <Button size="sm" onClick={handleImport} disabled={busy} className="bot-gradient-gold text-black">
              {busy ? <><Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> Importing…</> : <><Upload className="mr-1.5 h-3.5 w-3.5" /> Confirm import ({rows.length})</>}
            </Button>
          </div>
        </div>
      )}

      {result && (
        <div className="mt-4 rounded-md border border-gold/30 bg-gold/5 p-3 text-sm">
          <div className="flex items-center gap-2 text-gold">
            <CheckCircle2 className="h-4 w-4" />
            <span className="font-medium">Imported {result.created} lead{result.created === 1 ? "" : "s"}.</span>
          </div>
          {result.skipped > 0 && <p className="mt-1 text-xs text-muted-foreground">Skipped {result.skipped} row(s).</p>}
          {Object.keys(result.duplicates || {}).length > 0 && (
            <ul className="mt-1.5 list-disc pl-4 text-xs text-muted-foreground">
              {Object.entries(result.duplicates).map(([row, id]) => <li key={row}>Row {row}: duplicate of existing lead ({id.slice(-8)}).</li>)}
            </ul>
          )}
          {Object.keys(result.errors || {}).length > 0 && (
            <ul className="mt-1.5 list-disc pl-4 text-xs text-muted-foreground">
              {Object.entries(result.errors).map(([row, msg]) => <li key={row}>Row {row}: {msg}</li>)}
            </ul>
          )}
          <Button variant="ghost" size="sm" className="mt-2" onClick={reset}>Import another file</Button>
        </div>
      )}
    </div>
  );
}