import React from "react";

export default function SheetField({ label, hint = null, children }) {
  return (
    <div className="ls-row">
      <span className="ls-label">{label}{hint && <span className="ls-muted"> · {hint}</span>}</span>
      {children}
    </div>
  );
}