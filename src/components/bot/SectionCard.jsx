import React from "react";
import { cn } from "@/lib/utils";

export default function SectionCard(/** @type {any} */ { title, description, action, children, className, bodyClassName }) {
  return (
    <section className={cn("bot-card overflow-hidden animate-fade-in", className)}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="min-w-0">
            {title && <h2 className="font-heading text-sm font-semibold tracking-tight">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={cn("p-5", bodyClassName)}>{children}</div>
    </section>
  );
}