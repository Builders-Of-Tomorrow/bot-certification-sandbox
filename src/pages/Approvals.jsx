import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { getActiveBusinessProfile } from "@/lib/workspace";
import PageHeader from "@/components/bot/PageHeader";
import StatTile from "@/components/bot/StatTile";
import StatusBadge, { toneForStatus } from "@/components/bot/StatusBadge";
import EmptyState from "@/components/bot/EmptyState";
import { Button } from "@/components/ui/button";
import { money, pct } from "@/lib/bot-utils";
import { CheckCircle2, Check, X, Eye, Clock, Play } from "lucide-react";

export default function Approvals() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [approvals, setApprovals] = useState([]);
  const [busy, setBusy] = useState(null);
  const [expanded, setExpanded] = useState(null);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      const p = await getActiveBusinessProfile();
      setProfile(p);
      if (!p) return setApprovals([]);
      const rows = await base44.entities.Approval.filter({ business_profile_id: p.id, is_sample: false }, "-created_date", 100);
      setApprovals(rows || []);
    } catch (e) {
      setError(e?.message || "Could not load approvals.");
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const decide = async (approval, decision) => {
    setBusy(approval.id); setError("");
    try {
      const res = await base44.functions.invoke("decideApproval", { approval_id: approval.id, decision });
      if (res?.data?.error) throw new Error(res.data.error);
      await load();
    } catch (e) {
      setError(e?.response?.data?.error || e?.message || "Could not record decision.");
    } finally { setBusy(null); }
  };

  const approveAndExecute = async (approval) => {
    setBusy(approval.id); setError("");
    try {
      const decision = await base44.functions.invoke("decideApproval", {
        approval_id: approval.id,
        decision: "approved",
      });
      if (decision?.data?.error) throw new Error(decision.data.error);
      if (decision?.data?.ok !== true ||
          decision?.data?.approval?.id !== approval.id ||
          decision?.data?.approval?.status !== "approved") {
        throw new Error("Approval was not confirmed. Reload and review its current status.");
      }
      const res = await base44.functions.invoke("executeTask", { approval_id: approval.id });
      if (res?.data?.error) throw new Error(res.data.error);
    } catch (e) {
      setError(e?.response?.data?.error || e?.message || "The approved action could not execute.");
    } finally {
      await load();
      setBusy(null);
    }
  };

  if (loading) return <div className="flex h-64 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-gold" /></div>;

  const pending = approvals.filter((a) => a.status === "pending");
  const decided = approvals.filter((a) => a.status !== "pending");

  return (
    <div className="bot-approvals min-w-0 space-y-6">
      <PageHeader eyebrow="Approval Center" title="Your decisions" subtitle="BOT routes sensitive missions and executable actions here before anything consequential happens." />
      {error && <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}

      <div className="bot-approval-stats grid min-w-0 grid-cols-1 gap-3 min-[480px]:grid-cols-3">
        <StatTile label="Pending" value={pending.length} icon={Clock} accent={pending.length > 0} />
        <StatTile label="Approved" value={decided.filter((a) => a.status === "approved").length} icon={Check} />
        <StatTile label="Rejected" value={decided.filter((a) => a.status === "rejected").length} icon={X} />
      </div>

      {pending.length ? (
        <div className="space-y-4">
          {pending.map((a) => {
            const executableTask = !!a.task_id;
            return (
              <div key={a.id} className="bot-approval-card bot-card min-w-0 p-4 animate-fade-in sm:p-5">
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-heading text-base font-semibold tracking-tight [overflow-wrap:anywhere]">{a.title}</h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">{executableTask ? "Executable task approval" : "Mission approval"}{a.agent ? ` · ${a.agent}` : ""}</p>
                  </div>
                  <StatusBadge tone={toneForStatus(a.risk_level)} className="max-w-[40%] shrink-0 [overflow-wrap:anywhere]">{a.risk_level} risk</StatusBadge>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="min-w-0 overflow-hidden rounded-lg bg-white/5 p-3"><p className="text-[10px] uppercase tracking-wider text-muted-foreground">BOT recommends</p><p className="mt-1 text-sm [overflow-wrap:anywhere]">{a.recommended_action || a.proposed_action || a.description || "—"}</p></div>
                  <div className="min-w-0 overflow-hidden rounded-lg bg-white/5 p-3"><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Why</p><p className="mt-1 text-sm [overflow-wrap:anywhere] text-muted-foreground">{a.reason || a.description || "—"}</p></div>
                  <div className="min-w-0 overflow-hidden rounded-lg bg-white/5 p-3"><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Expected value</p><p className="mt-1 text-sm [overflow-wrap:anywhere] text-muted-foreground">{money(a.estimated_value)} value · {money(a.estimated_cost)} cost</p></div>
                  <div className="min-w-0 overflow-hidden rounded-lg bg-white/5 p-3"><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Confidence · rollback</p><p className="mt-1 text-sm [overflow-wrap:anywhere] text-muted-foreground">{pct(a.confidence)} · {a.rollback_plan || "Stop the action before further execution."}</p></div>
                </div>

                {expanded === a.id && <div className="mt-3 [overflow-wrap:anywhere] rounded-lg border border-white/10 p-3 text-xs text-muted-foreground"><span className="font-medium text-foreground">Evidence / execution payload:</span> {a.evidence || "No additional evidence recorded."}</div>}

                <div className="bot-approval-actions mt-4 flex flex-wrap gap-2">
                  {executableTask ? (
                    <Button size="sm" disabled={busy === a.id} onClick={() => approveAndExecute(a)} className="bot-gradient-gold text-black"><Play className="mr-1.5 h-3.5 w-3.5" />{busy === a.id ? "Executing…" : "Approve & execute"}</Button>
                  ) : (
                    <Button size="sm" disabled={busy === a.id} onClick={() => decide(a, "approved")} className="bot-gradient-gold text-black"><Check className="mr-1.5 h-3.5 w-3.5" />Approve mission</Button>
                  )}
                  <Button variant="outline" size="sm" disabled={busy === a.id} onClick={() => decide(a, "rejected")} className="border-red-500/30 text-red-300"><X className="mr-1.5 h-3.5 w-3.5" />Reject</Button>
                  <Button variant="outline" size="sm" onClick={() => setExpanded(expanded === a.id ? null : a.id)}><Eye className="mr-1.5 h-3.5 w-3.5" />Evidence</Button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState icon={CheckCircle2} title="No approvals waiting" description="BOT has no sensitive mission or action waiting for your permission." />
      )}

      {decided.length > 0 && (
        <div className="bot-card p-5">
          <h3 className="font-heading text-sm font-semibold">Recent decisions</h3>
          <div className="mt-3 space-y-2">
            {decided.slice(0, 8).map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-3 border-b border-white/5 py-2 last:border-0">
                <p className="min-w-0 flex-1 truncate text-sm">{a.title}</p>
                <StatusBadge className="shrink-0" tone={toneForStatus(a.status)}>{a.status}</StatusBadge>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}