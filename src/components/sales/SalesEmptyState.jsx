import React from "react";

// Shared empty state for sales sections without data.
export default function SalesEmptyState({ icon: Icon, title, description }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      {Icon && (
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-md bg-gold/10 text-gold">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <h2 className="font-heading text-sm font-semibold text-foreground">{title}</h2>
      <p className="mt-1.5 max-w-xs text-xs text-muted-foreground">{description}</p>
    </div>
  );
}