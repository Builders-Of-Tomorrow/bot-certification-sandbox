import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Upload, FileUp, Loader2 } from "lucide-react";

export default function ImportLeadsDialog({ open, onOpenChange, profileId, onImported }) {
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const reset = () => { setFile(null); setResult(null); setError(""); };

  const close = () => { reset(); onOpenChange(false); };

  const handleImport = async () => {
    if (!file || !profileId) return;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      const res = await base44.functions.invoke("importLeadsFromCsv", { file_url, business_profile_id: profileId });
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

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Import prospects from CSV</DialogTitle>
          <DialogDescription>
            Upload a CSV with a header row. Required column: <strong>business_name</strong>. Optional: contact_name, phone, email, industry, location, website, lead_source, status, estimated_value, next_follow_up, notes.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <label className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-white/15 px-4 py-8 text-center cursor-pointer hover:bg-white/5">
            <FileUp className="h-6 w-6 text-gold" />
            <span className="text-sm text-muted-foreground">{file ? file.name : "Choose a CSV file"}</span>
            <input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          </label>
          {error && <p className="text-sm text-red-300">{error}</p>}
          {result && (
            <div className="rounded-lg border border-gold/30 bg-gold/5 p-3 text-sm">
              <p className="font-medium text-gold">Imported {result.imported} prospect{result.imported === 1 ? "" : "s"}.</p>
              {result.skipped > 0 && <p className="text-muted-foreground">Skipped {result.skipped} row(s).</p>}
              {result.errors?.length > 0 && (
                <ul className="mt-1 list-disc pl-4 text-xs text-muted-foreground">
                  {result.errors.map((e, i) => <li key={i}>{e}</li>)}
                </ul>
              )}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={close} disabled={busy}>Close</Button>
            <Button onClick={handleImport} disabled={busy || !file} className="bot-gradient-gold text-black">
              {busy ? <><Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> Importing…</> : <><Upload className="mr-1.5 h-4 w-4" /> Import</>}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}