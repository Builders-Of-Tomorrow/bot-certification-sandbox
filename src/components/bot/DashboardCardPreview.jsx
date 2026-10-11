import React from "react";
import DashboardCard from "@/components/bot/DashboardCard";
import { Radar, Rocket, Users, Wallet, ShieldCheck, ScrollText, Bell, TrendingUp } from "lucide-react";

/**
 * DashboardCardPreview — isolated, static-only showcase of every DashboardCard
 * state. DEV ONLY. Not added to production navigation. Uses no entity queries
 * and performs no writes. Remove before shipping the Control Center.
 */
export default function DashboardCardPreview() {
  return (
    <div className="min-h-screen bg-background p-4 sm:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-gold">Dev preview</p>
          <h1 className="mt-1 font-heading text-2xl font-semibold tracking-tight">DashboardCard states</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Static display only — no entities queried or written. Not linked in navigation; remove before production.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {/* Normal + status + badge + last-updated + click-through */}
          <DashboardCard
            eyebrow="Opportunity Radar"
            title="Top opportunity"
            icon={Radar}
            status="new"
            statusTone="gold"
            badge={3}
            lastUpdated="2026-09-17T18:30:00Z"
            to="/opportunities"
          >
            <p className="text-sm text-muted-foreground">
              Follow up on the overdue quote form — highest estimated revenue impact.
            </p>
          </DashboardCard>

          {/* Loading */}
          <DashboardCard eyebrow="Mission Control" title="Active missions" icon={Rocket} loading />

          {/* Empty */}
          <DashboardCard
            eyebrow="Proof Ledger"
            title="Measured results"
            icon={ScrollText}
            empty
            emptyTitle="No real proof yet"
            emptyDescription="Complete a real mission and record its measured outcome."
          />

          {/* Error */}
          <DashboardCard
            eyebrow="Customer Pipeline"
            title="Prospects"
            icon={Users}
            error="Could not load prospects. Check your connection and try again."
          />

          {/* Permission restricted */}
          <DashboardCard
            eyebrow="Trust & Autonomy"
            title="Trust profiles"
            icon={ShieldCheck}
            permissionRestricted="Permission required"
          />

          {/* Disabled module */}
          <DashboardCard eyebrow="Money Desk" title="Revenue & ROI" icon={Wallet} disabledModule="Money Desk" />

          {/* Summary + last-updated + click-through */}
          <DashboardCard
            eyebrow="Executive"
            title="BOT this month"
            icon={TrendingUp}
            lastUpdated="2026-09-18T00:00:00Z"
            to="/report"
            summary={
              <div className="flex items-end gap-2">
                <span className="font-heading text-3xl font-semibold text-gold">$4,820</span>
                <span className="text-xs text-muted-foreground">net measured value</span>
              </div>
            }
          >
            <p className="text-sm text-muted-foreground">Revenue attributed minus BOT cost since the 1st.</p>
          </DashboardCard>

          {/* Collapsible (collapsed by default) */}
          <DashboardCard eyebrow="Alerts" title="Priority alerts" icon={Bell} badge={2} collapsible defaultOpen={false}>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>1 approval pending — high risk</li>
              <li>1 follow-up due today</li>
            </ul>
          </DashboardCard>

          {/* Summary grid + normal body */}
          <DashboardCard
            eyebrow="Customer Pipeline"
            title="Sales pipeline"
            icon={Users}
            summary={
              <div className="grid grid-cols-3 gap-2 text-center">
                <div>
                  <p className="font-heading text-xl font-semibold text-gold">12</p>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Active</p>
                </div>
                <div>
                  <p className="font-heading text-xl font-semibold">3</p>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Follow-ups</p>
                </div>
                <div>
                  <p className="font-heading text-xl font-semibold">2</p>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Demos</p>
                </div>
              </div>
            }
          >
            <p className="text-sm text-muted-foreground">Pipeline value $48,000 across 12 active prospects.</p>
          </DashboardCard>
        </div>
      </div>
    </div>
  );
}