import React from "react";
import { cn } from "@/lib/utils";

const TONES = {
  gold: "bg-gold/15 text-gold border-gold/30",
  green: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  red: "bg-red-500/15 text-red-300 border-red-500/30",
  amber: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  blue: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  violet: "bg-violet-500/15 text-violet-300 border-violet-500/30",
  slate: "bg-white/5 text-muted-foreground border-white/15"
};

export default function StatusBadge(/** @type {any} */ { tone = "slate", children, className }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize", TONES[tone] || TONES.slate, className)}>
      {children}
    </span>
  );
}

export function toneForStatus(status) {
  const map = {
    proposed: "blue", planning: "blue", awaiting_approval: "amber", approved: "gold",
    running: "green", monitoring: "green", completed: "green", partially_successful: "amber",
    failed: "red", cancelled: "slate", rolled_back: "red",
    pending: "amber", rejected: "red", modified: "violet", expired: "slate",
    not_started: "slate", in_progress: "blue", on_track: "green", at_risk: "amber", achieved: "green", missed: "red",
    observe: "slate", recommend: "blue", guarded_autopilot: "amber", managed_autopilot: "green",
    low: "green", medium: "amber", high: "red", critical: "red"
  };
  return map[status] || "slate";
}