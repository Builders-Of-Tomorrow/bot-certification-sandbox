import React, { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { AlertCircle, CalendarCheck, Video, HelpCircle, CheckCircle2 } from "lucide-react";
import TodayCard from "./TodayCard";
import { localDateStr } from "@/lib/salesV2Today";

export default function TodayTab({ leads, onSelectLead }) {
  const [lastConvByLead, setLastConvByLead] = useState({});

  // Reload the most recent conversation for each lead whenever the leads
  // array changes (initial load, save, or recorded conversation).
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const rows = await base44.entities.SalesV2Conversation.filter({}, "-occurred_at", 500);
        if (!active) return;
        const map = {};
        for (const c of rows || []) {
          if (!map[c.lead_id]) map[c.lead_id] = c;
        }
        setLastConvByLead(map);
      } catch {
        /* read-only tab — ignore transient errors */
      }
    };
    load();
    return () => { active = false; };
  }, [leads]);

  const { overdue, dueToday, demos, noNextStep } = useMemo(() => {
    const today = localDateStr();
    const weekEnd = new Date();
    weekEnd.setDate(weekEnd.getDate() + 7);
    const weekEndStr = localDateStr(weekEnd);

    const active = leads.filter((l) => !["won", "lost"].includes(l.stage));

    const overdue = active
      .filter((l) => l.next_follow_up && l.next_follow_up < today)
      .sort((a, b) => (a.next_follow_up || "").localeCompare(b.next_follow_up || ""));

    const dueToday = active.filter((l) => l.next_follow_up === today);

    const demos = active
      .filter((l) => {
        if (l.demo_status !== "booked" || !l.demo_at) return false;
        return localDateStr(new Date(l.demo_at)) >= today && localDateStr(new Date(l.demo_at)) <= weekEndStr;
      })
      .sort((a, b) => (a.demo_at || "").localeCompare(b.demo_at || ""));

    const noNextStep = active.filter((l) => !l.next_follow_up);

    return { overdue, dueToday, demos, noNextStep };
  }, [leads]);

  const tiles = [
    { label: "Overdue", count: overdue.length, icon: AlertCircle, tone: "text-red-400" },
    { label: "Due today", count: dueToday.length, icon: CalendarCheck, tone: "text-gold" },
    { label: "Demos (7 days)", count: demos.length, icon: Video, tone: "text-sky-400" },
    { label: "No next step", count: noNextStep.length, icon: HelpCircle, tone: "text-amber-400" },
  ];

  const sections = [
    { title: "Overdue", items: overdue, overdue: true },
    { title: "Due today", items: dueToday },
    { title: "Demos (next 7 days)", items: demos },
    { title: "No next step", items: noNextStep },
  ];

  const hasItems = sections.some((s) => s.items.length > 0);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map((t) => {
          const Icon = t.icon;
          return (
            <div key={t.label} className="bot-card p-4">
              <Icon className={t.tone} aria-hidden="true" />
              <p className="mt-2 text-2xl font-semibold text-foreground">{t.count}</p>
              <p className="text-xs text-muted-foreground">{t.label}</p>
            </div>
          );
        })}
      </div>

      {!hasItems ? (
        <div className="bot-card p-8 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-success" aria-hidden="true" />
          <h2 className="mt-3 font-semibold">All caught up</h2>
          <p className="mt-1 text-sm text-muted-foreground">No leads need attention today.</p>
        </div>
      ) : (
        sections.map((section) =>
          section.items.length > 0 ? (
            <section key={section.title}>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gold">
                {section.title} · {section.items.length}
              </h2>
              <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                {section.items.map((lead) => (
                  <TodayCard
                    key={lead.id}
                    lead={lead}
                    lastConvSummary={lastConvByLead[lead.id]?.summary}
                    overdue={section.overdue}
                    onClick={() => onSelectLead(lead.id)}
                  />
                ))}
              </div>
            </section>
          ) : null
        )
      )}
    </div>
  );
}