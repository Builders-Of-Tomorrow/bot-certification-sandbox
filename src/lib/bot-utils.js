export const money = (n) =>
  n == null || isNaN(n) ? "$0" : "$" + Number(n).toLocaleString(undefined, { maximumFractionDigits: 0 });

export const pct = (n) =>
  n == null || isNaN(n) ? "0%" : Math.round(n) + "%";

export const scoreTone = (s) => (s >= 75 ? "green" : s >= 50 ? "amber" : "red");

export const startOfMonth = () => {
  const d = new Date();
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  return d;
};

export const startOfWeek = () => {
  const d = new Date();
  const day = (d.getDay() + 6) % 7; // Monday-based
  d.setDate(d.getDate() - day);
  d.setHours(0, 0, 0, 0);
  return d;
};

export const rangeStart = (range) => {
  const now = new Date();
  switch (range) {
    case "week": return startOfWeek();
    case "month": return startOfMonth();
    case "90d": { const d = new Date(now); d.setDate(d.getDate() - 90); return d; }
    case "year": { const d = new Date(now); d.setFullYear(d.getFullYear() - 1); return d; }
    default: return new Date(0);
  }
};

// Platform bug workaround: `is_sample: true` is always stored as `false` by the
// entity layer, so the `is_sample` filter cannot exclude onboarding records.
// Until the platform fixes this, identify onboarding missions by their
// canonical name so metrics exclude them.
export const isOnboardingMission = (m) => m?.name === "Complete onboarding";

// Production eligibility — centralizes "what counts as real" so Home, Missions,
// Opportunities, Proof, and aiBrain stay consistent. The is_sample filter is
// applied at query level; these helpers add a secondary client-side check as
// defense-in-depth against the platform bug where boolean responses display
// false even when true is stored.
export const isProductionMission = (m) => !isOnboardingMission(m);
export const isProductionOpportunity = (o) => o?.source !== "test";
export const isProductionProof = (p) =>
  p?.source === "real" && !p?.rollback_id && !p?.disputed;