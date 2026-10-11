import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2 } from "lucide-react";

const RESULT_OPTIONS = [
  ["passed", "Passed"],
  ["failed", "Failed"],
  ["not_completed", "Not Completed"],
];

export default function LaunchTestResultForm({ step, previousResult, launch, businessProfileId, tasks, connections, onSaved, onCancel }) {
  const [form, setForm] = useState(() => ({
    what_was_tested: previousResult?.what_was_tested || step?.label || "",
    expected_result: previousResult?.expected_result || step?.expected_result || "",
    result: "not_completed",
    actual_result: "",
    evidence_link: "",
    issue_discovered: previousResult?.issue_discovered || "",
    next_action: previousResult?.next_action || "",
    task_id: previousResult?.task_id || "",
    connection_id: previousResult?.connection_id || "",
  }));
  const [fileUri, setFileUri] = useState("");
  const [fileName, setFileName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      setFileUri(file_uri);
      setFileName(file.name);
    } catch (err) {
      setError(err);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await base44.functions.invoke("recordLaunchTestResult", {
        action: "record",
        business_profile_id: businessProfileId,
        fields: {
          ...form,
          launch_id: launch.id,
          checklist_id: step?.checklist_id || null,
          step_id: step?.id || null,
          supersedes_id: previousResult?.id || null,
          evidence_file_uri: fileUri || null,
          evidence_file_name: fileName || null,
        },
      });
      onSaved();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-md border border-gold/30 p-3">
      <h4 className="font-semibold text-sm">{previousResult ? "Retest — record a new result" : "Record test result"}</h4>
      <div>
        <Label htmlFor="lt-what">What was tested *</Label>
        <Input id="lt-what" value={form.what_was_tested} onChange={(e) => set("what_was_tested", e.target.value)} className="mt-1.5" required />
      </div>
      <div>
        <Label htmlFor="lt-exp">Expected result *</Label>
        <Textarea id="lt-exp" value={form.expected_result} onChange={(e) => set("expected_result", e.target.value)} className="mt-1.5" rows={2} />
      </div>
      <div>
        <Label>Result *</Label>
        <Select value={form.result} onValueChange={(v) => set("result", v)}>
          <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
          <SelectContent>{RESULT_OPTIONS.map(([k, t]) => <SelectItem key={k} value={k}>{t}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div>
        <Label htmlFor="lt-actual">Actual result</Label>
        <Textarea id="lt-actual" value={form.actual_result} onChange={(e) => set("actual_result", e.target.value)} className="mt-1.5" rows={2} />
      </div>
      <div>
        <Label htmlFor="lt-file">Evidence (private upload — no sensitive customer details)</Label>
        <input id="lt-file" type="file" onChange={handleFile} className="mt-1.5 block w-full text-xs text-muted-foreground" />
        {uploading && <p className="mt-1 flex items-center gap-1 text-xs text-gold"><Loader2 className="h-3 w-3 animate-spin" /> Uploading…</p>}
        {fileName && !uploading && <p className="mt-1 text-xs text-muted-foreground">Attached: {fileName}</p>}
      </div>
      <div>
        <Label htmlFor="lt-link">Evidence link (URL)</Label>
        <Input id="lt-link" value={form.evidence_link} onChange={(e) => set("evidence_link", e.target.value)} className="mt-1.5" placeholder="https://…" />
      </div>
      <div>
        <Label htmlFor="lt-issue">Issue discovered</Label>
        <Textarea id="lt-issue" value={form.issue_discovered} onChange={(e) => set("issue_discovered", e.target.value)} className="mt-1.5" rows={2} />
      </div>
      <div>
        <Label htmlFor="lt-next">Next action</Label>
        <Input id="lt-next" value={form.next_action} onChange={(e) => set("next_action", e.target.value)} className="mt-1.5" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label>Related task</Label>
          <Select value={form.task_id || "none"} onValueChange={(v) => set("task_id", v === "none" ? "" : v)}>
            <SelectTrigger className="mt-1.5"><SelectValue placeholder="None" /></SelectTrigger>
            <SelectContent><SelectItem value="none">None</SelectItem>{tasks.map((t) => <SelectItem key={t.id} value={t.id}>{t.title}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div>
          <Label>Related connection</Label>
          <Select value={form.connection_id || "none"} onValueChange={(v) => set("connection_id", v === "none" ? "" : v)}>
            <SelectTrigger className="mt-1.5"><SelectValue placeholder="None" /></SelectTrigger>
            <SelectContent><SelectItem value="none">None</SelectItem>{connections.map((c) => <SelectItem key={c.id} value={c.id}>{c.service_name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>
      {error && <p role="alert" className="text-xs text-alert">Could not save the result. Try again.</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={saving}>Cancel</Button>
        <Button type="submit" disabled={saving || uploading || !form.what_was_tested.trim() || !form.expected_result.trim() || (form.result !== "not_completed" && !form.actual_result.trim()) || (form.result === "passed" && !form.evidence_link.trim() && !fileUri)}>{saving ? "Saving…" : "Save result"}</Button>
      </div>
    </form>
  );
}