import React from "react";
import { cn } from "@/lib/utils";
import StatusBadge from "@/components/bot/StatusBadge";

// Timeline wrapper for each step of the Mission Story.
// Creates a vertical progression with step indicators and connecting lines.
export default function StorySection({ step, icon: Icon, title, subtitle, status = null, children, isLast = false }) {
  return (
    <div className="relative flex gap-3 sm:gap-4">
      {/* Step indicator + connecting line */}
      <div className="flex flex-col items-center">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gold/40 bg-gold/10 text-gold">
          <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
        </div>
        {!isLast && <div className="mt-1 w-px flex-1 bg-gradient-to-b from-gold/25 to-transparent" />}
      </div>

      {/* Content */}
      <div className={cn("min-w-0 flex-1", !isLast && "pb-6 sm:pb-8")}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.15em] text-gold/70">Step {step}</span>
          {status && <StatusBadge tone={status.tone}>{status.label}</StatusBadge>}
        </div>
        <h2 className="mt-1 font-heading text-base font-semibold tracking-tight sm:text-lg">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
        <div className="mt-3 sm:mt-4">{children}</div>
      </div>
    </div>
  );
}