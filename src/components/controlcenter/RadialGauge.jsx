import React from "react";

export default function RadialGauge({
  value,
  label,
  size = 108,
  tone = "gold",
  valueSuffix = "%",
}) {
  const numeric = Number(value);
  const hasValue = Number.isFinite(numeric);
  const clamped = hasValue ? Math.max(0, Math.min(100, numeric)) : 0;
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const toneClass =
    tone === "success"
      ? "text-success"
      : tone === "amber"
      ? "text-amber-300"
      : tone === "alert"
      ? "text-alert"
      : "text-gold";

  return (
    <div
      className="relative grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={hasValue ? `${label}: ${Math.round(clamped)}${valueSuffix}` : `${label}: not available`}
    >
      <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="7"
        />
        {hasValue && (
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className={toneClass}
          />
        )}
        <circle
          cx="50"
          cy="50"
          r="33"
          fill="none"
          stroke="rgba(230,199,106,0.10)"
          strokeWidth="1"
          strokeDasharray="2 4"
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className={`font-heading text-2xl font-bold ${hasValue ? toneClass : "text-muted-foreground"}`}>
          {hasValue ? `${Math.round(clamped)}${valueSuffix}` : "—"}
        </span>
        <span className="mt-0.5 max-w-[72px] text-[9px] uppercase leading-tight tracking-[0.12em] text-muted-foreground">
          {label}
        </span>
      </div>
    </div>
  );
}
