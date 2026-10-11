import { base44 } from "@/api/base44Client";

// Per-user explicit selection storage. Shared with ClientContext so the
// shell and legacy page loaders resolve to the same authorized client.
export const CLIENT_SELECTION_KEY = "bot_active_profile_v1";

export async function getAccessibleBusinessProfiles() {
  const user = await base44.auth.me();
  const profiles = (await base44.entities.BusinessProfile.list("-updated_date", 100)) || [];
  // RLS already restricts reads to owner/admin; filter is a safety net.
  return profiles.filter((p) => p.created_by_id === user?.id || user?.role === "admin");
}

// Resolve the active business profile through EXPLICIT selection only.
// Never guesses by most-recently-updated. Returns null when ambiguous
// (the shell must require selection) or when the user has no clients.
export async function getActiveBusinessProfile() {
  const user = await base44.auth.me();
  const profiles = await getAccessibleBusinessProfiles();
  if (!profiles.length) return null;
  const stored = user?.id ? localStorage.getItem(`${CLIENT_SELECTION_KEY}:${user.id}`) : null;
  const valid = stored && profiles.find((p) => p.id === stored);
  if (valid) return valid;
  if (profiles.length === 1) return profiles[0];
  return null; // ambiguous — shell requires explicit selection
}

export async function scopedList(entityName, businessProfileId, sort = "-created_date", limit = 100, extra = {}) {
  if (!businessProfileId) return [];
  return (await base44.entities[entityName].filter({ business_profile_id: businessProfileId, ...extra }, sort, limit)) || [];
}

export function isTerminalLead(status) {
  return status === "won" || status === "lost";
}