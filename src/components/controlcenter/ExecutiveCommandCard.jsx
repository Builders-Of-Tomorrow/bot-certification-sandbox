import React from "react";
import { Link } from "react-router-dom";
import DashboardCard from "@/components/bot/DashboardCard";
import RadialGauge from "@/components/controlcenter/RadialGauge";
import { Command } from "lucide-react";
import { money } from "@/lib/bot-utils";

export default function ExecutiveCommandCard({
  loading,
  error,
  trustAvg,
  trustCount,
  pendingApprovals,
  topOpps,
  recentProof,
  netValue,
  monthProofCount,
}) {
  const healthScore =
    trustCount > 0
      ? Math.max(0, Math.min(100, trustAvg - pendingApprovals.length * 5))
      : null;

  const priorities = [
    ...pendingApprovals.slice(0, 2).map((a) => ({
      id: `approval-${a.id}`,
      label: a.title || a.action || "Approval needed",
      meta: "Pending approval",
      to: "/approvals",
      tone: "amber",
    })),
    ...topOpps.slice(0, 2).map((o) => ({
      id: `opportunity-${o.id}`,
      label: o.title || "Opportunity",
      meta:
        Number(o.estimated_revenue_impact || 0) > 0
          ? `${money(o.estimated_revenue_impact)} impact`
          : "Ranked opportunity",
      to: "/opportunities",
      tone: "gold",
    })),
  ].slice(0, 3);

  return (
    <DashboardCard
      eyebrow="Executive"
      title="Executive Command"
      icon={Command}
      to="/mission-control"
      loading={loading}
      error={error}
      empty={!loading && !error && priorities.length === 0 && recentProof.length === 0}
      emptyTitle="No priorities right now"
      emptyDescription="BOT will surface top priorities and verified business movements here."
      summary={
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <RadialGauge value={healthScore} label="Business health" />

          <div className="min-w-0 flex-1">
            <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              Verified net value this month
            </p>
            {monthProofCount > 0 ? (
              <>
                <p className="mt-1 font-heading text-2xl font-bold text-white">{money(netValue)}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Based on {monthProofCount} Proof Ledger entr{monthProofCount === 1 ? "y" : "ies"}.
                </p>
              </>
            ) : (
              <>
                <p className="mt-1 font-heading text-lg font-semibold text-muted-foreground">Not available yet</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  No verified Proof Ledger entries this month.
                </p>
              </>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Top priorities</p>
          <ul className="mt-2 space-y-2">
            {priorities.map((p) => (
              <li key={p.id}>
                <Link
                  to={p.to}
                  className="group flex min-h-[44px] items-center gap-2 rounded-md border border-gold/10 bg-black/25 px-2.5 py-2 transition-colors hover:border-gold/30 hover:bg-gold/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
                >
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                      p.tone === "amber" ? "bg-amber-300" : "bg-gold"
                    }`}
                  />
                  <span className="min-w-0 flex-1 truncate text-sm text-foreground">{p.label}</span>
                  <span className="shrink-0 text-[11px] text-muted-foreground">{p.meta}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {recentProof.length > 0 && (
          <div className="border-t border-gold/10 pt-3">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Recent verified activity</p>
            <ul className="mt-2 space-y-1.5">
              {recentProof.slice(0, 2).map((p) => (
                <li key={p.id} className="flex items-center gap-2 text-sm">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-success/70" />
                  <span className="truncate text-muted-foreground">{p.action || "Verified outcome"}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </DashboardCard>
  );
}
