import React from "react";
import { Link } from "react-router-dom";
import DashboardCard from "@/components/bot/DashboardCard";
import {
  Brain,
  BriefcaseBusiness,
  Boxes,
  Crosshair,
  Goal,
  ShieldCheck,
} from "lucide-react";

function arrayCount(value) {
  return Array.isArray(value) ? value.length : 0;
}

function formatDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleString();
}

export default function BusinessTwinCard({ loading, error, profile }) {
  const serviceCount = arrayCount(profile?.services) || arrayCount(profile?.products_services);
  const productCount = arrayCount(profile?.products);
  const competitorCount = arrayCount(profile?.competitors);
  const goalCount = arrayCount(profile?.goals_list);
  const lastScan = formatDate(profile?.last_scan_at);
  const synced = !!lastScan;

  const nodes = [
    { label: "Services", value: serviceCount, icon: BriefcaseBusiness, className: "left-2 top-4 sm:left-4" },
    { label: "Products", value: productCount, icon: Boxes, className: "right-2 top-4 sm:right-4" },
    { label: "Competitors", value: competitorCount, icon: Crosshair, className: "bottom-4 left-2 sm:left-4" },
    { label: "Goals", value: goalCount, icon: Goal, className: "bottom-4 right-2 sm:right-4" },
  ];

  return (
    <DashboardCard
      eyebrow="Intelligence"
      title="Business Twin"
      icon={Brain}
      to="/business-twin"
      loading={loading}
      error={error}
      empty={!loading && !error && !profile}
      emptyTitle="No Business Twin"
      emptyDescription="Set up your business to create the Business Twin."
      summary={
        <div className="flex flex-wrap items-center gap-2">
          <span className={`h-2 w-2 rounded-full ${synced ? "bg-success" : profile ? "bg-amber-300" : "bg-muted-foreground"}`} />
          <span className="text-sm text-muted-foreground">
            {synced ? "Scan data available" : profile ? "Twin ready — no scan timestamp yet" : "Not available"}
          </span>
          <span className="ml-auto min-w-0 truncate text-sm font-medium text-foreground">
            {profile?.business_name || "—"}
          </span>
        </div>
      }
    >
      <div className="space-y-3">
        <div className="relative min-h-[230px] overflow-hidden rounded-md border border-gold/15 bg-black/35">
          <svg
            className="absolute inset-0 h-full w-full text-gold/20"
            viewBox="0 0 400 230"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <line x1="200" y1="115" x2="70" y2="45" stroke="currentColor" strokeWidth="1" strokeDasharray="4 5" />
            <line x1="200" y1="115" x2="330" y2="45" stroke="currentColor" strokeWidth="1" strokeDasharray="4 5" />
            <line x1="200" y1="115" x2="70" y2="185" stroke="currentColor" strokeWidth="1" strokeDasharray="4 5" />
            <line x1="200" y1="115" x2="330" y2="185" stroke="currentColor" strokeWidth="1" strokeDasharray="4 5" />
            <circle cx="200" cy="115" r="72" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="3 7" />
            <circle cx="200" cy="115" r="46" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.7" />
          </svg>

          {nodes.map(({ label, value, icon: Icon, className }) => (
            <div
              key={label}
              className={`absolute z-10 flex min-w-[70px] items-center gap-1.5 rounded-md border border-gold/15 bg-black/80 px-2 py-1.5 sm:min-w-[82px] sm:gap-2 sm:px-2.5 sm:py-2 ${className}`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0 text-gold" />
              <div>
                <p className="font-heading text-sm font-bold text-foreground">{value}</p>
                <p className="text-[8px] uppercase tracking-wider text-muted-foreground">{label}</p>
              </div>
            </div>
          ))}

          <Link
            to="/business-twin"
            className="absolute left-1/2 top-1/2 z-20 flex h-24 w-24 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border border-gold/45 bg-[radial-gradient(circle,rgba(230,199,106,.14),rgba(0,0,0,.94)_68%)] text-center shadow-[0_0_36px_-20px_rgba(255,215,0,.75)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60 sm:h-28 sm:w-28"
          >
            <Brain className="h-6 w-6 text-gold" />
            <span className="mt-1 max-w-[88px] truncate px-2 text-xs font-semibold text-white">
              {profile?.business_name || "Business Twin"}
            </span>
            <span className="mt-0.5 text-[8px] uppercase tracking-wider text-gold">
              {profile?.industry || "Business model"}
            </span>
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-md border border-white/10 bg-black/25 p-2.5">
            <p className="text-[9px] uppercase tracking-wider text-muted-foreground">Automation posture</p>
            <p className="mt-1 font-heading text-sm font-semibold capitalize text-foreground">
              {String(profile?.automation_level || "observe").replace(/_/g, " ")}
            </p>
          </div>
          <div className="rounded-md border border-white/10 bg-black/25 p-2.5">
            <p className="text-[9px] uppercase tracking-wider text-muted-foreground">Last scan</p>
            <p className="mt-1 text-xs font-medium text-foreground">
              {lastScan || "Not recorded"}
            </p>
          </div>
        </div>

        {(arrayCount(profile?.prohibited_actions) > 0 || arrayCount(profile?.approval_required_actions) > 0) && (
          <div className="flex items-start gap-2 rounded-md border border-gold/15 bg-gold/5 px-3 py-2.5">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold" />
            <p className="text-xs leading-relaxed text-muted-foreground">
              Twin guardrails: {arrayCount(profile?.prohibited_actions)} prohibited action
              {arrayCount(profile?.prohibited_actions) === 1 ? "" : "s"} and{" "}
              {arrayCount(profile?.approval_required_actions)} approval-controlled action
              {arrayCount(profile?.approval_required_actions) === 1 ? "" : "s"} stored.
            </p>
          </div>
        )}
      </div>
    </DashboardCard>
  );
}
