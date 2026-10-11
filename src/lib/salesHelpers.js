// Derived-data helpers for the Sales Workspace. All functions are pure and
// operate on the closer's already-loaded leads/conversations (RLS-scoped).
import { money } from "@/lib/bot-utils";

export { money };

export function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

export function isTerminal(lead) {
  return lead?.status === "won" || lead?.status === "lost";
}

export function activeLeads(leads) {
  return (leads || []).filter((l) => !isTerminal(l));
}

export function followupsDue(leads) {
  const t = todayStr();
  return activeLeads(leads)
    .filter((l) => l.next_follow_up && l.next_follow_up <= t)
    .sort((a, b) => String(a.next_follow_up || "").localeCompare(String(b.next_follow_up || "")));
}

export function demosToday(leads) {
  const t = todayStr();
  return (leads || []).filter((l) => l.demo_at && String(l.demo_at).slice(0, 10) === t);
}

export function demoLeads(leads) {
  return (leads || [])
    .filter((l) => l.demo_status === "booked" || l.demo_status === "completed")
    .sort((a, b) => String(b.demo_at || "").localeCompare(String(a.demo_at || "")));
}

export function wonLeads(leads) {
  return (leads || []).filter((l) => l.status === "won");
}

export const PIPELINE_STAGES = [
  "new_lead", "qualified", "ready_to_call", "contacted", "follow_up",
  "discovery", "proposal", "negotiation", "won", "lost",
];

export function stageLabel(s) {
  return String(s || "").replace(/_/g, " ");
}

export function groupByStage(leads) {
  const map = {};
  for (const s of PIPELINE_STAGES) map[s] = [];
  for (const l of leads || []) {
    const s = map[l.status] ? l.status : "new_lead";
    map[s].push(l);
  }
  return map;
}

export function fmtDate(d) {
  if (!d) return "—";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return String(d);
  return dt.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function fmtDateTime(d) {
  if (!d) return "—";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return String(d);
  return dt.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}