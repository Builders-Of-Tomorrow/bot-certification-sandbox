// Helpers, constants, and save logic for the BOT Master Lead Sheet.

export const LEAD_STAGES = [
  { value: "new", label: "New" },
  { value: "research_needed", label: "Research needed" },
  { value: "ready_to_contact", label: "Ready to contact" },
  { value: "contacted", label: "Contacted" },
  { value: "discovery", label: "Discovery" },
  { value: "demo_scheduled", label: "Demo scheduled" },
  { value: "demo_completed", label: "Demo completed" },
  { value: "proposal", label: "Proposal" },
  { value: "won", label: "Won" },
  { value: "lost", label: "Lost" },
  { value: "nurture", label: "Nurture" },
];

export const PRIORITIES = [
  { value: "unscored", label: "Unscored" },
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
];

export const CALL_STATUSES = [
  { value: "not_called", label: "Not called" },
  { value: "no_answer", label: "No answer" },
  { value: "voicemail", label: "Voicemail" },
  { value: "connected", label: "Connected" },
];

export const INTEREST_LEVELS = [
  { value: "unknown", label: "Unknown" },
  { value: "not_interested", label: "Not interested" },
  { value: "open_to_discussion", label: "Open to discussion" },
  { value: "interested", label: "Interested" },
];

export const CONVERSATION_OUTCOMES = [
  { value: "no_answer", label: "No answer" },
  { value: "voicemail", label: "Left voicemail" },
  { value: "conversation_had", label: "Conversation — no commitment" },
  { value: "successful_commitment", label: "Successful commitment" },
  { value: "not_interested", label: "Not interested" },
  { value: "follow_up_scheduled", label: "Follow-up scheduled" },
];

export const CONVERSATION_CHANNELS = [
  { value: "phone", label: "Phone" },
  { value: "email", label: "Email" },
  { value: "in_person", label: "In person" },
  { value: "video", label: "Video call" },
  { value: "sms", label: "Text / SMS" },
  { value: "other", label: "Other" },
];

export const COMMITMENT_TYPES = [
  { value: "demo", label: "Demo / discovery call booked" },
  { value: "proposal", label: "Agreed to review a proposal" },
  { value: "deal", label: "Closed the deal" },
  { value: "next_call", label: "Committed to a next call" },
  { value: "general", label: "General commitment to move forward" },
];

export const VERIFICATION_STATUSES = [
  { value: "not_assessed", label: "Not assessed" },
  { value: "unverified", label: "Not publicly verified" },
  { value: "verified", label: "Verified" },
];

