import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useClient } from "@/lib/ClientContext";
import { Button } from "@/components/ui/button";

export default function AutomationTestPanel() {
  const { selectedProfileId } = useClient();
  const { user } = useAuth();
  return user?.role === "admin" && selectedProfileId ? <TestPanel key={selectedProfileId} profileId={selectedProfileId} /> : null;
}
function TestPanel({ profileId }) {
  const cache = useQueryClient();
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [task, setTask] = useState(null);
  const key = ["client-scoped", profileId, "automation-test-runs"];
  const history = useQuery({
    queryKey: key,
    queryFn: () => base44.entities.AutomationTestRun.filter({ business_profile_id: profileId }, "-created_date", 20),
    refetchInterval: busy ? 2000 : false
  });
  async function run() {
    if (locked.current) return;
    locked.current = true; setBusy(true); setMessage(""); setTask(null);
    try {
      const response = await base44.functions.invoke("runInquiryAutomationTest", { business_profile_id: profileId });
      if (!response.data?.ok) throw new Error("Test did not return a verified result.");
      setMessage("Passed: sample task saved and read back. Open the task below to inspect it.");
    } catch (error) {
      setMessage(error.response?.data?.error || error.message || "Test could not finish. Refresh history before trying again.");
    } finally {
      await cache.invalidateQueries({ queryKey: key });
      locked.current = false; setBusy(false);
    }
  }
  async function inspect(id) {
    setTask(null);
    try {
      const saved = await base44.entities.Task.get(id);
      if (saved.business_profile_id !== profileId || saved.is_sample !== true) throw new Error("Task does not belong to this test workspace.");
      setTask(saved);
    } catch { setMessage("Could not read this test task. It may have been removed or access may have changed."); }
  }
  return <section className="bot-card p-5 space-y-4" aria-labelledby="automation-test-title">
    <div><p className="text-xs text-gold uppercase tracking-wider">Automation testing · admin only</p>
      <h2 id="automation-test-title" className="text-xl font-semibold mt-1">Inquiry follow-up test</h2></div>
    <p className="text-sm text-muted-foreground">Trigger: Run sample inquiry. Action: save a sample follow-up task due tomorrow. Verification: read the saved task back from BOT.</p>
    <p className="text-sm text-muted-foreground">This creates labelled sample records in the current app database. It does not submit your public website form, send messages, or enable a live inquiry trigger. Paused sales workflows remain paused.</p>
    <div className="flex flex-wrap gap-3">
      <Button className="min-h-11" disabled={busy || history.isLoading || !!history.error} onClick={run}>{busy ? "Running test…" : "Run sample inquiry"}</Button>
      <Button className="min-h-11" variant="outline" disabled={busy} onClick={() => history.refetch()}>Refresh results</Button>
    </div>
    {message && <p role="status" className="text-sm">{message}</p>}
    <h3 className="font-semibold">Recent test runs</h3>
    {history.isLoading && <p>Loading test history…</p>}
    {history.error && <p role="alert">Test history is unavailable. Refresh results to try again.</p>}
    {!history.isLoading && !history.error && !history.data?.length && <p className="text-sm text-muted-foreground">No tests have been run in this workspace.</p>}
    {(history.data || []).map(item => <div key={item.id} className="rounded-lg border border-white/10 p-3 space-y-2">
      <p className="font-medium capitalize">{item.status === "running" ? "Unconfirmed — refresh to check" : item.status}</p>
      <p className="text-xs text-muted-foreground">{item.created_date ? new Date(item.created_date).toLocaleString() : ""}</p>
      <p className="text-sm">{item.message}</p>
      {item.task_id && <Button variant="outline" className="min-h-11" onClick={() => inspect(item.task_id)}>Inspect saved test task</Button>}
    </div>)}
    {task && <div className="rounded-lg border border-gold/30 p-4 space-y-2" role="status">
      <h3 className="font-semibold">{task.title}</h3>
      <p className="text-sm whitespace-pre-wrap break-words">{task.description}</p>
      <p className="text-sm">Status: {task.status} · Due: {task.due_date} · Sample: Yes</p>
    </div>}
  </section>;
}
