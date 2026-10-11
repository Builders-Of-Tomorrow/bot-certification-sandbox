import React, { useEffect, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";

export default function AIBrainPanel({ profile, onSynced }) {
  const [admin, setAdmin] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [briefing, setBriefing] = useState(null);
  const active = useRef(true);
  const pending = useRef(false);
  useEffect(() => {
    active.current = true;
    base44.auth.me().then(user => { if (active.current) setAdmin(user?.role === "admin"); }).catch(() => {});
    return () => { active.current = false; };
  }, []);
  const run = async (sync = false) => {
    if (!profile?.id || pending.current) return;
    pending.current = true;
    setBusy(sync ? "gmail" : "briefing");
    setError(""); setNotice(""); setBriefing(null);
    try {
      const response = await base44.functions.invoke(sync ? "syncGmailBrain" : "aiBrain", {
        business_profile_id: profile.id, ...(sync ? {} : { mode: "briefing" })
      });
      const result = response?.data;
      if (!result?.ok) throw new Error(result?.error || "BOT did not return a successful result.");
      if (!active.current) return;
      if (sync) {
        setNotice(result.reason === "no_lead_emails"
          ? "No prospect email addresses are recorded in this workspace."
          : `Checked ${result.scanned || 0} recent messages; saved ${result.created || 0} conversations and skipped ${result.skipped || 0} previously processed messages. Generate a new briefing to include saved email context.`);
        onSynced?.();
      } else {
        if (result.business_profile_id !== profile.id || !result.briefing) throw new Error("The briefing did not match this workspace.");
        setBriefing(result);
      }
    } catch (err) {
      if (active.current) setError(err?.response?.data?.error || err?.message || "Could not complete this request.");
    } finally {
      pending.current = false;
      if (active.current) setBusy("");
    }
  };
  return <section className="bot-card space-y-4 p-4 sm:p-5" aria-label="AI business briefing">
    <div>
      <h2 className="font-heading text-lg text-gold">AI Daily Executive Briefing</h2>
      <p className="mt-1 text-sm text-muted-foreground">Advice for {profile?.business_name || "the selected workspace"}, based on recorded business information.</p>
    </div>
    <div className="flex flex-wrap gap-3">
      <Button disabled={!!busy || !profile?.id} onClick={() => run(false)}>{busy === "briefing" ? "Generating…" : "Generate AI briefing"}</Button>
      {admin && <Button variant="outline" disabled={!!busy || !profile?.id} onClick={() => run(true)}>{busy === "gmail" ? "Analyzing email…" : "Analyze recent Gmail"}</Button>}
    </div>
    <p className="text-xs text-muted-foreground">AI runs on request and may use credits. Gmail analysis checks up to 50 messages from the last 14 days in the connected mailbox and saves matches to this workspace’s prospects. No emails are sent.</p>
    {error && <p role="alert" className="text-sm text-alert">{error}</p>}
    {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
    {briefing && <div className="space-y-3" aria-live="polite">
      {[["What happened", briefing.briefing.what_happened], ["What improved", briefing.briefing.what_improved], ["Needs attention", briefing.briefing.what_needs_attention]].map(([label, value]) =>
        <div key={label}><h3 className="text-sm font-semibold text-gold">{label}</h3><p className="text-sm text-foreground">{value}</p></div>)}
      <h3 className="text-sm font-semibold text-gold">Recommended next action</h3>
      <p className="text-sm">{briefing.recommended_decision}</p>
      <ol className="list-decimal space-y-1 pl-5 text-sm">{(briefing.top_priorities || []).map((priority, i) => <li key={i}>{priority}</li>)}</ol>
      <p className="text-xs text-muted-foreground">Generated {new Date(briefing.generated_at).toLocaleString()} · AI advice; review before acting.</p>
    </div>}
  </section>;
}
