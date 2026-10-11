import React from "react";

export default function PageHeader(/** @type {any} */ { eyebrow, title, subtitle, children }) {
  return (
    <div className="min-w-0 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        {eyebrow && <p className="text-[11px] uppercase tracking-[0.2em] text-gold">{eyebrow}</p>}
        <h1 className="mt-1.5 font-heading text-2xl font-semibold tracking-tightest sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {children && <div className="min-w-0 flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}