import React from "react";

const STAGES = [
  { value: "new_lead", label: "New" },
  { value: "qualified", label: "Qualified" },
  { value: "ready_to_call", label: "Ready" },
  { value: "contacted", label: "Contacted" },
  { value: "follow_up", label: "Follow-up" },
  { value: "discovery", label: "Discovery" },
  { value: "proposal", label: "Proposal" },
  { value: "negotiation", label: "Negotiation" },
  { value: "won", label: "Won" },
];

const GOLD = "#E6C76A";
const MUTED = "rgba(230, 199, 106, 0.35)";

export default function PipelineTracker({ status }) {
  const current = STAGES.findIndex((s) => s.value === status);
  const isLost = status === "lost";
  const activeIndex = isLost ? -1 : (current === -1 ? 0 : current);

  return (
    <div className="w-full min-w-0 max-w-full" style={{ marginBottom: 12 }}>
      <div role="region" aria-label="Pipeline stages" tabIndex={0} style={{ overflowX: "auto", paddingBottom: 6, touchAction: "pan-x pan-y" }} className="bot-scrollbar w-full min-w-0 max-w-full">
        <div style={{ display: "flex", alignItems: "flex-start", minWidth: 560 }}>
          {STAGES.map((s, i) => {
            const done = i < activeIndex;
            const here = i === activeIndex;
            const reached = i <= activeIndex;
            const dotBg = reached ? GOLD : "#000";
            const dotBorder = reached ? GOLD : MUTED;
            const labelColor = here ? GOLD : done ? "rgba(230,199,106,0.85)" : MUTED;
            return (
              <div key={s.value} style={{ flex: 1, minWidth: 60, textAlign: "center", position: "relative" }}>
                {i < STAGES.length - 1 && (
                  <div style={{
                    position: "absolute", top: 11, left: "50%", width: "100%", height: 2,
                    background: i < activeIndex ? GOLD : MUTED, zIndex: 0,
                  }} />
                )}
                <div style={{
                  position: "relative", zIndex: 1, width: 22, height: 22, margin: "0 auto",
                  borderRadius: "50%", background: dotBg, border: `2px solid ${dotBorder}`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  boxShadow: here ? `0 0 0 3px rgba(230,199,106,0.25), 0 0 12px ${GOLD}` : "none",
                  fontWeight: 700, fontSize: 10, color: reached ? "#000" : MUTED,
                }}>
                  {done ? "✓" : i + 1}
                </div>
                <div style={{ marginTop: 6, fontSize: 10, lineHeight: 1.2, color: labelColor, fontWeight: here ? 700 : 500, whiteSpace: "nowrap" }}>
                  {s.label}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {isLost && (
        <div style={{ marginTop: 8, textAlign: "center", fontSize: 12, color: "#fb7185", border: "1px solid #fb7185", borderRadius: 4, padding: "4px 8px", display: "inline-block", width: "100%" }}>
          Marked lost — excluded from active pipeline
        </div>
      )}
    </div>
  );
}