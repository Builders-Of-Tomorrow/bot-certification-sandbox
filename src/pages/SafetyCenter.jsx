import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useClient } from "@/lib/ClientContext";
import PageHeader from "@/components/bot/PageHeader";
import StatusBadge, { toneForStatus } from "@/components/bot/StatusBadge";
import { money } from "@/lib/bot-utils";
import {
  CheckCircle2, AlertTriangle, RotateCcw, ScrollText, FileText,
} from "lucide-react";

export default function SafetyCenter() {
  const { selectedProfileId, selectedProfile } = useClient();
  const [loading, setLoading] = useState(true);
  const [approvals, setApprovals] = useState([]);
  const [failedTasks, setFailedTasks] = useState([]);
  const [rollbacks, setRollbacks] = useState([]);
  const [audit, setAudit] = useState([]);
  const [proof, setProof] = useState([]);

  useEffect(() => {
    if (!selectedProfileId) return;
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const [a, f, r, au, p] = await Promise.all([
          base44.entities.Approval.filter({ business_profile_id: selectedProfileId, status: "pending" }, "-created_date", 50),
          base44.entities.AITask.filter({ business_profile_id: selectedProfileId, status: "failed" }, "-created_date", 50),
          base44.entities.Rollback.filter({ business_profile_id: selectedProfileId }, "-created_date", 50),
          base44.entities.AuditLog.filter({ business_profile_id: selectedProfileId }, "-created_date", 25),
          base44.entities.ProofEntry.filter({ business_profile_id: selectedProfileId }, "-created_date", 25),
        ]);
        if (!active) return;
        setApprovals(a || []);
        setFailedTasks(f || []);
        setRollbacks(r || []);
        setAudit(au || []);
        setProof(p || []);
      } catch {
        // best-effort safety view
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [selectedProfileId]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-gold" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Safety Layer"
        title="Action Center"
        subtitle="BOT's permanent safety layer — always reachable. Existing obligations, recovery controls, and history are never hidden by a disabled module."
      />

      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <CountTile label="Unresolved approvals" value={approvals.length} icon={CheckCircle2} tone={approvals.length ? "alert" : "muted"} />
        <CountTile label="Failed tasks" value={failedTasks.length} icon={AlertTriangle} tone={failedTasks.length ? "alert" : "muted"} />
        <CountTile label="Recovery items" value={rollbacks.length} icon={RotateCcw} tone={rollbacks.length ? "alert" : "muted"} />
        <CountTile label="Audit entries" value={audit.length} icon={ScrollText} tone="muted" />
      </div>

      <Section title="Unresolved approvals" icon={CheckCircle2} empty="No pending approvals.">
        {approvals.map((a) => (
          <Row key={a.id}>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{a.title || a.proposed_action || "Approval required"}</p>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">{a.reason || a.mission || ""}</p>
            </div>
            <StatusBadge tone={toneForStatus(a.risk_level)}>{a.risk_level} risk</StatusBadge>
            <Link to="/approvals" className="shrink-0 text-xs font-medium text-gold hover:underline">Review</Link>
          </Row>
        ))}
      </Section>

      <Section title="Failed tasks" icon={AlertTriangle} empty="No failed tasks.">
        {failedTasks.map((t) => (
          <Row key={t.id}>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{t.title}</p>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">{t.result || t.evidence || "Task failed during execution."}</p>
            </div>
            <StatusBadge tone="red">failed</StatusBadge>
          </Row>
        ))}
      </Section>

      <Section title="Recovery / rollback" icon={RotateCcw} empty="No recovery items.">
        {rollbacks.map((r) => (
          <Row key={r.id}>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{r.description || r.reason}</p>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">{r.rollback_strategy || r.evidence || ""}</p>
            </div>
            <StatusBadge tone={toneForStatus(r.status)}>{r.status}</StatusBadge>
          </Row>
        ))}
      </Section>

      <Section title="Recent audit log" icon={ScrollText} empty="No audit entries.">
        {audit.map((l) => (
          <Row key={l.id}>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium bot-mono">{l.action}</p>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">{l.input_summary || l.result || ""}</p>
            </div>
            <span className="shrink-0 text-[11px] text-muted-foreground">{l.actor || ""}</span>
          </Row>
        ))}
      </Section>

      <Section title="Proof ledger history" icon={FileText} empty="No proof entries.">
        {proof.map((p) => (
          <Row key={p.id}>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{p.action}</p>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">{p.actual_outcome || p.business_reason || ""}</p>
            </div>
            {p.revenue_attributed ? (
              <span className="shrink-0 text-xs font-semibold text-gold">{money(p.revenue_attributed)}</span>
            ) : null}
          </Row>
        ))}
      </Section>
    </div>
  );
}

function CountTile({ label, value, icon: Icon, tone }) {
  const toneClass = tone === "alert" ? "text-alert" : "text-muted-foreground";
  return (
    <div className="bot-card p-4">
      <div className="flex items-center justify-between">
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
        <Icon className={`h-4 w-4 ${toneClass}`} />
      </div>
      <p className={`mt-2 font-display text-2xl font-semibold ${tone === "alert" && value > 0 ? "text-alert" : ""}`}>{value}</p>
    </div>
  );
}

function Section({ title, icon: Icon, empty, children }) {
  const items = Array.isArray(children) ? children : children ? [children] : [];
  return (
    <section className="bot-card overflow-hidden">
      <header className="flex items-center gap-2 border-b border-border px-5 py-3.5">
        <Icon className="h-4 w-4 text-muted-foreground" />
        <h2 className="font-display text-sm font-semibold">{title}</h2>
      </header>
      <div className="divide-y divide-white/5">
        {items.length ? items : (
          <p className="px-5 py-4 text-xs text-muted-foreground">{empty}</p>
        )}
      </div>
    </section>
  );
}

function Row({ children }) {
  return <div className="flex items-center gap-3 px-5 py-3">{children}</div>;
}