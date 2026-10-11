import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { ShieldCheck, ShieldAlert, Loader2, ChevronRight, CheckCircle2, XCircle, Lock } from "lucide-react";

// Earned Autonomy recommendation panel — shows eligibility evaluation
// and allows admin to explicitly approve an upgrade.
// Does NOT auto-upgrade. Phase 1: recommendation + manual approval only.
export default function AutonomyRecommendationPanel({ profile, isAdmin, onUpdated }) {
  const [evaluating, setEvaluating] = useState(false);
  const [approving, setApproving] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const rec = profile?.autonomy_recommendation;

  const handleEvaluate = async () => {
    setEvaluating(true);
    setError(null);
    try {
      const res = await base44.functions.invoke("evaluateAutonomyEligibility", {
        trust_profile_id: profile.id,
      });
      setResult(res.data);
      if (onUpdated) onUpdated();
    } catch (e) {
      setError(e?.response?.data?.error || "Could not evaluate eligibility.");
    } finally {
      setEvaluating(false);
    }
  };

  const handleApprove = async () => {
    if (!isAdmin) return;
    const nextLevel = (result?.eligible_next_level || rec?.eligible_next_level);
    if (!nextLevel) return;
    setApproving(true);
    setError(null);
    try {
      await base44.functions.invoke("approveAutonomyUpgrade", {
        trust_profile_id: profile.id,
        new_level: nextLevel,
        reason: "Admin approved earned autonomy upgrade based on verified evidence.",
      });
      setResult(null);
      if (onUpdated) onUpdated();
    } catch (e) {
      setError(e?.response?.data?.error || "Could not approve upgrade.");
    } finally {
      setApproving(false);
    }
  };

  const eligible = result?.eligible ?? rec?.eligible ?? false;
  const nextLevel = result?.eligible_next_level ?? rec?.eligible_next_level;
  const reasons = result?.reasons ?? rec?.reasons ?? [];
  const blocking = result?.blocking_conditions ?? rec?.blocking_conditions ?? [];
  const evidence = result?.evidence_summary ?? rec?.evidence_summary ?? {};
  const atMaximum = result?.at_maximum ?? rec?.at_maximum ?? false;
  const maxAutonomy = result?.max_autonomy ?? rec?.max_autonomy;
  const maxAutonomyLabel = result?.max_autonomy_label ?? rec?.max_autonomy_label;
  const currentLevelLabel = result?.current_level_label ?? rec?.current_level_label;

  // ── MAX_AUTONOMY reached — capability ceiling blocks further upgrade ──
  // Policy intentionally prevents further authority for this capability.
  // Show a dedicated panel; do NOT show an upgrade approval CTA.
  if (atMaximum) {
    return (
      <div className="mt-3 rounded-lg border border-gold/15 bg-gold/5 px-3 py-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 shrink-0 text-gold" />
            <span className="text-[11px] font-medium text-foreground">
              Maximum autonomy reached
            </span>
          </div>
          <button
            onClick={handleEvaluate}
            disabled={evaluating}
            className="flex items-center gap-1 rounded-md border border-white/10 px-1.5 py-0.5 text-[9px] text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
          >
            {evaluating ? <Loader2 className="h-2.5 w-2.5 animate-spin" /> : "Re-evaluate"}
          </button>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-1.5">
          <div className="rounded bg-black/30 px-2 py-1.5">
            <p className="text-[9px] uppercase tracking-wider text-muted-foreground">Current</p>
            <p className="text-xs font-semibold text-gold">{(currentLevelLabel || profile?.autonomy_level || '').replace(/_/g, ' ')}</p>
          </div>
          <div className="rounded bg-black/30 px-2 py-1.5">
            <p className="text-[9px] uppercase tracking-wider text-muted-foreground">Maximum</p>
            <p className="text-xs font-semibold text-gold">{(maxAutonomyLabel || maxAutonomy || '').replace(/_/g, ' ')}</p>
          </div>
        </div>

        <p className="mt-2 text-[10px] text-muted-foreground">
          Capability <span className="text-gold">{(profile?.capability || '').replace(/_/g, ' ')}</span> is capped at <span className="text-gold">{(maxAutonomyLabel || maxAutonomy || '').replace(/_/g, ' ')}</span> by policy. No further autonomy upgrade is permitted.
        </p>

        {evidence && Object.keys(evidence).length > 0 && (
          <>
            <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
              <div className="rounded bg-black/30 px-1.5 py-1">
                <p className="text-[9px] uppercase tracking-wider text-muted-foreground">Verified</p>
                <p className="text-xs font-semibold text-gold">{evidence.verified_missions || 0}</p>
              </div>
              <div className="rounded bg-black/30 px-1.5 py-1">
                <p className="text-[9px] uppercase tracking-wider text-muted-foreground">Failures</p>
                <p className="text-xs font-semibold text-amber-300">{evidence.recent_failures || 0}</p>
              </div>
              <div className="rounded bg-black/30 px-1.5 py-1">
                <p className="text-[9px] uppercase tracking-wider text-muted-foreground">Rollbacks</p>
                <p className="text-xs font-semibold text-red-300">{evidence.recent_rollbacks || 0}</p>
              </div>
            </div>
            {evidence.shadow && (
              <div className="mt-1.5 rounded bg-black/30 px-2 py-1.5">
                <div className="flex items-center justify-between">
                  <p className="text-[9px] uppercase tracking-wider text-muted-foreground">Shadow Decisions</p>
                  <p className="text-[9px] text-muted-foreground">{evidence.shadow.lookback_days || 30}d window</p>
                </div>
                <div className="mt-1 grid grid-cols-4 gap-1 text-center">
                  <div>
                    <p className="text-[8px] text-muted-foreground">Evaluated</p>
                    <p className="text-[11px] font-semibold text-gold">{evidence.shadow.total_evaluated || 0}</p>
                  </div>
                  <div>
                    <p className="text-[8px] text-emerald-400">Approved</p>
                    <p className="text-[11px] font-semibold text-emerald-300">{evidence.shadow.approved || 0}</p>
                  </div>
                  <div>
                    <p className="text-[8px] text-red-400">Rejected</p>
                    <p className="text-[11px] font-semibold text-red-300">{evidence.shadow.rejected || 0}</p>
                  </div>
                  <div>
                    <p className="text-[8px] text-amber-400">Corrected</p>
                    <p className="text-[11px] font-semibold text-amber-300">{evidence.shadow.corrected || 0}</p>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {error && <p className="mt-2 text-[10px] text-red-400">{error}</p>}
      </div>
    );
  }

  if (!nextLevel && !evaluating && !result) {
    return (
      <div className="mt-3 rounded-lg border border-white/10 bg-white/5 px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] text-muted-foreground">
            {profile?.autonomy_level === "managed_autopilot"
              ? "Already at maximum autonomy for this capability."
              : "No autonomy evaluation yet."}
          </p>
          {isAdmin && profile?.autonomy_level !== "managed_autopilot" && (
            <button
              onClick={handleEvaluate}
              disabled={evaluating}
              className="flex items-center gap-1 rounded-md border border-gold/30 bg-gold/5 px-2 py-1 text-[10px] font-medium text-gold transition-colors hover:bg-gold/15 disabled:opacity-50"
            >
              {evaluating ? <Loader2 className="h-3 w-3 animate-spin" /> : <ShieldCheck className="h-3 w-3" />}
              Evaluate
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mt-3 rounded-lg border border-gold/15 bg-gold/5 px-3 py-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {eligible ? (
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          ) : (
            <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          )}
          <span className="text-[11px] font-medium text-foreground">
            {eligible ? `Eligible for ${nextLevel?.replace(/_/g, " ")}` : "Not eligible for upgrade"}
          </span>
        </div>
        <button
          onClick={handleEvaluate}
          disabled={evaluating}
          className="flex items-center gap-1 rounded-md border border-white/10 px-1.5 py-0.5 text-[9px] text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
        >
          {evaluating ? <Loader2 className="h-2.5 w-2.5 animate-spin" /> : "Re-evaluate"}
        </button>
      </div>

      {evidence && Object.keys(evidence).length > 0 && (
        <>
          <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
            <div className="rounded bg-black/30 px-1.5 py-1">
              <p className="text-[9px] uppercase tracking-wider text-muted-foreground">Verified</p>
              <p className="text-xs font-semibold text-gold">{evidence.verified_missions || 0}</p>
            </div>
            <div className="rounded bg-black/30 px-1.5 py-1">
              <p className="text-[9px] uppercase tracking-wider text-muted-foreground">Failures</p>
              <p className="text-xs font-semibold text-amber-300">{evidence.recent_failures || 0}</p>
            </div>
            <div className="rounded bg-black/30 px-1.5 py-1">
              <p className="text-[9px] uppercase tracking-wider text-muted-foreground">Rollbacks</p>
              <p className="text-xs font-semibold text-red-300">{evidence.recent_rollbacks || 0}</p>
            </div>
          </div>
          {evidence.shadow && (
            <div className="mt-1.5 rounded bg-black/30 px-2 py-1.5">
              <div className="flex items-center justify-between">
                <p className="text-[9px] uppercase tracking-wider text-muted-foreground">Shadow Decisions</p>
                <p className="text-[9px] text-muted-foreground">{evidence.shadow.lookback_days || 30}d window</p>
              </div>
              <div className="mt-1 grid grid-cols-4 gap-1 text-center">
                <div>
                  <p className="text-[8px] text-muted-foreground">Evaluated</p>
                  <p className="text-[11px] font-semibold text-gold">{evidence.shadow.total_evaluated || 0}</p>
                </div>
                <div>
                  <p className="text-[8px] text-emerald-400">Approved</p>
                  <p className="text-[11px] font-semibold text-emerald-300">{evidence.shadow.approved || 0}</p>
                </div>
                <div>
                  <p className="text-[8px] text-red-400">Rejected</p>
                  <p className="text-[11px] font-semibold text-red-300">{evidence.shadow.rejected || 0}</p>
                </div>
                <div>
                  <p className="text-[8px] text-amber-400">Corrected</p>
                  <p className="text-[11px] font-semibold text-amber-300">{evidence.shadow.corrected || 0}</p>
                </div>
              </div>
              <div className="mt-1 flex items-center justify-between">
                <span className="text-[9px] text-muted-foreground">Approval rate</span>
                <span className={`text-[10px] font-semibold ${(evidence.shadow.approval_rate || 0) >= 80 ? 'text-emerald-300' : (evidence.shadow.approval_rate || 0) >= 60 ? 'text-amber-300' : 'text-red-300'}`}>
                  {evidence.shadow.approval_rate || 0}%
                </span>
              </div>
            </div>
          )}
        </>
      )}

      {reasons.length > 0 && (
        <div className="mt-2 space-y-0.5">
          {reasons.slice(0, 3).map((r, i) => (
            <div key={i} className="flex items-start gap-1 text-[10px] text-muted-foreground">
              <CheckCircle2 className="mt-0.5 h-2.5 w-2.5 shrink-0 text-emerald-400" />
              <span>{r}</span>
            </div>
          ))}
        </div>
      )}

      {blocking.length > 0 && (
        <div className="mt-1.5 space-y-0.5">
          {blocking.slice(0, 3).map((b, i) => (
            <div key={i} className="flex items-start gap-1 text-[10px] text-amber-300">
              <XCircle className="mt-0.5 h-2.5 w-2.5 shrink-0" />
              <span>{b}</span>
            </div>
          ))}
        </div>
      )}

      {error && <p className="mt-2 text-[10px] text-red-400">{error}</p>}

      {eligible && isAdmin && nextLevel && (
        <button
          onClick={handleApprove}
          disabled={approving}
          className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-md border border-gold/40 bg-gold/15 px-2.5 py-1.5 text-[11px] font-medium text-gold transition-colors hover:bg-gold/25 disabled:opacity-50"
        >
          {approving ? <Loader2 className="h-3 w-3 animate-spin" /> : <ChevronRight className="h-3 w-3" />}
          Approve upgrade to {nextLevel.replace(/_/g, " ")}
        </button>
      )}

      {eligible && !isAdmin && (
        <p className="mt-2 text-[10px] text-muted-foreground">Only a BOT admin can approve this upgrade.</p>
      )}
    </div>
  );
}