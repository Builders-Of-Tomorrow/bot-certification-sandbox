const TORONTO_DATE = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Toronto",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

// Calendar date (YYYY-MM-DD) in America/Toronto, regardless of device timezone.
export function localDateStr(d = new Date()) {
  const parts = Object.fromEntries(TORONTO_DATE.formatToParts(d).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

// Pure calendar arithmetic on a YYYY-MM-DD string (no device clock involved).
function addDaysToDateStr(dateStr, days) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${dt.getUTCFullYear()}-${mm}-${dd}`;
}

export function todayLeadIds(leads) {
  const today = localDateStr();
  const weekEndStr = addDaysToDateStr(today, 7);

  const active = leads.filter((l) => !["won", "lost"].includes(l.stage));
  const overdue = active
    .filter((l) => l.next_follow_up && l.next_follow_up < today)
    .sort((a, b) => (a.next_follow_up || "").localeCompare(b.next_follow_up || ""));
  const dueToday = active.filter((l) => l.next_follow_up === today);
  const demos = active
    .filter((l) => {
      if (l.demo_status !== "booked" || !l.demo_at) return false;
      const dd = localDateStr(new Date(l.demo_at));
      return dd >= today && dd <= weekEndStr;
    })
    .sort((a, b) => (a.demo_at || "").localeCompare(b.demo_at || ""));
  const noNextStep = active.filter((l) => !l.next_follow_up);

  return [...overdue, ...dueToday, ...demos, ...noNextStep].map((l) => l.id);
}