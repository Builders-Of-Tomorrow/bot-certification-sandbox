import React from "react";
import { cn } from "@/lib/utils";

// Horizontal scrollable tab strip — works on mobile (scroll) and desktop.
export default function SalesTabNav({ tabs, active, onChange }) {
  return (
    <nav
      aria-label="Sales workspace sections"
      className="bot-scrollbar flex gap-1 overflow-x-auto border-b border-border bg-background/95 px-2 py-2"
    >
      {tabs.map((t) => (
        <button
          key={t.id}
          onClick={() => onChange(t.id)}
          aria-current={active === t.id ? "page" : undefined}
          className={cn(
            "whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
            active === t.id
              ? "bg-gold/10 text-gold"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          {t.label}
        </button>
      ))}
    </nav>
  );
}