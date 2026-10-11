import React from "react";
import { money } from "@/lib/bot-utils";
import { getVerificationTier } from "@/lib/proofVerification";
import { CheckCircle, XCircle, AlertCircle, Activity } from "lucide-react";

// Step 6: Result
// Shows what happened, using actual Mission/Proof data.
export default function StoryResult({ mission, proofEntries }) {
  if (!mission) return null;

  const proof = proofEntries?.[0];
  const isCompleted = ["completed", "partially_successful"].includes(mission.status);
  const isFailed = ["failed", "cancelled", "rolled_back"].includes(mission.status);
  const isRunning = ["running", "monitoring"].includes(mission.status);

  // Still in progress
  if (isRunning) {
    return (
      <div className="rounded-lg border border-gold/25 bg-gold/5 p-4">
        <div className="flex items-start gap-2">
          <Activity className="mt-0.5 h-4 w-4 shrink-0 text-gold animate-pulse" />
          <div>
            <p className="text-sm font-medium text-foreground">This mission is still in progress.</p>
            <p className="mt-1 text-sm text-muted-foreground">BOT is working on it. Check back for the result soon.</p>
          </div>
        </div>
      </div>
    );
  }

  // Not started yet
  if (!isCompleted && !isFailed) {
    return (
      <div className="rounded-lg border border-white/10 bg-white/5 p-4">
        <p className="text-sm text-muted-foreground">The result will be shown here once BOT completes this mission.</p>
      </div>
    );
  }

  // Completed or failed — show the outcome
  const outcomeText = proof?.actual_outcome || mission.outcome || "";
  const tier = proof ? getVerificationTier(proof) : "unverified";

  return (
    <div className="space-y-3">
      {/* Outcome headline */}
      <div className={`rounded-lg border p-4 ${isCompleted ? "border-emerald-500/25 bg-emerald-500/5" : "border-red-500/25 bg-red-500/5"}`}>
        <div className="flex items-start gap-2">
          {isCompleted ? (
            <CheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
          ) : (
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
          )}
          <div>
            <p className="text-sm font-medium text-foreground">
              {isCompleted ? "Mission completed" : "Mission did not succeed"}
            </p>
            {outcomeText && <p className="mt-1 text-sm text-muted-foreground">{outcomeText}</p>}
          </div>
        </div>
      </div>

      {/* Key metrics from proof */}
      {proof && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {Number(proof.leads_created) > 0 && (
            <Metric label="Leads Created" value={proof.leads_created} />
          )}
          {Number(proof.bookings_created) > 0 && (
            <Metric label="Bookings Created" value={proof.bookings_created} />
          )}
          {Number(proof.customers_created) > 0 && (
            <Metric label="Customers Won" value={proof.customers_created} />
          )}
          {Number(proof.revenue_attributed) > 0 && (
            <Metric label="Revenue Attributed" value={money(proof.revenue_attributed)} />
          )}
          {Number(proof.hours_saved) > 0 && (
            <Metric label="Hours Saved" value={proof.hours_saved} />
          )}
          {Number(proof.cost) > 0 && (
            <Metric label="Actual Cost" value={money(proof.cost)} />
          )}
        </div>
      )}

      {/* Partial success note */}
      {mission.status === "partially_successful" && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/5 p-3">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <p className="text-sm text-muted-foreground">
            This mission produced a partial result. Some outcomes were achieved, but not all goals were met.
          </p>
        </div>
      )}
    </div>
  );
}

function Metric({ label, value }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/5 p-3">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-semibold text-foreground">{value}</p>
    </div>
  );
}