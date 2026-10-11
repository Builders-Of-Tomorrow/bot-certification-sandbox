import React, { useState } from "react";
import DashboardCard from "@/components/bot/DashboardCard";
import { base44 } from "@/api/base44Client";
import { money, pct } from "@/lib/bot-utils";
import { ShieldCheck, Check, X, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

export default function ApprovalCenterCard({ approvals, onDecided, loading = false, dataError = null }) {
  const pending = approvals.filter((a) => a.status === "pending");
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");

  const decide = async (approval, decision) => {
    setBusy(approval.id);
    setError("");
    try {
      const res = await base44.functions.invoke("decideApproval", {
        approval_id: approval.id,
        decision,
      });
      if (res?.data?.error) throw new Error(res.data.error);
      onDecided?.();
    } catch (e) {
      setError(e?.response?.data?.error || e?.message || "Could not record decision.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <DashboardCard
      eyebrow="Owner decisions"
      title="Approval Center"
      icon={ShieldCheck}
      loading={loading}
      error={error || dataError || null}
      empty={pending.length === 0}
      emptyTitle="No decisions waiting"
      emptyDescription="BOT has no sensitive mission or action waiting for your permission."
      summary={
        <div className="flex items-end gap-2">
          <span className="font-heading text-2xl font-bold text-gold">{pending.length}</span>
          <span className="pb-1 text-xs text-muted-foreground">pending approval{pending.length === 1 ? "" : "s"}</span>
        </div>
      }
      action={
        <Link
          to="/approvals"
          className="inline-flex min-h-[44px] items-center gap-1 rounded px-1 text-[11px] font-medium text-gold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
        >
          Open all <ArrowRight className="h-3 w-3" />
        </Link>
      }
    >
      <ul className="space-y-3">
        {pending.slice(0, 4).map((a) => (
          <li key={a.id} className="rounded-md border border-white/10 bg-white/5 p-3">
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 text-sm font-medium text-foreground">{a.title || "Approval needed"}</p>
              <span className="shrink-0 rounded border border-gold/30 bg-gold/10 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-gold">
                {a.risk_level || "medium"} risk
              </span>
            </div>
            {a.reason && (
              <p className="mt-1.5 text-xs text-muted-foreground">
                <span className="text-foreground">Why:</span> {a.reason}
              </p>
            )}
            <p className="mt-1 text-xs text-muted-foreground">
              <span className="text-foreground">Impact:</span> {money(a.estimated_value)} value · {money(a.estimated_cost)} cost · {pct(a.confidence)} confidence
            </p>
            {a.recommended_action && (
              <p className="mt-1 text-xs text-muted-foreground">
                <span className="text-gold">Required action:</span> {a.recommended_action}
              </p>
            )}
            <div className="mt-2.5 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy === a.id}
                onClick={() => decide(a, "approved")}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-gold bg-gold px-3 py-2 text-xs font-semibold text-black transition-colors hover:bg-gold-soft disabled:opacity-50"
              >
                <Check className="h-3.5 w-3.5" />
                {busy === a.id ? "Approving…" : "Approve"}
              </button>
              <button
                type="button"
                disabled={busy === a.id}
                onClick={() => decide(a, "rejected")}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-red-500/30 bg-transparent px-3 py-2 text-xs font-semibold text-red-300 transition-colors hover:bg-red-500/10 disabled:opacity-50"
              >
                <X className="h-3.5 w-3.5" />
                Reject
              </button>
            </div>
          </li>
        ))}
      </ul>
    </DashboardCard>
  );
}