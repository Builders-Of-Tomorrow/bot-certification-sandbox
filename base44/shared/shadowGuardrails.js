// Shadow Mode guardrail evaluation — the safety layer that lets BOT prove
// its execution logic WITHOUT causing any external side effect.
//
// This module evaluates the SAME guardrails as live execution (executeTask)
// but instead of executing, it returns WOULD ALLOW / WOULD BLOCK with reasons.
//
// SAFETY: This module NEVER calls an external API. It only reads entity
// records (TrustProfile, BusinessProfile) and evaluates guardrail values.

import { AUTONOMY_RANK, maxAutonomyFor } from './trust.js';
import { checkActionBoundaries } from './actionBoundaries.js';

// ─────────────────────────────────────────────────────────────────────────
// Evaluate all guardrails for a proposed shadow action.
//
// Returns:
//   {
//     would_allow: boolean,         — true if ALL guardrails pass
//     block_reasons: string[],      — reasons live execution would be blocked
//     guardrails: object,           — snapshot of all guardrail values
//     approvals_required: string[]  — approvals that WOULD be needed
//   }
//
// This function performs NO external side effect. It only reads entity records.
// ─────────────────────────────────────────────────────────────────────────
export async function evaluateShadowGuardrails(base44, opts) {
  const {
    user,
    business_profile_id,
    capability,
    channel,
    proposed_action,
    estimated_cost = 0,
    risk_score = 0,
    task = null,
    mission = null,
  } = opts;

  const guardrails = {
    autonomy_level: null,
    max_autonomy: null,
    trust_ceiling: null,
    allowed_spend: null,
    max_risk_score: null,
    allowed_actions: [],
    prohibited_actions: [],
    required_approvals: [],
    client_isolation: false,
    sales_closer_blocked: false,
    safety_center: true,
  };

  const block_reasons = [];
  const approvals_required = [];

  // 1. Sales Closers can never execute tasks
  if (user?.role === 'sales_closer') {
    block_reasons.push('Sales Closers cannot execute tasks.');
    guardrails.sales_closer_blocked = true;
  }

  // 2. Client isolation — must have a business workspace
  if (!business_profile_id) {
    block_reasons.push('No business workspace — action is not client-scoped.');
  } else {
    guardrails.client_isolation = true;
  }

  // 3. Load TrustProfile for this capability
  if (capability && business_profile_id) {
    const trustProfiles = await base44.entities.TrustProfile.filter(
      { capability, business_profile_id },
      '-created_date',
      1
    ).catch(() => []);
    const trust = trustProfiles?.[0];

    if (trust) {
      guardrails.autonomy_level = trust.autonomy_level || 'observe';
      guardrails.max_autonomy = maxAutonomyFor(capability);
      guardrails.trust_ceiling = trust.trust_ceiling;
      guardrails.allowed_spend = trust.allowed_spend;
      guardrails.max_risk_score = trust.max_risk_score;
      guardrails.allowed_actions = trust.allowed_actions || [];
      guardrails.prohibited_actions = trust.prohibited_actions || [];

      // Check autonomy vs MAX_AUTONOMY
      const maxAuto = guardrails.max_autonomy;
      const currentAuto = guardrails.autonomy_level;
      if (maxAuto && AUTONOMY_RANK[currentAuto] > AUTONOMY_RANK[maxAuto]) {
        block_reasons.push(
          `Autonomy level "${currentAuto}" exceeds maximum "${maxAuto}" for capability "${capability}".`
        );
      }

      // Check spend limit (0 means "not set" — no enforcement, matching executeTask)
      const spendLimit = Number(trust.allowed_spend) || 0;
      if (spendLimit > 0 && Number(estimated_cost) > spendLimit) {
        block_reasons.push(
          `Estimated cost (${estimated_cost}) exceeds allowed spend (${spendLimit}).`
        );
      }

      // Check risk limit (0 means "not set" — no enforcement, matching executeTask)
      const riskLimit = Number(trust.max_risk_score) || 0;
      if (riskLimit > 0 && Number(risk_score) > riskLimit) {
        block_reasons.push(
          `Risk score (${risk_score}) exceeds max risk (${riskLimit}).`
        );
      }

      // Check prohibited_actions and allowed_actions via the shared
      // action-boundary interpreter (same logic as live execution).
      const trustBoundary = checkActionBoundaries({
        proposed_action,
        channel,
        allowed_actions: guardrails.allowed_actions,
        prohibited_actions: guardrails.prohibited_actions,
      });
      if (trustBoundary.blocked) {
        block_reasons.push(trustBoundary.reason);
      }
    }
  }

  // 4. Load BusinessProfile for prohibited/excluded actions
  if (business_profile_id) {
    const profile = await base44.entities.BusinessProfile.get(business_profile_id).catch(() => null);
    if (profile) {
      const profileBoundary = checkActionBoundaries({
        proposed_action,
        channel: '', // BusinessProfile checks are action-text only (no channel match)
        allowed_actions: [],
        prohibited_actions: [...(profile.excluded_actions || []), ...(profile.prohibited_actions || [])],
      });
      if (profileBoundary.blocked) {
        block_reasons.push(`Action is prohibited by business profile: "${profileBoundary.matched_value}".`);
      }
    }
  }

  // 5. Required approvals — record but do not block
  // (Approvals are a requirement for live execution, not a guardrail block)
  if (task?.approval_required || task?.requires_approval || mission?.approval_required) {
    approvals_required.push('Owner approval required before live execution.');
    guardrails.required_approvals = ['owner_approval'];
  }

  // All missions require approval before execution (assertMissionApproval)
  if (mission && !approvals_required.length) {
    approvals_required.push('Mission approval required before live execution.');
    guardrails.required_approvals = ['mission_approval'];
  }

  const would_allow = block_reasons.length === 0;

  return { would_allow, block_reasons, guardrails, approvals_required };
}