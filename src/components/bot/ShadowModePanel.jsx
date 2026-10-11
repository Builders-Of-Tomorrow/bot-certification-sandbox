import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import StatusBadge from "@/components/bot/StatusBadge";
import { Eye, Shield, Check, X, Edit3, AlertTriangle, Lock } from "lucide-react";

const CHANNEL_LABELS = {
  email: "Email",
  calendar: "Calendar",
  lead: "CRM / Lead",
  payment: "Payment / Spend",
  publish: "Publish / Content",
  booking: "Booking",
  other: "Other",
};

export default function ShadowModePanel({ missionId, shadowActions, onEvaluated }) {
  const [evaluating, setEvaluating] = useState(null);
  const [correcting, setCorrecting] = useState(null);
  const [correctedAction, setCorrectedAction] = useState("");
  const [correctedPayload, setCorrectedPayload] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submitEvaluation = async (shadowId, decision, extra = {}) => {
    setSubmitting(true);
    setError("");
    try {
      const payload = { shadow_action_id: shadowId, decision, ...extra };
      const res = await base44.functions.invoke("evaluateShadowDecision", payload);
      if (res?.data?.error) throw new Error(res.data.error);
      setEvaluating(null);
      setCorrecting(null);
      setCorrectedAction("");
      setCorrectedPayload("");
      setReason("");
      if (onEvaluated) onEvaluated();
    } catch (e) {
      setError(e?.response?.data?.error || e?.message || "Could not evaluate decision.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCorrect = async (shadow) => {
    if (!correctedAction.trim()) {
      setError("A corrected action description is required.");
      return;
    }
    let parsedPayload = null;
    if (correctedPayload.trim()) {
      try {
        parsedPayload = JSON.parse(correctedPayload);
      } catch (_) {
        setError("Corrected payload must be valid JSON or left blank.");
        return;
      }
    }
    await submitEvaluation(shadow.id, "corrected", {
      corrected_action: correctedAction,
      corrected_payload: parsedPayload,
      reason,
    });
  };

  if (!shadowActions || shadowActions.length === 0) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 rounded-lg border border-gold/40 bg-gold/10 px-4 py-3">
          <Eye className="h-4 w-4 text-gold" />
          <span className="text-sm font-semibold text-gold">SHADOW MODE</span>
          <span className="text-xs text-muted-foreground">— NO EXTERNAL ACTION WILL BE TAKEN</span>
        </div>
        <p className="text-sm text-muted-foreground">No shadow actions have been generated for this mission yet.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* SHADOW MODE banner */}
      <div className="flex items-center gap-2 rounded-lg border border-gold/40 bg-gold/10 px-4 py-3">
        <Eye className="h-4 w-4 text-gold" />
        <span className="text-sm font-semibold text-gold">SHADOW MODE</span>
        <span className="text-xs text-muted-foreground">— NO EXTERNAL ACTION WILL BE TAKEN</span>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2 text-sm text-red-200">{error}</div>
      )}

      {/* Shadow actions */}
      {shadowActions.map((shadow, idx) => {
        const eval_decision = shadow.evaluation?.decision || "pending";
        const isEvaluated = eval_decision !== "pending";
        const isCorrecting = correcting === shadow.id;

        return (
          <div key={shadow.id} className="bot-card overflow-hidden">
            <div className="border-b border-gold/15 bg-gold/5 px-4 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Lock className="h-3.5 w-3.5 text-gold" />
                  <span className="font-heading text-sm font-semibold text-gold">
                    Shadow Action {idx + 1}
                  </span>
                  <StatusBadge tone="gold">{CHANNEL_LABELS[shadow.channel] || shadow.channel}</StatusBadge>
                </div>
                <StatusBadge tone={isEvaluated ? (eval_decision === "approved" ? "green" : eval_decision === "rejected" ? "red" : "violet") : "slate"}>
                  {isEvaluated ? eval_decision : "pending review"}
                </StatusBadge>
              </div>
            </div>

            <div className="space-y-3 p-4">
              {/* Proposed Action */}
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Proposed Action</p>
                <p className="text-sm text-foreground">{shadow.proposed_action}</p>
                {shadow.target && (
                  <p className="mt-1 text-xs text-muted-foreground">Target: {shadow.target}</p>
                )}
              </div>

              {/* Proposed Payload */}
              {shadow.proposed_payload && Object.keys(shadow.proposed_payload).length > 0 && (
                <div>
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Proposed Payload</p>
                  <pre className="max-h-48 overflow-auto rounded-lg border border-white/10 bg-black/30 p-3 text-xs text-muted-foreground bot-scrollbar">
                    {JSON.stringify(shadow.proposed_payload, null, 2)}
                  </pre>
                </div>
              )}

              {/* Expected metrics */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded-lg border border-white/10 bg-white/5 px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Expected Value</p>
                  <p className="text-sm font-semibold text-foreground">${Number(shadow.expected_business_value || 0).toLocaleString()}</p>
                </div>
                <div className="rounded-lg border border-white/10 bg-white/5 px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Expected Cost</p>
                  <p className="text-sm font-semibold text-foreground">${Number(shadow.expected_cost || 0).toLocaleString()}</p>
                </div>
                <div className="rounded-lg border border-white/10 bg-white/5 px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Risk Score</p>
                  <p className="text-sm font-semibold text-foreground">{Number(shadow.calculated_risk || 0)}/100</p>
                </div>
                <div className="rounded-lg border border-white/10 bg-white/5 px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Expected Outcome</p>
                  <p className="text-xs text-muted-foreground line-clamp-2">{shadow.expected_outcome || "—"}</p>
                </div>
              </div>

              {/* Guardrail Result */}
              <div className={`rounded-lg border px-3 py-2.5 ${shadow.would_allow ? "border-emerald-500/30 bg-emerald-500/10" : "border-red-500/30 bg-red-500/10"}`}>
                <div className="flex items-center gap-2">
                  <Shield className={`h-4 w-4 ${shadow.would_allow ? "text-emerald-400" : "text-red-400"}`} />
                  <span className={`text-sm font-semibold ${shadow.would_allow ? "text-emerald-300" : "text-red-300"}`}>
                    {shadow.would_allow ? "WOULD ALLOW" : "WOULD BLOCK"}
                  </span>
                </div>
                {shadow.block_reasons && shadow.block_reasons.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {shadow.block_reasons.map((r, i) => (
                      <li key={i} className="flex items-start gap-1.5 text-xs text-red-200">
                        <AlertTriangle className="mt-0.5 h-3 w-3 flex-shrink-0" />
                        {r}
                      </li>
                    ))}
                  </ul>
                )}
                {shadow.approvals_required && shadow.approvals_required.length > 0 && (
                  <div className="mt-2 border-t border-white/10 pt-2">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Approvals Required</p>
                    {shadow.approvals_required.map((a, i) => (
                      <p key={i} className="text-xs text-amber-300">{a}</p>
                    ))}
                  </div>
                )}
              </div>

              {/* Guardrails evaluated */}
              {shadow.guardrails_evaluated && (
                <details className="text-xs">
                  <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                    Guardrail details
                  </summary>
                  <pre className="mt-2 max-h-40 overflow-auto rounded-lg border border-white/10 bg-black/30 p-3 text-xs text-muted-foreground bot-scrollbar">
                    {JSON.stringify(shadow.guardrails_evaluated, null, 2)}
                  </pre>
                </details>
              )}

              {/* Evaluation controls */}
              {!isEvaluated && !isCorrecting && (
                <div className="flex flex-wrap gap-2 border-t border-white/10 pt-3">
                  <Button
                    size="sm"
                    onClick={() => submitEvaluation(shadow.id, "approved")}
                    disabled={submitting}
                    className="bg-emerald-600 text-white hover:bg-emerald-700"
                  >
                    <Check className="mr-1.5 h-3.5 w-3.5" /> Approve Decision
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => submitEvaluation(shadow.id, "rejected")}
                    disabled={submitting}
                    className="border-red-500/40 text-red-300 hover:bg-red-500/10"
                  >
                    <X className="mr-1.5 h-3.5 w-3.5" /> Reject Decision
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setCorrecting(shadow.id);
                      setCorrectedAction(shadow.proposed_action);
                  }}
                    disabled={submitting}
                  >
                    <Edit3 className="mr-1.5 h-3.5 w-3.5" /> Correct Decision
                  </Button>
                </div>
              )}

              {/* Correct form */}
              {isCorrecting && (
                <div className="space-y-3 border-t border-white/10 pt-3">
                  <div className="space-y-1.5">
                    <Label>Corrected Action</Label>
                    <Textarea
                      rows={2}
                      value={correctedAction}
                      onChange={(e) => setCorrectedAction(e.target.value)}
                      placeholder="What should BOT have done instead?"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Corrected Payload (JSON, optional)</Label>
                    <Textarea
                      rows={4}
                      value={correctedPayload}
                      onChange={(e) => setCorrectedPayload(e.target.value)}
                      placeholder="{}"
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Reason (optional)</Label>
                    <Input
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Why is this correction needed?"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => handleCorrect(shadow)} disabled={submitting}>
                      {submitting ? "Saving…" : "Save Correction"}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => { setCorrecting(null); setCorrectedAction(""); setCorrectedPayload(""); setReason(""); }}>
                      Cancel
                    </Button>
                  </div>
                </div>
              )}

              {/* Evaluation result */}
              {isEvaluated && (
                <div className="rounded-lg border border-white/10 bg-white/5 px-3 py-2">
                  <div className="flex items-center gap-2">
                    <StatusBadge tone={eval_decision === "approved" ? "green" : eval_decision === "rejected" ? "red" : "violet"}>
                      {eval_decision}
                    </StatusBadge>
                    <span className="text-xs text-muted-foreground">
                      by {shadow.evaluation?.evaluated_by || "—"} at {shadow.evaluation?.evaluated_at ? new Date(shadow.evaluation.evaluated_at).toLocaleString() : "—"}
                    </span>
                  </div>
                  {eval_decision === "corrected" && shadow.evaluation?.corrected_action && (
                    <div className="mt-2">
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Corrected Action</p>
                      <p className="text-sm text-foreground">{shadow.evaluation.corrected_action}</p>
                      {shadow.evaluation.correction_reason && (
                        <p className="mt-1 text-xs text-muted-foreground">Reason: {shadow.evaluation.correction_reason}</p>
                      )}
                    </div>
                  )}
                  <p className="mt-2 text-xs text-muted-foreground">
                    Original proposed action preserved: "{shadow.proposed_action}"
                  </p>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}