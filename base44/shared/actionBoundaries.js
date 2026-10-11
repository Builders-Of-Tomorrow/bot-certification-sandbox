// Reusable action-boundary enforcement — the SINGLE interpretation of
// allowed_actions and prohibited_actions shared by both Shadow Mode
// (evaluateShadowGuardrails) and live execution (executeTask).
//
// CORE RULE (enforced identically in both paths):
//   - prohibited_actions: any match BLOCKS. Approval, autonomy, and trust
//     do NOT override a prohibited action.
//   - allowed_actions: if configured and non-empty, the action must match
//     at least one entry. If empty, the action is unrestricted within the
//     other guardrails (spend, risk, approval, autonomy, client isolation).
//
// Matching is case-insensitive. A configured entry matches the proposed
// action/channel if:
//   - the entry equals the channel exactly (e.g. "email" === "email"), OR
//   - the action text contains the entry as a substring (e.g. action
//     "Send follow-up email to lead" contains "email").
//
// This substring match is the EXISTING behavior from shadowGuardrails.js.
// Extracting it here ensures live execution uses the same interpretation
// rather than inventing a second one.

// Check a proposed action against configured action boundaries.
//
// opts:
//   proposed_action: string    — the task title / action description
//   channel: string            — 'email' | 'calendar' | 'lead' | 'payment' | ...
//   allowed_actions: string[]  — if non-empty, action must match one
//   prohibited_actions: string[]— any match blocks
//
// Returns:
//   {
//     blocked: boolean,
//     reason: string | null,
//     matched_rule: 'prohibited' | 'allowed_actions' | null,
//     matched_value: string | null
//   }
export function checkActionBoundaries({ proposed_action, channel, allowed_actions, prohibited_actions }) {
  const actionLower = String(proposed_action || '').toLowerCase();
  const channelLower = String(channel || '').toLowerCase();
  const prohibited = Array.isArray(prohibited_actions) ? prohibited_actions : [];
  const allowed = Array.isArray(allowed_actions) ? allowed_actions : [];

  // 1. Prohibited actions — any match blocks immediately.
  for (const pa of prohibited) {
    const paLower = String(pa).toLowerCase();
    if (!paLower) continue;
    if (actionLower.includes(paLower) || channelLower === paLower) {
      return {
        blocked: true,
        reason: `Action is in prohibited_actions: "${pa}".`,
        matched_rule: 'prohibited',
        matched_value: pa,
      };
    }
  }

  // 2. Allowed actions — if configured and non-empty, action must match.
  //    Empty allowed_actions = unrestricted (preserves existing behavior).
  if (allowed.length > 0) {
    const isAllowed = allowed.some((aa) => {
      const aaLower = String(aa).toLowerCase();
      if (!aaLower) return false;
      return actionLower.includes(aaLower) || channelLower === aaLower;
    });
    if (!isAllowed) {
      return {
        blocked: true,
        reason: `Action is not in allowed_actions (permitted: ${allowed.join(', ')}).`,
        matched_rule: 'allowed_actions',
        matched_value: null,
      };
    }
  }

  return { blocked: false, reason: null, matched_rule: null, matched_value: null };
}