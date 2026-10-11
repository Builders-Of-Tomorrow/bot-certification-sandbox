import React from "react";
import { cn } from "@/lib/utils";

export default function StatTile(/** @type {any} */ { label, value, sub, icon: Icon, accent = false, className }) {
  return (
    <div className={cn("bot-card p-5 animate-fade-in", accent && "bot-ring-gold", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
          <p className={cn("mt-2 font-heading text-2xl font-semibold tracking-tightest", accent && "bot-gold-text")}>
            {value}
          </p>
          {sub && <p className="mt-1 text-xs text-muted-foreground truncate">{sub}</p>}
        </div>
        {Icon && (
          <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", accent ? "bot-gradient-gold text-black" : "bg-white/5 text-muted-foreground")}>
            <Icon className="h-4 w-4" />
          </div>
        )}
      </div>
    </div>
  );
}