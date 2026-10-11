import React, { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import DashboardCard from "@/components/bot/DashboardCard";
import { base44 } from "@/api/base44Client";
import { ArrowRight, Radar, Rocket, ShieldAlert } from "lucide-react";
import { money } from "@/lib/bot-utils";

function toneForPriority(value) {
  if (value === "critical") return "text-alert border-alert/30 bg-alert/5";
  if (value === "high") return "text-amber-300 border-amber-300/25 bg-amber-300/5";
  return "text-gold border-gold/20 bg-gold/5";
}

export default function OpportunityRadarCard({ loading, error, opps, onMissionStarted }) {
  const navigate = useNavigate();
  const [launching, setLaunching] = useState(null);
  const [launchError, setLaunchError] = useState("");

  const ranked = useMemo(
    () => [...opps].sort((a, b) => Number(b.opportunity_score || 0) - Number(a.opportunity_score || 0)),
    [opps]
  );
  const actionable = ranked.filter((o) => ["new", "reviewed"].includes(o.status));
  const visible = actionable.slice(0, 4);
  const totalPotential = actionable.reduce((sum, o) => sum + Number(o.estimated_revenue_impact || 0), 0);
  const topOpp = visible[0] || null;

  const launch = async (opportunity) => {
    setLaunching(opportunity.id);
    setLaunchError("");
    try {
      const res = await base44.functions.invoke("createMissionFromOpportunity", {
        opportunity_id: opportunity.id,
      });
      if (res?.data?.error) throw new Error(res.data.error);
      onMissionStarted?.();
      navigate("/missions");
    } catch (e) {
      setLaunchError(e?.response?.data?.error || e?.message || "Could not start the mission workflow.");
    } finally {
      setLaunching(null);
    }
  };

  return (
    <DashboardCard
      eyebrow="Discovery"
      title="Opportunity Radar"
      icon={Radar}
      to="/opportunities"
      loading={loading}
      error={error}
      empty={!loading && !error && actionable.length === 0}
      emptyTitle="No actionable opportunities"
      emptyDescription="Run Opportunity Radar to discover and rank new opportunities."
      summary={
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-heading text-2xl font-bold text-gold">{actionable.length}</p>
            <p className="text-xs text-muted-foreground">Actionable opportunities</p>
          </div>
          <div className="text-right">
            <p className="font-heading text-base font-semibold text-foreground">
              {totalPotential > 0 ? money(totalPotential) : "Not available"}
            </p>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Estimated potential</p>
          </div>
        </div>
      }
    >
      <div className="space-y-3">
        {launchError && (
          <div className="flex items-start gap-2 rounded-md border border-alert/25 bg-alert/5 px-3 py-2 text-xs text-alert">
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{launchError}</span>
          </div>
        )}

        <ol className="space-y-2.5">
          {visible.map((o, index) => {
            const score = Math.max(0, Math.min(100, Number(o.opportunity_score || 0)));
            const isTop = o.id === topOpp?.id;
            const alreadyLaunched =
              o.status === "mission_created" ||
              (o.mission_status && o.mission_status !== "none");
            const priority = o.urgency || o.risk_level || "medium";

            return (
              <li
                key={o.id}
                className={`rounded-md border p-3 transition-colors ${
                  isTop
                    ? "border-gold/45 bg-gold/[0.07] shadow-[0_0_24px_-18px_rgba(255,215,0,.9)]"
                    : "border-gold/12 bg-black/25"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-gold/25 bg-black/45 font-heading text-xs font-bold text-gold">
                    {index + 1}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to="/opportunities"
                        className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
                      >
                        {o.title || "Opportunity"}
                      </Link>
                      <span className={`rounded border px-1.5 py-0.5 text-[9px] uppercase tracking-wider ${toneForPriority(priority)}`}>
                        {priority}
                      </span>
                      <span className="rounded border border-white/10 bg-white/[0.03] px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-muted-foreground">
                        {o.status || "new"}
                      </span>
                    </div>

                    <div className="mt-2">
                      <div className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
                        <span>Opportunity score</span>
                        <span className="font-heading font-semibold text-gold">{Math.round(score)}/100</span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-gold/70 to-[#FFD700]"
                          style={{ width: `${score}%` }}
                          aria-hidden="true"
                        />
                      </div>
                    </div>

                    <div className="mt-2 grid gap-1.5 text-xs">
                      <p className="text-muted-foreground">
                        <span className="text-foreground">Impact: </span>
                        {Number(o.estimated_revenue_impact || 0) > 0
                          ? money(o.estimated_revenue_impact)
                          : "Not estimated"}
                      </p>
                      {o.priority_reason && (
                        <p className="text-muted-foreground">
                          <span className="text-foreground">Why now: </span>{o.priority_reason}
                        </p>
                      )}
                      {o.recommended_action && (
                        <p className="text-muted-foreground">
                          <span className="text-gold">Next: </span>{o.recommended_action}
                        </p>
                      )}
                    </div>
                  </div>

                  {!alreadyLaunched ? (
                    <button
                      type="button"
                      disabled={launching === o.id}
                      onClick={() => launch(o)}
                      title="Start mission workflow using the existing approval and trust safeguards"
                      aria-label={`Start mission for ${o.title || "opportunity"}`}
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-gold/40 bg-gold/10 text-gold transition-colors hover:bg-gold/20 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
                    >
                      {launching === o.id ? (
                        <span className="h-4 w-4 animate-spin rounded-full border border-gold/40 border-t-gold" />
                      ) : (
                        <Rocket className="h-4 w-4" />
                      )}
                    </button>
                  ) : (
                    <span className="shrink-0 rounded border border-success/20 bg-success/5 px-2 py-1 text-[9px] uppercase tracking-wider text-success">
                      Mission created
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ol>

        <div className="border-t border-gold/10 pt-2">
          <Link
            to="/opportunities"
            className="inline-flex min-h-[44px] items-center gap-1 text-[11px] font-medium text-gold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
          >
            Review all opportunities <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>
    </DashboardCard>
  );
}
