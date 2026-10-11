import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import StatusBadge from "@/components/bot/StatusBadge";
import { Eye, Shield, Check, X, Edit3, AlertTriangle, Lock } from "lucide-react";

// Step 4: Shadow Mode
// Shows that BOT tested this decision safely, with owner evaluation controls.
// Reuses the existing evaluateShadowDecision backend — no new evaluation system.
export default function StoryShadow({ shadowActions, missionId, businessProfileId, onEvaluated }) {
  const [submitting, setSubmitting] = useState(null);
  const [error, setError] = useState("");

  const submitEval = async (shadowId, decision) => {
    setSubmitting(shadowId);
    setError("");
    try {
      const res = await base44.functions.invoke("evaluateShadowDecision", { shadow_action_id: shadowId, decision });
      if (res?.data?.error) throw new Error(res.data.error);
      if (onEvaluated) await onEvaluated();
    } catch (e) {
      setError(e?.response?.data?.error || e?.message || "Could not evaluate decision.");
    } finally {
      setSubmitting(null);
    }
  };

  if (!shadowActions || shadowActions.length === 0) {
    return (
      <div className="rounded-lg border border-white/10 bg-white/5 p-4">
        <p className="text-sm text-muted-foreground">
          BOT has not tested this decision in Shadow Mode yet. When BOT generates a shadow plan, you'll be able to
          review the exact proposed action here before anything is approved for live execution.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Shadow Mode banner */}
      <div className="flex items-center gap-2 rounded-lg border border-gold/40 bg-gold/10 px-4 py-3">
        <Eye className="h-4 w-4 text-gold" />
        <span className="text-sm font-semibold text-gold">SHADOW MODE</span>
        <span className="text-xs text-muted-foreground">— NO EXTERNAL ACTION WAS TAKEN</span>
      </div>

      <p className="text-sm text-muted-foreground">
        BOT tested this decision safely. No customer was contacted and no external action was taken.
        Review BOT's decision below.
      </p>

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">{error}</div>
      )}

      {shadowActions.map((shadow, idx) => {
        const decision = shadow.evaluation?.decision || "pending";
        const isEvaluated = decision !== "pending";

        return (
          <div key={shadow.id} className="rounded-lg border border-white/15 bg-black/20 overflow-hidden">
            {/* Header */}
            <div className="border-b border-gold/15 bg-gold/5 px-3 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Lock className="h-3.5 w-3.5 text-gold shrink-0" />
                  <span className="font-heading text-sm font-semibold text-gold truncate">
                    Shadow Decision {idx + 1}
                  </span>
                </div>
                <StatusBadge tone={isEvaluated ? (decision === "approved" ? "green" : decision === "rejected" ? "red" : "violet") : "slate"}>
                  {isEvaluated ? decision : "pending"}
                </StatusBadge>
              </div>
            </div>

            <div className="space-y-3 p-3">
              {/* Proposed action */}
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">BOT's Proposed Action</p>
                <p className="mt-1 text-sm text-foreground">{shadow.proposed_action}</p>
                {shadow.target && <p className="mt-1 text-xs text-muted-foreground">Target: {shadow.target}</p>}
              </div>

              {/* Guardrail result */}
              <div className={`rounded-lg border px-3 py-2 ${shadow.would_allow ? "border-emerald-500/30 bg-emerald-500/10" : "border-red-500/30 bg-red-500/10"}`}>
                <div className="flex items-center gap-2">
                  <Shield className={`h-4 w-4 ${shadow.would_allow ? "text-emerald-400" : "text-red-400"}`} />
                  <span className={`text-sm font-semibold ${shadow.would_allow ? "text-emerald-300" : "text-red-300"}`}>
                    {shadow.would_allow ? "Would Be Allowed" : "Would Be Blocked"}
                  </span>
                </div>
                {shadow.block_reasons?.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {shadow.block_reasons.map((r, i) => (
                      <li key={i} className="flex items-start gap-1.5 text-xs text-red-200">
                        <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                        {r}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Owner evaluation controls */}
              {!isEvaluated && (
                <div className="flex flex-wrap gap-2 border-t border-white/10 pt-3">
                  <Button
                    size="sm"
                    onClick={() => submitEval(shadow.id, "approved")}
                    disabled={submitting === shadow.id}
                    className="min-h-[44px] bg-emerald-600 text-white hover:bg-emerald-700"
                  >
                    <Check className="mr-1.5 h-4 w-4" /> Good Decision
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => submitEval(shadow.id, "rejected")}
                    disabled={submitting === shadow.id}
                    className="min-h-[44px] border-red-500/40 text-red-300 hover:bg-red-500/10"
                  >
                    <X className="mr-1.5 h-4 w-4" /> Reject
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => submitEval(shadow.id, "corrected")}
                    disabled={submitting === shadow.id}
                    className="min-h-[44px] border-amber-500/40 text-amber-300 hover:bg-amber-500/10"
                  >
                    <Edit3 className="mr-1.5 h-4 w-4" /> Correct
                  </Button>
                </div>
              )}

              {/* Evaluation result */}
              {isEvaluated && (
                <div className="rounded-lg border border-white/10 bg-white/5 px-3 py-2">
                  <div className="flex items-center gap-2">
                    <StatusBadge tone={decision === "approved" ? "green" : decision === "rejected" ? "red" : "violet"}>
                      {decision === "approved" ? "Good Decision" : decision === "rejected" ? "Rejected" : "Corrected"}
                    </StatusBadge>
                    <span className="text-xs text-muted-foreground">
                      {shadow.evaluation?.evaluated_at ? new Date(shadow.evaluation.evaluated_at).toLocaleDateString() : ""}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}