export const SALES_V2_MAIN_STAGES = Object.freeze([
  "assigned",
  "first_contact",
  "discovery",
  "demo",
  "proposal",
  "negotiation",
  "won",
  "lost",
]);

export const SALES_V2_SIDE_STAGES = Object.freeze(["nurture"]);
export const SALES_V2_STAGES = Object.freeze([...SALES_V2_MAIN_STAGES, ...SALES_V2_SIDE_STAGES]);

export const SALES_V2_LABELS = Object.freeze({
  assigned: "Assigned",
  first_contact: "First Contact",
  discovery: "Discovery",
  demo: "Demo",
  proposal: "Proposal",
  negotiation: "Negotiation",
  won: "Won",
  lost: "Lost",
  nurture: "Nurture",
});

export function salesV2StageLabel(stage) {
  return SALES_V2_LABELS[stage] || "Needs Review";
}
