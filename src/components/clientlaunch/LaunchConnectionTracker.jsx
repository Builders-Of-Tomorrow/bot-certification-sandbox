import React, { useCallback, useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Link2, Plus, AlertCircle } from "lucide-react";

const options = [
  ["not_needed", "Not Needed"], ["needed", "Needed"],
  ["waiting_for_authorization", "Waiting for Authorization"],
  ["connected", "Connected"], ["verification_failed", "Verification Failed"],
  ["verified", "Verified (manual check)"]
];
const empty = {
  service_name: "", purpose: "", required_for_outcome: false, authorizer: "",
  status: "needed", linked_task_id: "", verification_method: "", verification_result: "",
  responsible_owner: "", next_action: "", notes: ""
};
const label = (status) => options.find(([key]) => key === status)?.[1] || status;

export default function LaunchConnectionTracker({ launch, businessProfileId }) {
  const [records, setRecords] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      const [connections, launchTasks] = await Promise.all([
        base44.entities.LaunchConnection.filter({ launch_id: launch.id }, "-created_date", 100),
        base44.entities.LaunchTask.filter({ launch_id: launch.id }, "order", 100)
      ]);
      setRecords(connections || []);
      setTasks(launchTasks || []);
      setError("");
    } catch (_e) {
      setError("Could not load the connection tracker.");
    }
  }, [launch.id]);
  useEffect(() => { load(); }, [load]);
  const set = (key, value) => setForm(previous => ({ ...previous, [key]: value }));
  const open = (record = null) => {
    setEditing(record?.id || "new");
    setForm(record ? { ...empty, ...Object.fromEntries(Object.keys(empty).map(key => [key, record[key] ?? empty[key]])) } : { ...empty });
    setError("");
  };
  const invoke = (payload) => base44.functions.invoke("saveLaunchConnection", {
    ...payload, launch_id: launch.id, business_profile_id: businessProfileId
  });
  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await invoke({ action: editing === "new" ? "create" : "update",
        connection_id: editing === "new" ? undefined : editing, fields: form });
      setEditing(null);
      await load();
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || "Could not save connection.");
    } finally { setBusy(false); }
  };
  const remove = async (record) => {
    if (!window.confirm(`Remove ${record.service_name} from this launch?`)) return;
    setBusy(true);
    try {
      await invoke({ action: "delete", connection_id: record.id });
      await load();
    } catch (err) {
      setError(err?.response?.data?.error || "Could not remove connection.");
    } finally { setBusy(false); }
  };
  const textField = (key, title, multiline = false) => (
    <div>
      <Label htmlFor={`lc-${key}`}>{title}</Label>
      {multiline
        ? <Textarea id={`lc-${key}`} value={form[key]} onChange={e => set(key, e.target.value)} className="mt-1.5" rows={2} />
        : <Input id={`lc-${key}`} value={form[key]} onChange={e => set(key, e.target.value)} className="mt-1.5" />}
    </div>
  );
  return (
    <section className="bot-card space-y-3 p-5" aria-label="Connection Tracker">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-heading text-sm font-semibold"><Link2 className="h-4 w-4 text-gold" />Connection Tracker</h3>
        <Button size="sm" variant="outline" onClick={() => open()} disabled={busy || !!editing}><Plus className="h-4 w-4" /> Add Account</Button>
      </div>
      <p className="text-xs text-muted-foreground">Record only accounts this client needs. Connected means access was granted; Verified requires a recorded manual check. Never enter passwords or tokens here.</p>
      {error && <p role="alert" className="flex gap-2 text-sm text-alert"><AlertCircle className="h-4 w-4" />{error}</p>}
      {!records.length && !editing && <p className="text-sm text-muted-foreground">No accounts listed yet. Confirm what this client uses before adding one.</p>}
      {records.map(record => (
        <div key={record.id} className="rounded-md border border-border p-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="text-foreground">{record.service_name}</strong>
            <span className="rounded-full border border-gold/40 px-2 py-1 text-xs text-gold">{label(record.status)}</span>
          </div>
          <p className="mt-1 text-muted-foreground">{record.purpose || "Purpose needs confirmation"} · {record.required_for_outcome ? "Required for first outcome" : "Optional"}</p>
          <p className="mt-1">Authorization: {record.authorizer || "Needs confirmation"} · BOT owner: {record.responsible_owner || "Unassigned"}</p>
          {record.linked_task_id && <p className="mt-1 text-muted-foreground">Task: {tasks.find(t => t.id === record.linked_task_id)?.title || "Linked task"}</p>}
          {record.verification_result && <p className="mt-1">Check: {record.verification_result}{record.verified_at ? ` · ${new Date(record.verified_at).toLocaleDateString()}` : ""}</p>}
          {record.next_action && <p className="mt-1 text-gold">Next: {record.next_action}</p>}
          <div className="mt-2 flex gap-2"><Button size="sm" variant="outline" onClick={() => open(record)} disabled={busy || !!editing}>Edit</Button><Button size="sm" variant="ghost" onClick={() => remove(record)} disabled={busy || !!editing}>Remove</Button></div>
        </div>
      ))}
      {editing && <form onSubmit={save} className="space-y-3 rounded-md border border-gold/30 p-3">
        <h4 className="font-semibold">{editing === "new" ? "Add Account" : "Edit Account"}</h4>
        <div className="grid gap-3 sm:grid-cols-2">{textField("service_name", "Account or Service *")}{textField("purpose", "Purpose")}{textField("authorizer", "Who Authorizes Access")}{textField("responsible_owner", "BOT Task Owner")}</div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.required_for_outcome} onChange={e => set("required_for_outcome", e.target.checked)} />Required for first outcome</label>
        <div><Label>Status</Label><Select value={form.status} onValueChange={value => set("status", value)}><SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger><SelectContent>{options.map(([key, title]) => <SelectItem key={key} value={key}>{title}</SelectItem>)}</SelectContent></Select></div>
        <div><Label>Related Launch Task</Label><Select value={form.linked_task_id || "none"} onValueChange={value => set("linked_task_id", value === "none" ? "" : value)}><SelectTrigger className="mt-1.5"><SelectValue placeholder="None" /></SelectTrigger><SelectContent><SelectItem value="none">None</SelectItem>{tasks.map(task => <SelectItem key={task.id} value={task.id}>{task.title}</SelectItem>)}</SelectContent></Select></div>
        {(form.status === "verified" || form.status === "verification_failed") && <div className="grid gap-3 sm:grid-cols-2">{textField("verification_method", "How Access Was Checked *")}{textField("verification_result", "Observed Result *", true)}</div>}
        {textField("next_action", "Next Action")}{textField("notes", "Notes", true)}
        <p className="text-xs text-muted-foreground">This records a human check. It does not test an integration automatically.</p>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setEditing(null)} disabled={busy}>Cancel</Button><Button type="submit" disabled={busy || !form.service_name.trim()}>{busy ? "Saving..." : "Save Account"}</Button></div>
      </form>}
    </section>
  );
}
