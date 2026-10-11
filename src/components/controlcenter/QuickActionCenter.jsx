import React from "react";
import { Link } from "react-router-dom";
import { Radar, CheckCircle2, Rocket, FileText, ListTodo, Building2, ArrowRight } from "lucide-react";

const ACTIONS = [
  { label: "Run Opportunity Review", to: "/opportunities", icon: Radar, hint: "Scan & rank opportunities" },
  { label: "Review Pending Approvals", to: "/approvals", icon: CheckCircle2, hint: "Decisions waiting on you" },
  { label: "View Missions", to: "/missions", icon: Rocket, hint: "Active & completed missions" },
  { label: "View Executive Report", to: "/report", icon: FileText, hint: "Weekly results & priorities" },
  { label: "Review Tasks", to: "/tasks", icon: ListTodo, hint: "Operational task board" },
  { label: "View Business Twin", to: "/business-twin", icon: Building2, hint: "Business intelligence" },
];

export default function QuickActionCenter() {
  return (
    <section className="bot-card animate-fade-in p-4 sm:p-5" aria-label="Quick actions">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-gold">Command</p>
          <h2 className="font-heading text-sm font-semibold tracking-tight text-foreground">Quick Actions</h2>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {ACTIONS.map((a) => (
          <Link
            key={a.to}
            to={a.to}
            title={a.hint}
            className="group flex min-h-[64px] flex-col items-start justify-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-3 py-2.5 transition-colors hover:border-gold/40 hover:bg-gold/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
          >
            <div className="flex items-center gap-2">
              <a.icon className="h-4 w-4 text-gold" />
              <ArrowRight className="h-3 w-3 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
            </div>
            <span className="text-xs font-medium leading-tight text-foreground">{a.label}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}