export const DIGITAL_PRESENCE_OPTS = [
  { value: "unknown", label: "Unknown" },
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

export const EMPTY_OPPORTUNITY = {
  observation: "", problem: "", discovery_question: "",
  workflow: "", outcome: "", metric: "", required_access: "",
};

export const EMPTY_SOURCE = { link: "", fact: "", date_checked: "", unknowns: "" };

export function stageLabel(v) { return LEAD_STAGES.find((s) => s.value === v)?.label || "New"; }
export function priorityLabel(v) { return PRIORITIES.find((p) => p.value === v)?.label || "Unscored"; }
export function verificationDisplay(v) { return VERIFICATION_STATUSES.find((s) => s.value === v)?.label || "Not assessed"; }
export function callStatusLabel(v) { return CALL_STATUSES.find((s) => s.value === v)?.label || "Not called"; }
export function interestLabel(v) { return INTEREST_LEVELS.find((s) => s.value === v)?.label || "Unknown"; }

export function normalizePhone(p) { return String(p || "").replace(/\D/g, ""); }
export function normalizeName(n) { return String(n || "").trim().toLowerCase().replace(/\s+/g, " "); }
export function normalizeAddress(a) { return String(a || "").trim().toLowerCase().replace(/\s+/g, " "); }
export function normalizeUrl(u) {
  let s = String(u || "").trim().toLowerCase().replace(/\/+$/, "");
  if (!s) return "";
  return s.replace(/^https?:\/\//, "").replace(/^www\./, "");
}
export function ensureHttp(url) {
  const s = String(url || "").trim();
  if (!s) return "";
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}

// Warn about possible duplicates — never merge or delete.
export function findDuplicateLeads(newLead, existing = []) {
  const nName = normalizeName(newLead.business_name);
  const nPhone = normalizePhone(newLead.phone);
  const nWeb = normalizeUrl(newLead.website);
  const nAddr = normalizeAddress(newLead.public_address);
  return existing.filter((l) => {
    if (nName && normalizeName(l.business_name) === nName) return true;
    if (nPhone && normalizePhone(l.phone) === nPhone && nPhone.length >= 7) return true;
    if (nWeb && normalizeUrl(l.website) === nWeb) return true;
    if (nAddr && normalizeAddress(l.public_address) === nAddr && nAddr.length >= 6) return true;
    return false;
  });
}

// Ready to contact requires at least one publicly verified phone or email,
// with a recorded source and date. Valid formatting alone is not verification.
export function canReadyToContact(form) {
  const verified = form.contact_verification_status === "verified";
  const hasContact = !!(form.phone && form.phone.trim()) || !!(form.email && form.email.trim());
  const hasSource = !!(form.contact_verification_source && form.contact_verification_source.trim());
  const hasDate = !!form.contact_verification_date;
  return verified && hasContact && hasSource && hasDate;
}

export function scoreTotal(scoring = {}) {
  const s = scoring || {};
  return (Number(s.industry_fit) || 0) + (Number(s.evidence) || 0) +
    (Number(s.contactability) || 0) + (Number(s.timing) || 0) + (Number(s.feasibility) || 0);
}

export function buildContactHistoryEntry(form) {
  return {
    date: form.last_contacted ? new Date(form.last_contacted).toISOString() : new Date().toISOString(),
    method: form.contact_method || "",
    person: form.person_spoken_with || form.contact_name || "",
    summary: form.what_they_said || "",
    next_step: form.next_task || "",
    follow_up_due: form.next_follow_up || "",
  };
}

export function isContactActivityPresent(form) {
  return (form.call_status && form.call_status !== "not_called") ||
    !!form.last_contacted ||
    !!(form.what_they_said && form.what_they_said.trim());
}

// Prevent duplicate contact-history entries on retry after a failed/refresh failure.
export function entryMatchesLast(entry, last) {
  if (!last) return false;
  return String(entry.date || "").slice(0, 16) === String(last.date || "").slice(0, 16) &&
    (entry.summary || "") === (last.summary || "") &&
    (entry.method || "") === (last.method || "");
}

export function defaultForm() {
  return {
    business_name: "",
    industry: "",
    location: "",
    lead_stage: "new",
    priority: "unscored",
    bot_fit_score: 0,
    bot_fit_explanation: "",
    contact_name: "",
    decision_maker_role: "",
    phone: "",
    email: "",
    website: "",
    facebook: "",
    other_profiles: "",
    public_address: "",
    contact_verification_status: "not_assessed",
    contact_verification_source: "",
    contact_verification_date: "",
    next_task: "",
    next_action_owner: "",
    next_follow_up: "",
    overview_description: "",
    main_services: "",
    customers_served: "",
    service_area: "",
    approx_distance_km: "",
    year_established: "",
    how_customers_inquire: "",
    verified_strengths: "",
    recent_activity: "",
    bot_opportunities: [],
    sales_pitch: { hook: "", pitch: "", discovery_questions: "", demo: "", objection: "", response: "" },
    call_status: "not_called",
    contact_method: "",
    person_spoken_with: "",
    what_they_said: "",
    what_they_cared_about: "",
    questions_objections: "",
    interest: "unknown",
    demo_at: "",
    demo_status: "none",
    demo_outcome: "",
    offer_presented: "",
    offer_date: "",
    do_not_contact: false,
    do_not_contact_reason: "",
    notes: "",
    digital_presence: {
      website_usability: "unknown", quote_forms: "unknown", online_booking: "unknown",
      service_info: "unknown", review_presence: "unknown", facebook_activity: "unknown",
      customer_journey: "",
    },
    priority_scoring: { industry_fit: 0, evidence: 0, contactability: 0, timing: 0, feasibility: 0 },
    research_sources: [],
    contact_history: [],
    estimated_value: "",
    lead_source: "manual",
    is_sample: false,
  };
}

export function toForm(entity = {}) {
  const d = defaultForm();
  return {
    ...d,
    ...entity,
    sales_pitch: { ...d.sales_pitch, ...(entity.sales_pitch || {}) },
    digital_presence: { ...d.digital_presence, ...(entity.digital_presence || {}) },
    priority_scoring: { ...d.priority_scoring, ...(entity.priority_scoring || {}) },
    bot_opportunities: Array.isArray(entity.bot_opportunities) ? entity.bot_opportunities : [],
    research_sources: Array.isArray(entity.research_sources) ? entity.research_sources : [],
    contact_history: Array.isArray(entity.contact_history) ? entity.contact_history : [],
    last_contacted: entity.last_contacted ? String(entity.last_contacted).slice(0, 16) : "",
    demo_at: entity.demo_at ? String(entity.demo_at).slice(0, 16) : "",
    next_follow_up: entity.next_follow_up || "",
    contact_verification_date: entity.contact_verification_date || "",
    offer_date: entity.offer_date || "",
    approx_distance_km: entity.approx_distance_km ?? "",
    year_established: entity.year_established ?? "",
    bot_fit_score: entity.bot_fit_score ?? 0,
    estimated_value: entity.estimated_value ?? "",
    is_sample: !!entity.is_sample,
  };
}

export function buildPayload(form) {
  return {
    business_name: form.business_name.trim(),
    industry: form.industry.trim(),
    location: form.location.trim(),
    lead_stage: form.lead_stage,
    priority: form.priority,
    bot_fit_score: Number(form.bot_fit_score) || 0,
    bot_fit_explanation: form.bot_fit_explanation,
    contact_name: form.contact_name.trim(),
    decision_maker_role: form.decision_maker_role,
    phone: form.phone.trim(),
    email: form.email.trim(),
    website: form.website.trim(),
    facebook: form.facebook.trim(),
    other_profiles: form.other_profiles,
    public_address: form.public_address,
    contact_verification_status: form.contact_verification_status,
    contact_verification_source: form.contact_verification_source,
    contact_verification_date: form.contact_verification_date || undefined,
    next_task: form.next_task,
    next_action_owner: form.next_action_owner,
    next_follow_up: form.next_follow_up || undefined,
    overview_description: form.overview_description,
    main_services: form.main_services,
    customers_served: form.customers_served,
    service_area: form.service_area,
    approx_distance_km: form.approx_distance_km === "" ? undefined : Number(form.approx_distance_km),
    year_established: form.year_established === "" ? undefined : Number(form.year_established),
    how_customers_inquire: form.how_customers_inquire,
    verified_strengths: form.verified_strengths,
    recent_activity: form.recent_activity,
    bot_opportunities: (form.bot_opportunities || []).slice(0, 3),
    sales_pitch: form.sales_pitch,
    call_status: form.call_status,
    contact_method: form.contact_method,
    person_spoken_with: form.person_spoken_with,
    what_they_said: form.what_they_said,
    what_they_cared_about: form.what_they_cared_about,
    questions_objections: form.questions_objections,
    interest: form.interest,
    demo_at: form.demo_at ? new Date(form.demo_at).toISOString() : undefined,
    demo_status: form.demo_status,
    demo_outcome: form.demo_outcome,
    offer_presented: form.offer_presented,
    offer_date: form.offer_date || undefined,
    do_not_contact: !!form.do_not_contact,
    do_not_contact_reason: form.do_not_contact_reason,
    notes: form.notes,
    digital_presence: form.digital_presence,
    priority_scoring: {
      industry_fit: Number(form.priority_scoring.industry_fit) || 0,
      evidence: Number(form.priority_scoring.evidence) || 0,
      contactability: Number(form.priority_scoring.contactability) || 0,
      timing: Number(form.priority_scoring.timing) || 0,
      feasibility: Number(form.priority_scoring.feasibility) || 0,
    },
    research_sources: form.research_sources || [],
    estimated_value: form.estimated_value === "" ? 0 : Number(form.estimated_value),
    lead_source: form.lead_source || "manual",
    is_sample: !!form.is_sample,
  };
}