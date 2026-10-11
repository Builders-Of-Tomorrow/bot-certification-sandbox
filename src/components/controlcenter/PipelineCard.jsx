import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import DashboardCard from "@/components/bot/DashboardCard";
import { Users } from "lucide-react";
import { money } from "@/lib/bot-utils";
import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  ResponsiveContainer,
  XAxis,
} from "recharts";

const ACTIVE_STAGES = ["new_lead", "qualified", "ready_to_call", "contacted", "follow_up", "discovery", "proposal", "negotiation"];
const QUALIFIED_STAGES = ["qualified", "ready_to_call", "discovery", "proposal", "negotiation"];
const LATE_STAGES = ["proposal", "negotiation"];

function Metric({ value, label, tone = "default" }) {
  const color = tone === "green" ? "text-success" : tone === "gold" ? "text-gold" : "text-foreground";
  return (
    <div className="rounded-md border border-gold/10 bg-black/25 p-2.5 text-center">
      <p className={`font-heading text-xl font-bold ${color}`}>{value}</p>
      <p className="mt-0.5 text-[9px] uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
    </div>
  );
}

export default function PipelineCard({ loading, error, leads }) {
  const active = leads.filter((lead) => ACTIVE_STAGES.includes(lead.status));
  const qualified = leads.filter((lead) => QUALIFIED_STAGES.includes(lead.status));
  const lateStage = leads.filter((lead) => LATE_STAGES.includes(lead.status));
  const won = leads.filter((lead) => lead.status === "won");

  const activeValue = active.reduce((sum, lead) => sum + Number(lead.estimated_value || 0), 0);
  const lateStageValue = lateStage.reduce((sum, lead) => sum + Number(lead.estimated_value || 0), 0);
  const wonEstimatedValue = won.reduce((sum, lead) => sum + Number(lead.estimated_value || 0), 0);

  const stageData = useMemo(() => {
    const counts = {
      New: leads.filter((lead) => ["new_lead", "ready_to_call"].includes(lead.status)).length,
      Contact: leads.filter((lead) => ["contacted", "follow_up"].includes(lead.status)).length,
      Discover: leads.filter((lead) => ["qualified", "discovery"].includes(lead.status)).length,
      Proposal: leads.filter((lead) => lead.status === "proposal").length,
      Negotiate: leads.filter((lead) => lead.status === "negotiation").length,
      Won: won.length,
    };

    return Object.entries(counts).map(([name, value], index) => ({
      name,
      value,
      fill:
        name === "Won"
          ? "hsl(var(--success))"
          : index >= 3
          ? "#FFD700"
          : "#E6C76A",
    }));
  }, [leads, won.length]);

  const topDeals = [...active]
    .filter((lead) => Number(lead.estimated_value || 0) > 0)
    .sort((a, b) => Number(b.estimated_value || 0) - Number(a.estimated_value || 0))
    .slice(0, 3);

  return (
    <DashboardCard
      eyebrow="Sales"
      title="Pipeline"
      icon={Users}
      to="/pipeline"
      loading={loading}
      error={error}
      empty={!loading && !error && leads.length === 0}
      emptyTitle="No prospects yet"
      emptyDescription="Add prospects or import leads to populate the pipeline."
      summary={
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Metric value={active.length} label="Active" />
          <Metric value={qualified.length} label="Qualified" />
          <Metric value={lateStage.length} label="Proposal / Neg." tone="gold" />
          <Metric value={won.length} label="Won" tone="green" />
        </div>
      }
    >
      <div className="space-y-4">
        <div
          className="h-[156px] w-full"
          role="img"
          aria-label={`Sales pipeline stages: ${stageData.map((stage) => `${stage.name} ${stage.value}`).join(", ")}.`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stageData} margin={{ top: 18, right: 2, left: 2, bottom: 0 }}>
              <XAxis
                dataKey="name"
                axisLine={false}
                tickLine={false}
                interval={0}
                tick={{ fill: "rgba(255,255,255,0.55)", fontSize: 8 }}
              />
              <Bar dataKey="value" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                {stageData.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
                <LabelList
                  dataKey="value"
                  position="top"
                  fill="rgba(255,255,255,0.8)"
                  fontSize={9}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div className="rounded-md border border-gold/10 bg-black/25 p-2.5">
            <p className="font-heading text-sm font-semibold text-foreground">{money(activeValue)}</p>
            <p className="mt-0.5 text-[9px] uppercase tracking-wider text-muted-foreground">Active est. value</p>
          </div>
          <div className="rounded-md border border-gold/15 bg-gold/5 p-2.5">
            <p className="font-heading text-sm font-semibold text-gold">{money(lateStageValue)}</p>
            <p className="mt-0.5 text-[9px] uppercase tracking-wider text-muted-foreground">Proposal / neg. est.</p>
          </div>
          <div className="rounded-md border border-success/15 bg-success/5 p-2.5">
            <p className="font-heading text-sm font-semibold text-success">{money(wonEstimatedValue)}</p>
            <p className="mt-0.5 text-[9px] uppercase tracking-wider text-muted-foreground">Won estimated value</p>
          </div>
        </div>

        {topDeals.length > 0 && (
          <div className="border-t border-gold/10 pt-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Highest-value active prospects</p>
              <Link to="/pipeline" className="text-[10px] font-medium text-gold hover:underline">
                Open pipeline
              </Link>
            </div>
            <ul className="mt-2 space-y-1.5">
              {topDeals.map((lead) => (
                <li key={lead.id}>
                  <Link
                    to={`/leads/${lead.id}`}
                    className="flex min-h-[44px] items-center gap-2 rounded-md border border-transparent bg-black/25 px-2.5 py-2 hover:border-gold/20 hover:bg-gold/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{lead.business_name || lead.contact_name || "Prospect"}</p>
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        {String(lead.status || "new_lead").replace(/_/g, " ")}
                      </p>
                    </div>
                    <span className="shrink-0 font-heading text-xs font-semibold text-gold">
                      {money(lead.estimated_value)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </DashboardCard>
  );
}
