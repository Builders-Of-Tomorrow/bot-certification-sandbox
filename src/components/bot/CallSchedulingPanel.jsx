import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useClient } from "@/lib/ClientContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import ResponsiveSelect from "@/components/ui/responsive-select";

export default function CallSchedulingPanel() {
  const { user } = useAuth();
  const { selectedProfileId } = useClient();
  return user?.role === "admin" && selectedProfileId ? <CallPanel key={selectedProfileId} profileId={selectedProfileId} /> : null;
}
function CallPanel({ profileId }) {
  const cache = useQueryClient();
  const lock = useRef(false);
  const pendingTask = useRef(null);
  const [leadId, setLeadId] = useState("");
  const [start, setStart] = useState("");
  const [duration, setDuration] = useState("30");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const key = ["client-scoped", profileId, "call-scheduling"];
  const leads = useQuery({ queryKey: [...key, "leads"], queryFn: () => base44.entities.Lead.filter({ business_profile_id: profileId }, "-updated_date", 200) });
  const tasks = useQuery({ queryKey: [...key, "tasks"], queryFn: () => base44.entities.Task.filter({ business_profile_id: profileId, category: "sales" }, "-created_date", 100) });
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  async function sync(id) {
    const response = await base44.functions.invoke("scheduleCallTask", { business_profile_id: profileId, task_id: id });
    if (!response.data?.ok) throw new Error("Calendar did not confirm the call.");
    return response.data;
  }
  async function schedule(event) {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true; setBusy(true); setMessage("");
    try {
      if (!pendingTask.current) {
        const lead = leads.data?.find(item => item.id === leadId);
        const date = new Date(start);
        if (!lead || !Number.isFinite(date.getTime()) || date.getTime() <= Date.now()) throw new Error("Choose a prospect and a future call time.");
        const task = await base44.entities.Task.create({
          business_profile_id: profileId, linked_lead_id: lead.id,
          title: "Call " + (lead.business_name || lead.contact_name || "prospect"),
          description: "Scheduled from Automation Center. Record the conversation on the linked lead after the call.",
          status: "todo", priority: "medium", category: "sales", source: "manual",
          is_sample: !!lead.is_sample, due_date: start.slice(0, 10),
          calendar_start: date.toISOString(), calendar_end: new Date(date.getTime() + Number(duration) * 60000).toISOString(),
          calendar_sync_status: "pending"
        });
        pendingTask.current = task.id;
      }
      await sync(pendingTask.current);
      pendingTask.current = null; setStart(""); setMessage("Call task saved and Google Calendar event confirmed. A 15-minute popup reminder is set on the connected calendar.");
    } catch (error) {
      setMessage(error.response?.data?.error || error.message || "Scheduling was not confirmed. Check the tasks below before retrying.");
    } finally { await cache.invalidateQueries({ queryKey: key }); lock.current = false; setBusy(false); }
  }
  async function retry(id) {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    try { await sync(id); if (pendingTask.current === id) pendingTask.current = null; setMessage("Calendar event confirmed for the existing task."); }
    catch (error) { setMessage(error.response?.data?.error || error.message); }
    finally { await cache.invalidateQueries({ queryKey: key }); lock.current = false; setBusy(false); }
  }
  return <section className="bot-card p-5 space-y-4">
    <div><p className="text-xs uppercase text-gold">Connected call scheduling</p><h2 className="text-xl font-semibold mt-1">BOT task + Google Calendar</h2></div>
    <p className="text-sm text-muted-foreground">Schedule an internal call reminder on the Google account connected to BOT. No customer invitations are sent. Nathan's calendar and task access are not connected by this action.</p>
    <form onSubmit={schedule} className="space-y-3">
      <label htmlFor="call-lead" className="block text-sm">Prospect (up to 200 recently updated leads)</label>
      <ResponsiveSelect id="call-lead" value={leadId} onChange={setLeadId} options={(leads.data || []).map(lead => ({ value: lead.id, label: (lead.is_sample ? "[TEST] " : "") + (lead.business_name || lead.contact_name || lead.id) }))} title="Choose prospect" placeholder="Choose prospect" disabled={busy || !!pendingTask.current} />
      <label htmlFor="call-start" className="block text-sm">Start time · {timeZone}</label>
      <Input id="call-start" type="datetime-local" required value={start} onChange={e => setStart(e.target.value)} disabled={busy || !!pendingTask.current} />
      <label htmlFor="call-duration" className="block text-sm">Duration</label>
      <ResponsiveSelect id="call-duration" value={duration} onChange={setDuration} options={[15,30,45,60].map(value => ({value:String(value),label:value + " minutes"}))} title="Call duration" disabled={busy || !!pendingTask.current} />
      <Button type="submit" disabled={busy || leads.isLoading || !!leads.error || !leadId} className="min-h-11">{busy ? "Saving…" : pendingTask.current ? "Retry existing call" : "Save call task and calendar event"}</Button>
    </form>
    {leads.error && <p role="alert">Could not load prospects. Refresh the page.</p>}
    {message && <p role="status" className="text-sm">{message}</p>}
    <div className="flex items-center justify-between gap-3"><h3 className="font-semibold">Recent scheduled call tasks</h3><Button variant="outline" disabled={busy} onClick={() => tasks.refetch()}>Refresh</Button></div>
    {tasks.error && <p role="alert">Could not load call history.</p>}
    {(tasks.data || []).filter(task => task.calendar_sync_status).map(task => <article key={task.id} className="rounded-lg border border-white/10 p-3 space-y-2">
      <p className="font-medium">{task.title}</p>
      <p className="text-sm">{task.calendar_start ? new Date(task.calendar_start).toLocaleString() : "Time not set"} · {task.calendar_sync_status === "synced" ? "Calendar confirmed at last sync" : "Calendar needs confirmation"}</p>
      {task.calendar_error && <p className="text-sm">{task.calendar_error}</p>}
      {task.calendar_event_url?.startsWith("https://www.google.com/calendar/") && <a className="text-gold underline block min-h-11" href={task.calendar_event_url} target="_blank" rel="noreferrer">Open calendar event</a>}
      {task.calendar_sync_status !== "synced" && <Button variant="outline" disabled={busy} onClick={() => retry(task.id)}>Retry this task</Button>}
    </article>)}
    <p className="text-xs text-muted-foreground">Change or cancel a confirmed appointment in Google Calendar. Calendar edits and deletions do not yet update BOT automatically. Call outcomes and invoice creation remain separate steps.</p>
  </section>;
}
