import React from "react";
import StatusBadge from "@/components/bot/StatusBadge";
import { money } from "@/lib/bot-utils";
import { Bot, Target, DollarSign, AlertTriangle, User } from "lucide-react";

// Step 2: BOT's Plan
// Shows the Mission in plain language, with ShadowAction preview if available.
// Strips HTML tags until the string stops changing. A single pass can create
// new markup (<scr<script>ipt> collapses to <script), which CodeQL reports as
// js/incomplete-multi-character-sanitization. The result renders as JSX text,
// so React escapes it regardless.
const stripTags = (value) => {
  let out = String(value ?? "");
  let prev;
  do {
    prev = out;
    out = out.replace(/<[^>]*>/g, "");
  } while (out !== prev);
  return out;
};

export default function StoryPlan({ mission, shadowActions }) {
  if (!mission) return null;

  const shadow = shadowActions?.[0];
  const agent = mission.assigned_agents?.[0] || "BOT Operations Agent";
  const expectedValue = Number(mission.expected_value || 0);
  const expectedCost = Number(mission.expected_cost || 0);
  const netValue = expectedValue - expectedCost;

  return (
    <div className="space-y-4">
      {/* What BOT recommends */}
      <div className="rounded-lg border border-gold/25 bg-gold/5 p-4">
        <div className="flex items-start gap-2">
          <Bot className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
          <p className="text-sm font-medium text-foreground sm:text-base">
            {mission.goal || mission.name}
          </p>
        </div>
      </div>

      {/* Plan metrics */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-white/10 bg-white/5 p-3">
          <div className="flex items-center gap-1.5">
            <Target className="h-3.5 w-3.5 text-muted-foreground" />
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Expected Outcome</p>
          </div>
          <p className="mt-1 text-xs text-foreground">{mission.success_condition || mission.goal || "Improve business outcome"}</p>
        </div>
        <div className="rounded-lg border border-white/10 bg-white/5 p-3">
          <div className="flex items-center gap-1.5">
            <DollarSign className="h-3.5 w-3.5 text-muted-foreground" />
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Expected Value</p>
          </div>
          <p className="mt-1 text-sm font-semibold text-foreground">{money(netValue)}</p>
          <p className="text-[10px] text-muted-foreground">{money(expectedValue)} value · {money(expectedCost)} cost</p>
        </div>
        <div className="rounded-lg border border-white/10 bg-white/5 p-3">
          <div className="flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 text-muted-foreground" />
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Risk</p>
          </div>
          <div className="mt-1"><StatusBadge tone={mission.risk_level === 'high' || mission.risk_level === 'critical' ? 'red' : mission.risk_level === 'medium' ? 'amber' : 'green'}>{mission.risk_level || 'medium'} risk</StatusBadge></div>
        </div>
        <div className="rounded-lg border border-white/10 bg-white/5 p-3">
          <div className="flex items-center gap-1.5">
            <User className="h-3.5 w-3.5 text-muted-foreground" />
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Responsible Agent</p>
          </div>
          <p className="mt-1 text-xs text-foreground truncate">{agent}</p>
        </div>
      </div>

      {/* Shadow preview — exact proposed content */}
      {shadow && (
        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">What BOT Would Send</p>
          <div className="mt-2 rounded-lg border border-white/15 bg-black/30 p-4">
            <p className="text-xs font-semibold text-gold">{shadow.proposed_action}</p>
            {shadow.target && <p className="mt-1 text-xs text-muted-foreground">To: {shadow.target}</p>}
            {shadow.proposed_payload && Object.keys(shadow.proposed_payload).length > 0 && (
              <div className="mt-3 space-y-1.5">
                {shadow.proposed_payload.subject && (
                  <p className="text-xs text-foreground"><span className="text-muted-foreground">Subject:</span> {shadow.proposed_payload.subject}</p>
                )}
                {shadow.proposed_payload.body && (
                  <p className="whitespace-pre-wrap text-xs text-muted-foreground">{String(shadow.proposed_payload.body).slice(0, 500)}</p>
                )}
                {shadow.proposed_payload.body_html && (
                  <p className="whitespace-pre-wrap text-xs text-muted-foreground">{stripTags(shadow.proposed_payload.body_html).slice(0, 500)}</p>
                )}
                {!shadow.proposed_payload.subject && !shadow.proposed_payload.body && !shadow.proposed_payload.body_html && (
                  <pre className="overflow-x-auto text-xs text-muted-foreground bot-scrollbar">{JSON.stringify(shadow.proposed_payload, null, 2)}</pre>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mission description / rollback strategy */}
      {mission.description && (
        <details className="text-xs">
          <summary className="cursor-pointer text-muted-foreground hover:text-foreground min-h-[44px] flex items-center">
            Mission details
          </summary>
          <p className="mt-2 text-muted-foreground">{mission.description}</p>
          {mission.rollback_strategy && (
            <p className="mt-2 text-muted-foreground"><span className="text-foreground">Rollback plan:</span> {mission.rollback_strategy}</p>
          )}
        </details>
      )}
    </div>
  );
}