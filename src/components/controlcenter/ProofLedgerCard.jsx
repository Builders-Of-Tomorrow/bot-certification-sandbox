import React from "react";
import DashboardCard from "@/components/bot/DashboardCard";
import { ScrollText } from "lucide-react";
import { money } from "@/lib/bot-utils";
import { computeValueTiers, getVerificationTier, TIER_LABELS } from "@/lib/proofVerification";

function ProofMetric({ label, value, tone = "default" }) {
  const valueClass =
    tone === "success" ? "text-success" : tone === "gold" ? "text-gold" : "text-foreground";

  return (
    <div className="rounded-md border border-gold/10 bg-black/25 p-2.5">
      <p className={`font-heading text-base font-bold ${valueClass}`}>{value}</p>
      <p className="mt-0.5 text-[9px] uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
    </div>
  );
}

export default function ProofLedgerCard({ loading, error, proof }) {
  const { tiers: valTiers, totalVerified } = computeValueTiers(proof);
  const totalRevenue = proof.reduce((sum, entry) => sum + Number(entry.revenue_attributed || 0), 0);
  const totalCost = proof.reduce((sum, entry) => sum + Number(entry.cost || 0), 0);
  const totalHours = proof.reduce((sum, entry) => sum + Number(entry.hours_saved || 0), 0);
  const verifiedNet = totalVerified - totalCost;

  return (
    <DashboardCard
      eyebrow="Proof"
      title="Proof Ledger"
      icon={ScrollText}
      to="/proof"
      loading={loading}
      error={error}
      empty={!loading && !error && proof.length === 0}
      emptyTitle="No verified outcomes yet"
      emptyDescription="Complete a real mission and record its measured outcome."
      summary={
        <div className="grid grid-cols-2 gap-2">
          <ProofMetric label="Attributed revenue" value={money(totalRevenue)} tone="success" />
          <ProofMetric label="Total verified" value={money(totalVerified)} tone="gold" />
          <ProofMetric label="Verified net" value={money(verifiedNet)} tone="gold" />
          <ProofMetric label="Hours saved" value={`${Number(totalHours).toLocaleString()}h`} />
        </div>
      }
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Recent verified outcomes</p>
          <span className="rounded-full border border-gold/20 bg-gold/5 px-2 py-0.5 text-[9px] uppercase tracking-wider text-gold">
            {totalVerified > 0 ? `${money(totalVerified)} verified` : `${proof.length} entries`}
          </span>
        </div>

        <ul className="mt-2 space-y-2">
          {proof.slice(0, 4).map((entry) => {
            const revenue = Number(entry.revenue_attributed || 0);
            const cost = Number(entry.cost || 0);
            const hours = Number(entry.hours_saved || 0);

            return (
              <li key={entry.id} className="rounded-md border border-gold/10 bg-black/25 p-2.5">
                <div className="flex items-start gap-2">
                  <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${getVerificationTier(entry) === 'system_verified' ? 'bg-success/70' : getVerificationTier(entry) === 'owner_verified' ? 'bg-gold/70' : 'bg-muted-foreground/50'}`} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                      {entry.action || "Verified outcome"}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
                      <span>{money(revenue)} attributed</span>
                      <span className="text-gold/70">{TIER_LABELS[getVerificationTier(entry)]}</span>
                      <span>{money(cost)} cost</span>
                      <span>{hours.toLocaleString()}h saved</span>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </DashboardCard>
  );
}