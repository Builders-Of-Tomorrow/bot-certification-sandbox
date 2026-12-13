import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { getActiveBusinessProfile } from "@/lib/workspace";
import PageHeader from "@/components/bot/PageHeader";
import StatTile from "@/components/bot/StatTile";
import StatusBadge from "@/components/bot/StatusBadge";
import EmptyState from "@/components/bot/EmptyState";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { money, pct, rangeStart } from "@/lib/bot-utils";
import { ScrollText, TrendingUp, Users, CheckCircle2, Clock, Wallet, Sparkles, RotateCcw, ShieldCheck, BadgeCheck, XCircle, HelpCircle } from "lucide-react";
import { getVerificationTier, computeValueTiers, TIER_LABELS, TIER_TONES, isRealBadge, getBadgeLabel } from "@/lib/proofVerification";
import { useAuth } from "@/lib/AuthContext";

const RANGES = [
  { key: "week", label: "This week" }, { key: "month", label: "This month" }, { key: "90d", label: "Last 90 days" },
  { key: "year", label: "This year" }, { key: "lifetime", label: "Lifetime" }
];

export default function Proof() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [entries, setEntries] = useState([]);
  const [range, setRange] = useState("month");
  const [rollbackEntry, setRollbackEntry] = useState(null);
  const [rollbackReason, setRollbackReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [verifying, setVerifying] = useState("");
  const [publishing, setPublishing] = useState("");

  const load = async () => {
    try {
      const p = await getActiveBusinessProfile();
      setProfile(p);
      if (!p) return setEntries([]);
      const rows = await base44.entities.ProofEntry.filter({ business_profile_id: p.id }, "-created_date", 250);
      setEntries((rows || []).filter((entry) => entry.source !== "test" && entry.source !== "simulation"));
    } catch (e) { setError(e?.message || "Could not load proof."); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const verifyEntry = async (entryId, tier, extra = {}) => {
    setVerifying(entryId + ":" + tier);
    setError("");
    try {
      const res = await base44.functions.invoke("upgradeProofVerification", { proof_entry_id: entryId, verification_tier: tier, ...extra });
      if (res?.data?.error) throw new Error(res.data.error);
      await load();
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || "Could not update verification.");
    } finally { setVerifying(""); }
  };

  const togglePublic = async (entry) => {
    setPublishing(entry.id); setError("");
    try {
      await base44.entities.ProofEntry.update(entry.id, { public_display: !entry.public_display });
      await load();
    } catch (err) {
      setError(err?.message || "Could not update public wall visibility.");
    } finally { setPublishing(""); }
  };

  const doRollback = async (e) => {
    e.preventDefault();
    if (!rollbackEntry?.mission_id || !rollbackReason.trim()) return;
    setPending(true); setError("");
    try {
      const res = await base44.functions.invoke("rollbackMission", { mission_id: rollbackEntry.mission_id, reason: rollbackReason.trim() });
      if (res?.data?.error) throw new Error(res.data.error);
      setRollbackEntry(null); setRollbackReason(""); await load();
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || "Could not roll back mission.");
    } finally { setPending(false); }
  };

  if (loading) return <div className="flex h-64 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-gold" /></div>;

  const start = rangeStart(range);
  const inRange = entries.filter((e) => new Date(e.created_date) >= start);
  const active = inRange.filter((e) => !e.rollback_id && !e.disputed);
  const sum = (field) => active.reduce((s, e) => s + Number(e[field] || 0), 0);
  const revAttr = sum("revenue_attributed");
  const revInf = sum("revenue_influenced");
  const leads = sum("leads_created");
  const customers = sum("customers_created");
  const bookings = sum("bookings_created");
  const hours = sum("hours_saved");
  const cost = sum("cost");
  const net = revAttr - cost;
  const { tiers: valTiers, counts: valCounts, totalVerified, ownerReported: ownerReportedRev } = computeValueTiers(active);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Proof Ledger" title="What BOT actually produced" subtitle="Real actions and measured outcomes are kept separate from estimates. Test and simulation records never count toward value totals." />
      {error && <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}

      <div className="flex flex-wrap gap-2">{RANGES.map((r) => <button key={r.key} onClick={() => setRange(r.key)} className={`rounded-full border px-3 py-1.5 text-xs transition-colors ${range === r.key ? "border-gold/40 bg-gold/10 text-gold" : "border-white/10 text-muted-foreground hover:text-foreground"}`}>{r.label}</button>)}</div>

      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <StatTile label="Revenue attributed" value={money(revAttr)} sub={ownerReportedRev > 0 ? `includes ${money(ownerReportedRev)} owner-reported (excluded from verified)` : "actual recorded attribution"} icon={TrendingUp} accent />
        <StatTile label="Revenue influenced" value={money(revInf)} icon={Sparkles} />
        <StatTile label="Leads generated" value={leads} icon={Users} />
        <StatTile label="Customers won" value={customers} icon={CheckCircle2} />
        <StatTile label="Bookings created" value={bookings} icon={CheckCircle2} />
        <StatTile label="Hours saved" value={hours} icon={Clock} />
        <StatTile label="BOT cost" value={money(cost)} icon={Wallet} />
        <StatTile label="Net measured value" value={revAttr > 0 ? money(net) : "Pending"} sub={revAttr > 0 ? (ownerReportedRev > 0 ? "includes owner-reported revenue (excluded from verified)" : "revenue attributed minus BOT cost") : cost > 0 ? `Starts once revenue is measured (BOT cost so far: ${money(cost)})` : "Starts once revenue is measured"} icon={Sparkles} accent />
      </div>

      <div className="bot-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-sm font-semibold tracking-tight">Value Verification Tiers</h2>
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Owner → System is an upgrade, not another sale</span>
        </div>
        <div className="mt-4 grid gap-3 grid-cols-2 lg:grid-cols-3">
          <div className="rounded-md border border-white/10 bg-black/25 p-3">
            <div className="flex items-center gap-2"><HelpCircle className="h-3.5 w-3.5 text-muted-foreground" /><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Potential</p></div>
            <p className="mt-1.5 font-heading text-lg font-bold text-muted-foreground">{money(valTiers.potential)}</p>
            <p className="text-[10px] text-muted-foreground">{valCounts.potential} entries</p>
          </div>
          <div className="rounded-md border border-amber/20 bg-amber/5 p-3">
            <div className="flex items-center gap-2"><HelpCircle className="h-3.5 w-3.5 text-amber" /><p className="text-[10px] uppercase tracking-wider text-amber">Unverified</p></div>
            <p className="mt-1.5 font-heading text-lg font-bold text-amber">{money(valTiers.unverified)}</p>
            <p className="text-[10px] text-muted-foreground">{valCounts.unverified} entries</p>
          </div>
          <div className="rounded-md border border-gold/20 bg-gold/5 p-3">
            <div className="flex items-center gap-2"><BadgeCheck className="h-3.5 w-3.5 text-gold" /><p className="text-[10px] uppercase tracking-wider text-gold">Owner-Verified</p></div>
            <p className="mt-1.5 font-heading text-lg font-bold text-gold">{money(valTiers.owner_verified)}</p>
            <p className="text-[10px] text-muted-foreground">{valCounts.owner_verified} entries</p>
          </div>
          <div className="rounded-md border border-success/20 bg-success/5 p-3">
            <div className="flex items-center gap-2"><ShieldCheck className="h-3.5 w-3.5 text-success" /><p className="text-[10px] uppercase tracking-wider text-success">System-Verified</p></div>
            <p className="mt-1.5 font-heading text-lg font-bold text-success">{money(valTiers.system_verified)}</p>
            <p className="text-[10px] text-muted-foreground">{valCounts.system_verified} entries</p>
          </div>
          <div className="rounded-md border border-alert/20 bg-alert/5 p-3">
            <div className="flex items-center gap-2"><XCircle className="h-3.5 w-3.5 text-alert" /><p className="text-[10px] uppercase tracking-wider text-alert">Rejected</p></div>
            <p className="mt-1.5 font-heading text-lg font-bold text-alert">{money(valTiers.rejected)}</p>
            <p className="text-[10px] text-muted-foreground">{valCounts.rejected} entries</p>
          </div>
          <div className="rounded-md border border-gold/40 bg-gold/10 p-3">
            <div className="flex items-center gap-2"><ShieldCheck className="h-3.5 w-3.5 text-gold" /><p className="text-[10px] uppercase tracking-wider text-gold">Total Verified</p></div>
            <p className="mt-1.5 font-heading text-lg font-bold text-gold">{money(totalVerified)}</p>
            <p className="text-[10px] text-muted-foreground">system-verified only</p>
          </div>
        </div>
      </div>

      {inRange.length ? <div className="space-y-3">
        {inRange.map((entry) => {
          const rolledBack = !!entry.rollback_id;
          const vTier = getVerificationTier(entry);
          const isVerifying = verifying === entry.id + ":owner_verified" || verifying === entry.id + ":system_verified" || verifying === entry.id + ":rejected";
          return <div key={entry.id} className={`bot-card p-5 ${rolledBack || entry.disputed ? "opacity-60" : ""}`}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-heading text-sm font-semibold tracking-tight">{entry.action}</h3>
                  <StatusBadge tone={isRealBadge(entry) ? "green" : vTier === "owner_verified" ? "gold" : "slate"}>{getBadgeLabel(entry)}</StatusBadge>
                  <StatusBadge tone={TIER_TONES[vTier]}>{TIER_LABELS[vTier]}</StatusBadge>
                  {entry.owner_reported && <StatusBadge tone="amber">owner-reported</StatusBadge>}
                  {entry.agent && <StatusBadge tone="violet">{entry.agent}</StatusBadge>}
                  {rolledBack && <StatusBadge tone="red">rolled back</StatusBadge>}
                  {entry.disputed && vTier !== "rejected" && <StatusBadge tone="amber">disputed</StatusBadge>}
                  {entry.public_display && <StatusBadge tone="green">on public wall</StatusBadge>}
                </div>
                {entry.business_reason && <p className="mt-1 text-xs text-muted-foreground">{entry.business_reason}</p>}
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  {entry.estimated_value != null && <StatusBadge tone="slate">{money(entry.estimated_value)} estimated</StatusBadge>}
                  <StatusBadge tone="slate">{money(entry.cost)} actual cost</StatusBadge>
                  <StatusBadge tone="gold">{money(entry.revenue_attributed)} attributed</StatusBadge>
                  {Number(entry.leads_created || 0) > 0 && <StatusBadge tone="slate">{entry.leads_created} leads</StatusBadge>}
                  {Number(entry.bookings_created || 0) > 0 && <StatusBadge tone="slate">{entry.bookings_created} bookings</StatusBadge>}
                  {Number(entry.customers_created || 0) > 0 && <StatusBadge tone="slate">{entry.customers_created} customers</StatusBadge>}
                  {entry.trust_impact ? <StatusBadge tone={entry.trust_impact >= 0 ? "green" : "red"}>trust {entry.trust_impact >= 0 ? "+" : ""}{entry.trust_impact}</StatusBadge> : null}
                </div>
                {entry.actual_outcome && <p className="mt-3 rounded-lg bg-white/5 px-3 py-2 text-xs text-muted-foreground"><span className="text-foreground">Actual outcome:</span> {entry.actual_outcome}</p>}
                {entry.evidence && <p className="mt-2 text-xs text-muted-foreground"><span className="text-foreground">Evidence:</span> {entry.evidence}</p>}
                {entry.verification_history?.length > 0 && (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-[11px] text-muted-foreground hover:text-foreground">Verification history ({entry.verification_history.length})</summary>
                    <ul className="mt-1.5 space-y-1">
                      {entry.verification_history.map((h, i) => (
                        <li key={i} className="text-[11px] text-muted-foreground">
                          <span className="text-foreground">{new Date(h.at).toLocaleDateString()}</span> — {h.from_tier} → <span className="text-gold">{h.to_tier}</span> by {h.actor}{h.system_source ? ` via ${h.system_source}` : ""}{h.evidence ? `: ${h.evidence}` : ""}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
              <div className="shrink-0 text-right text-xs text-muted-foreground">
                <p>{new Date(entry.created_date).toLocaleDateString()}</p>
                {entry.confidence != null && <p className="mt-1">{pct(entry.confidence)} confidence</p>}
                {!rolledBack && !entry.disputed && vTier !== "rejected" && (
                  <div className="mt-3 flex flex-wrap justify-end gap-1.5">
                    {vTier === "unverified" && (isAdmin || !entry.owner_reported) && (
                      <Button variant="outline" size="sm" disabled={isVerifying} onClick={() => verifyEntry(entry.id, "owner_verified", { evidence: "Owner confirmed outcome." })}>
                        <BadgeCheck className="mr-1 h-3 w-3" />Owner-verify
                      </Button>
                    )}
                    {isAdmin && vTier === "owner_verified" && (
                      <p className="text-[11px] text-muted-foreground">System-verify requires a connected CRM, payment, or calendar system.</p>
                    )}
                    {isAdmin && (
                      <Button variant="ghost" size="sm" disabled={isVerifying} onClick={() => verifyEntry(entry.id, "rejected", { evidence: "Outcome rejected — does not count toward verified value." })}>
                        <XCircle className="mr-1 h-3 w-3" />Reject
                      </Button>
                    )}
                    {!isAdmin && entry.owner_reported && vTier === "unverified" && (
                      <p className="text-[11px] text-amber-200">Awaiting admin or system verification</p>
                    )}
                    {isAdmin && (
                      <Button variant="ghost" size="sm" disabled={publishing === entry.id} onClick={() => togglePublic(entry)}>
                        {entry.public_display ? "Remove from public wall" : "Publish to public wall"}
                      </Button>
                    )}
                  </div>
                )}
                {!rolledBack && entry.mission_id && <Button variant="outline" size="sm" className="mt-3" onClick={() => setRollbackEntry(entry)}><RotateCcw className="mr-1.5 h-3 w-3" />Roll back mission</Button>}
              </div>
            </div>
          </div>;
        })}
      </div> : <EmptyState icon={ScrollText} title="No real proof in this range" description="When BOT executes work and you record measurable outcomes, the evidence will appear here." />}

      <Dialog open={!!rollbackEntry} onOpenChange={(open) => !open && setRollbackEntry(null)}>
        <DialogContent className="max-w-lg"><DialogHeader><DialogTitle>Roll back this mission</DialogTitle></DialogHeader>
          <form onSubmit={doRollback} className="space-y-4">
            <p className="text-sm text-muted-foreground">The original proof remains in history, but it will be marked as rolled back and BOT's trust will be adjusted.</p>
            <div className="space-y-1.5"><Label>Reason *</Label><Textarea required rows={3} value={rollbackReason} onChange={(e) => setRollbackReason(e.target.value)} placeholder="What went wrong or why should BOT reverse course?" /></div>
            <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setRollbackEntry(null)}>Cancel</Button><Button type="submit" disabled={pending || !rollbackReason.trim()}>{pending ? "Rolling back…" : "Confirm rollback"}</Button></div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}