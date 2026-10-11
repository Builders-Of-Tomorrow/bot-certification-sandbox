import React from "react";
import { Link } from "react-router-dom";
import DashboardCard from "@/components/bot/DashboardCard";
import {
  Activity,
  AlertTriangle,
  BrainCircuit,
  Database,
  PauseCircle,
  ShieldCheck,
} from "lucide-react";

function healthTone(status) {
  return status === "Operational" ? "green" : status === "Unavailable" ? "red" : "amber";
}

export default function SystemHealthCard({
  loading,
  error,
  failedMissions,
  pendingApprovals,
  trust,
  profile,
}) {
  const hasProfile = !!profile;
  const hasTrust = trust.length > 0;
  const automationPaused = !!profile?.automation_paused;
  const scanRunning = !!profile?.scan_running;

  let status = "Operational";
  if (error && !hasProfile) status = "Unavailable";
  else if (error) status = "Limited";
  else if (!hasProfile || !hasTrust || failedMissions.length > 0 || automationPaused) status = "Attention";

  const checks = [
    {
      label: "Workspace data",
      value: error ? "Limited" : hasProfile ? "Available" : "Unavailable",
      icon: Database,
      tone: error || !hasProfile ? "amber" : "green",
    },
    {
      label: "Business Twin",
      value: hasProfile ? (profile.last_scan_at ? "Scan recorded" : "Ready") : "Missing",
      icon: BrainCircuit,
      tone: hasProfile ? "green" : "amber",
    },
    {
      label: "Trust controls",
      value: hasTrust ? `${trust.length} profiles` : "Missing",
      icon: ShieldCheck,
      tone: hasTrust ? "green" : "amber",
    },
    {
      label: "Automation",
      value: !hasProfile ? "Unavailable" : automationPaused ? "Paused" : "Enabled",
      icon: PauseCircle,
      tone: !hasProfile || automationPaused ? "amber" : "green",
    },
    {
      label: "Failed missions",
      value: failedMissions.length ? String(failedMissions.length) : "None",
      icon: AlertTriangle,
      tone: failedMissions.length ? "red" : "green",
    },
    {
      label: "Owner decisions",
      value: pendingApprovals.length ? String(pendingApprovals.length) : "None waiting",
      icon: ShieldCheck,
      tone: pendingApprovals.length ? "amber" : "green",
    },
  ];

  return (
    <DashboardCard
      eyebrow="Operations"
      title="System Health"
      icon={Activity}
      to="/safety"
      loading={loading}
      error={null}
      status={status}
      statusTone={healthTone(status)}
      summary={
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className={`font-heading text-2xl font-bold ${
              status === "Operational"
                ? "text-success"
                : status === "Unavailable"
                ? "text-alert"
                : "text-amber-300"
            }`}>
              {status}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Evidence-based status only — no synthetic uptime or security percentage.
            </p>
          </div>
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              status === "Operational"
                ? "bg-success"
                : status === "Unavailable"
                ? "bg-alert"
                : "bg-amber-300"
            }`}
          />
        </div>
      }
    >
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {checks.map(({ label, value, icon: Icon, tone }) => (
            <div key={label} className="rounded-md border border-gold/12 bg-black/35 p-2.5">
              <div className="flex items-center gap-2">
                <Icon
                  className={`h-3.5 w-3.5 ${
                    tone === "green" ? "text-success" : tone === "red" ? "text-alert" : "text-amber-300"
                  }`}
                />
                <span className="text-[9px] uppercase tracking-wider text-muted-foreground">{label}</span>
              </div>
              <p className="mt-1.5 font-heading text-sm font-semibold text-foreground">{value}</p>
            </div>
          ))}
        </div>

        {scanRunning && (
          <div className="rounded-md border border-gold/20 bg-gold/5 px-3 py-2 text-xs text-muted-foreground">
            Business Twin scan is currently marked as running.
          </div>
        )}

        <Link
          to="/safety"
          className="inline-flex min-h-[44px] items-center text-xs font-medium text-gold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
        >
          Open Safety Center
        </Link>
      </div>
    </DashboardCard>
  );
}
