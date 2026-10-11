import React from "react";
import { cn } from "@/lib/utils";

export default function EmptyState(/** @type {any} */ { icon: Icon, title, description, action, className }) {
  return (
    <div className={cn("flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 px-6 py-12 text-center", className)}>
      {Icon && (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-white/5 text-muted-foreground">
          <Icon className="h-5 w-5" />
        </div>
      )}
      <p className="font-heading text-sm font-medium text-foreground">{title}</p>
      {description && <p className="mt-1.5 max-w-sm text-xs text-muted-foreground">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}