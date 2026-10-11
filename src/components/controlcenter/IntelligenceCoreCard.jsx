import React from "react";
import { Link } from "react-router-dom";
import { BrainCircuit, Cog, Sparkles, Target, TrendingUp, Users } from "lucide-react";

const PILLARS = [
  { label: "Strategy", to: "/report", icon: Target, position: "cc-node-top" },
  { label: "People", to: "/pipeline", icon: Users, position: "cc-node-left" },
  { label: "Growth", to: "/opportunities", icon: TrendingUp, position: "cc-node-right" },
  { label: "Automation", to: "/trust", icon: Cog, position: "cc-node-bottom-left" },
  { label: "Impact", to: "/proof", icon: Sparkles, position: "cc-node-bottom-right" },
];

export default function IntelligenceCoreCard({
  loading,
  error,
  trustAvg,
  trustCount = 0,
  activeMissions,
  opportunities,
  profile,
}) {
  const twinState = !profile ? "Missing" : profile.last_scan_at ? "Scan recorded" : "Ready";
  const trustValue = trustCount > 0 ? `${trustAvg}%` : "Not set";
  const operatingState = error ? "Limited" : !profile || trustCount === 0 ? "Attention" : "Operational";

  return (
    <section className="cc-core-panel cc-depth-card bot-card overflow-hidden" aria-label="BOT Intelligence Core">
      <header className="border-b border-gold/15 px-4 py-3 text-center sm:px-5">
        <p className="text-[10px] uppercase tracking-[0.24em] text-gold">BOT Intelligence Core</p>
        <h2 className="mt-1 font-heading text-lg font-bold tracking-tight text-white">BUSINESS OPERATING SYSTEM</h2>
        <div className="mt-2 flex items-center justify-center gap-2">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              operatingState === "Operational"
                ? "bg-success"
                : operatingState === "Limited"
                ? "bg-alert"
                : "bg-amber-300"
            }`}
          />
          <span className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground">
            {operatingState}
          </span>
        </div>
      </header>

      <div className="cc-core-stage">
        <div className="cc-core-nebula" aria-hidden="true" />
        <div className="cc-core-grid" aria-hidden="true" />
        <div className="cc-core-axis cc-core-axis-horizontal" aria-hidden="true" />
        <div className="cc-core-axis cc-core-axis-vertical" aria-hidden="true" />
        <div className="cc-core-sweep" aria-hidden="true" />
        <div className="cc-core-ring cc-core-ring-0" aria-hidden="true" />
        <div className="cc-core-ring cc-core-ring-1" aria-hidden="true" />
        <div className="cc-core-ring cc-core-ring-2" aria-hidden="true" />
        <div className="cc-core-ring cc-core-ring-3" aria-hidden="true" />
        <div className="cc-core-satellites" aria-hidden="true">
          <span /><span /><span /><span /><span /><span /><span /><span />
        </div>

        {PILLARS.map(({ label, to, icon: Icon, position }) => (
          <Link
            key={label}
            to={to}
            className={`cc-orbit-node ${position}`}
            aria-label={`Open ${label}`}
          >
            <Icon className="h-4 w-4" />
            <span>{label}</span>
          </Link>
        ))}

        <Link to="/business-twin" className="cc-core-center" aria-label="Open Business Twin">
          <span className="cc-core-center-aura" aria-hidden="true" />
          <BrainCircuit className="relative z-10 h-7 w-7 text-gold sm:h-8 sm:w-8" />
          <span className="relative z-10 mt-1 font-heading text-3xl font-bold tracking-tight text-white sm:text-4xl">BOT</span>
          <span className="relative z-10 text-[9px] uppercase tracking-[0.2em] text-gold">Intelligence</span>
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-px border-t border-gold/15 bg-gold/10 sm:grid-cols-4">
        <CoreMetric label="Trust" value={loading ? "—" : error ? "Limited" : trustValue} />
        <CoreMetric label="Active Missions" value={loading ? "—" : activeMissions.length} />
        <CoreMetric label="Opportunities" value={loading ? "—" : opportunities.length} />
        <CoreMetric label="Business Twin" value={loading ? "—" : twinState} />
      </div>
    </section>
  );
}

function CoreMetric({ label, value }) {
  return (
    <div className="cc-core-metric bg-black/80 px-3 py-3 text-center">
      <p className="font-heading text-sm font-bold text-gold sm:text-base">{value}</p>
      <p className="mt-0.5 text-[9px] uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
    </div>
  );
}
