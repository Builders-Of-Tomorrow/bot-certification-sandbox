import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { CalendarPlus, ExternalLink, Video } from "lucide-react";

const DURATIONS = [
  { value: "15", label: "15 min" },
  { value: "30", label: "30 min" },
  { value: "60", label: "60 min" },
];

const pad = (n) => String(n).padStart(2, "0");
const toLocalISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`;

export default function BookCallButton({ form }) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(form.next_follow_up || new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState("10:00");
  const [duration, setDuration] = useState("30");
  const [booking, setBooking] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const book = async () => {
    setError(null);
    setResult(null);
    if (!date || !time) { setError("Pick a date and time."); return; }
    setBooking(true);
    try {
      const startD = new Date(`${date}T${time}:00`);
      const endD = new Date(startD.getTime() + Number(duration) * 60000);
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const desc = [
        `Prospect: ${form.business_name || "—"}`,
        form.contact_name ? `Contact: ${form.contact_name}` : null,
        form.phone ? `Phone: ${form.phone}` : null,
        form.email ? `Email: ${form.email}` : null,
        form.next_task ? `Next task: ${form.next_task}` : null,
        "",
        "Booked from BOT Lead Sheet.",
      ].filter(Boolean).join("\n");
      const res = await base44.functions.invoke("bookFollowUpCall", {
        leadId: form.id,
        title: `Follow-up call: ${form.business_name || form.contact_name || "prospect"}`,
        description: desc,
        start: toLocalISO(startD),
        end: toLocalISO(endD),
        timeZone,
      });
      setResult(res.data);
      const gtag = typeof window !== 'undefined' ? /** @type {any} */ (window).gtag : null;
      if (gtag) {
        gtag('event', 'conversion', {
          send_to: 'AW-18468502173/Ym0DCIHrxYEdEJ31u-ZE',
        });
      }
    } catch (e) {
      setError(e?.response?.data?.error || e?.message || "Booking failed — check your connection and try again.");
    } finally {
      setBooking(false);
    }
  };

  const reset = () => { setOpen(false); setResult(null); setError(null); };
  const btnIcon = { display: "inline-flex", alignItems: "center", gap: "0.4rem" };

  return (
    <div className="mt-3">
      {!open && !result && (
        <button type="button" className="ls-btn" style={btnIcon} onClick={() => setOpen(true)}>
          <CalendarPlus className="h-4 w-4" /> Book follow-up call
        </button>
      )}

      {open && !result && (
        <div className="ls-next">
          <div className="ls-grid ls-grid-2">
            <label className="ls-row">
              <span className="ls-label">Call date</span>
              <input type="date" className="ls-input" value={date} onChange={(e) => setDate(e.target.value)} />
            </label>
            <label className="ls-row">
              <span className="ls-label">Call time</span>
              <input type="time" className="ls-input" value={time} onChange={(e) => setTime(e.target.value)} />
            </label>
            <label className="ls-row">
              <span className="ls-label">Duration</span>
              <select className="ls-select" value={duration} onChange={(e) => setDuration(e.target.value)}>
                {DURATIONS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
              </select>
            </label>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <button type="button" className="ls-btn ls-btn-primary" onClick={book} disabled={booking}>
              {booking ? "Booking…" : "Book on Google Calendar"}
            </button>
            <button type="button" className="ls-btn" onClick={reset} disabled={booking}>Cancel</button>
          </div>
          {error && <div className="ls-warn mt-2">{error}</div>}
        </div>
      )}

      {result && (
        <div className="ls-banner mt-2">
          <strong>Call booked on your Google Calendar.</strong>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            {result.meetLink && (
              <a href={result.meetLink} target="_blank" rel="noreferrer" className="ls-link" style={btnIcon}>
                <Video className="h-4 w-4" /> Join Google Meet
              </a>
            )}
            {result.htmlLink && (
              <a href={result.htmlLink} target="_blank" rel="noreferrer" className="ls-link" style={btnIcon}>
                <ExternalLink className="h-4 w-4" /> Open in Calendar
              </a>
            )}
            <button type="button" className="ls-btn" onClick={reset}>Done</button>
          </div>
        </div>
      )}
    </div>
  );
}