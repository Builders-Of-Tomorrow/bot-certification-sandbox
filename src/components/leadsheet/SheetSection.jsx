import React from "react";

export default function SheetSection({ title, step, children, right = null }) {
  return (
    <section className="px-4 sm:px-6 py-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="ls-h"><span className="ls-muted">{step} · </span>{title}</h2>
        {right}
      </div>
      <hr className="ls-divider mt-2" />
      <div className="mt-3">{children}</div>
    </section>
  );
}