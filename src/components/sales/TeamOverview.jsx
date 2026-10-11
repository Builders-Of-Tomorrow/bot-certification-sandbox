import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { UserPlus, Users } from "lucide-react";
import { stageLabel, money } from "@/lib/salesHelpers";
import SalesEmptyState from "@/components/sales/SalesEmptyState";

// Admin-only team overview: lists every Sales Closer and the leads assigned
// to them (for the selected business profile), with active/won counts and
// pipeline value. Admins can jump straight to assigning a lead. Closers are
// never shown leads they do not own — this view is admin-gated by route.
export default function TeamOverview({ leads, onAssign }) {
  const [closers, setClosers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const users = await base44.entities.User.list("-created_date", 200);
        if (!alive) return;
        setClosers((users || []).filter((u) => u.role === "sales_closer"));
      } catch { /* ignore */ }
      finally { if (alive) setLoading(false); }
    })();
    return () => { alive = false; };
  }, []);

  const byOwner = {};
  for (const l of leads) {
    const k = l.owner_user_id || "unassigned";
    (byOwner[k] = byOwner[k] || []).push(l);
  }

  if (loading) {
    return <div className="flex h-40 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-gold" /></div>;
  }

  if (closers.length === 0) {
    return (
      <SalesEmptyState
        icon={Users}
        title="No Sales Closers yet"
        description="Invite a closer with the Sales Closer role, then assign leads to them from the Pipeline view."
      />
    );
  }

  return (
    <div className="space-y-4">
      {closers.map((c) => {
        const owned = byOwner[c.id] || [];
        const active = owned.filter((l) => l.status !== "won" && l.status !== "lost").length;
        const won = owned.filter((l) => l.status === "won").length;
        const value = owned.reduce((s, l) => s + Number(l.estimated_value || 0), 0);
        return (
          <section key={c.id} className="bot-card p-4">
            <div>
              <h3 className="font-heading text-sm font-semibold">{c.full_name || c.email}</h3>
              <p className="text-xs text-muted-foreground">
                {owned.length} lead{owned.length === 1 ? "" : "s"} · {active} active · {won} won{value > 0 ? ` · ${money(value)}` : ""}
              </p>
            </div>
            {owned.length === 0 ? (
              <p className="mt-3 text-xs text-muted-foreground">No leads assigned.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {owned.slice(0, 8).map((l) => (
                  <div key={l.id} className="flex items-center justify-between gap-2 rounded border border-border p-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{l.business_name}</p>
                      <p className="text-xs text-muted-foreground">{stageLabel(l.status)}{l.next_follow_up ? ` · follow-up ${l.next_follow_up}` : ""}</p>
                    </div>
                    <button onClick={() => onAssign?.(l.id)} className="shrink-0 text-gold hover:text-gold-soft" aria-label={`Reassign ${l.business_name}`}>
                      <UserPlus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
                {owned.length > 8 && <p className="text-xs text-muted-foreground">+{owned.length - 8} more</p>}
              </div>
            )}
          </section>
        );
      })}
      {byOwner["unassigned"]?.length > 0 && (
        <section className="bot-card p-4">
          <h3 className="font-heading text-sm font-semibold">Unassigned</h3>
          <p className="text-xs text-muted-foreground">{byOwner["unassigned"].length} lead{byOwner["unassigned"].length === 1 ? "" : "s"} not yet assigned to a closer.</p>
        </section>
      )}
    </div>
  );
}