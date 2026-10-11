import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { getActiveBusinessProfile } from "@/lib/workspace";
import PageHeader from "@/components/bot/PageHeader";
import SectionCard from "@/components/bot/SectionCard";
import StatusBadge from "@/components/bot/StatusBadge";
import { Button } from "@/components/ui/button";
import { FileText, RefreshCw, Sparkles } from "lucide-react";

export default function ExecutiveReport() {
  const [profile, setProfile] = useState(null);
  const [report, setReport] = useState(null);
  const [generatedAt, setGeneratedAt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try { setProfile(await getActiveBusinessProfile()); }
      catch (e) { setError(e?.message || "Could not load the Business Twin."); }
      finally { setLoading(false); }
    })();
  }, []);

  const generate = async (useAI = false) => {
    if (!profile) return;
    setGenerating(true); setError("");
    try {
      const res = await base44.functions.invoke("aiBrain", { mode: "report", business_profile_id: profile.id, use_ai: useAI });
      if (res?.data?.error) throw new Error(res.data.error);
      setReport(res?.data?.report || null);
      setGeneratedAt(res?.data?.generated_at || new Date().toISOString());
    } catch (e) {
      setError(e?.response?.data?.error || e?.message || "Could not generate the weekly report.");
    } finally { setGenerating(false); }
  };

  if (loading) return <div className="flex h-64 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-gold" /></div>;

  const rows = report ? [
    ["What happened", report.what_happened],
    ["Measured value", report.measurable_value],
    ["What underperformed", report.underperformed],
    ["Pipeline", report.pipeline_change],
    ["BOT recommendations", report.recommendations_made],
    ["Missions", report.missions_run],
    ["Trust changes", report.trust_change],
    ["Needs your attention", report.needs_attention]
  ] : [];

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Weekly Executive Report" title="What changed, what mattered, what to do next" subtitle="Built from your real Business Twin, pipeline, missions, Proof Ledger, trust history and unfinished work. The standard report uses deterministic business data and does not spend an LLM credit.">
        <Button onClick={() => generate(false)} disabled={!profile || generating} className="bot-gradient-gold text-black"><RefreshCw className={`mr-1.5 h-4 w-4 ${generating ? "animate-spin" : ""}`} />{generating ? "Building…" : "Build report"}</Button>
      </PageHeader>

      {error && <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}

      {!report ? (
        <SectionCard title="Ready when you are" description="Generate the current 7-day executive report from real operating data.">
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3"><FileText className="mt-0.5 h-5 w-5 text-gold" /><p className="text-sm text-muted-foreground">This report does not count test or simulation records as business results.</p></div>
            <Button onClick={() => generate(false)} disabled={!profile || generating}>Build current report</Button>
          </div>
        </SectionCard>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><StatusBadge tone="green">real data</StatusBadge>{generatedAt && <span>Generated {new Date(generatedAt).toLocaleString()}</span>}</div>

          <div className="grid gap-4 md:grid-cols-2">
            {rows.map(([label, value]) => <SectionCard key={label} title={label}><p className="text-sm leading-relaxed text-muted-foreground">{value || "No evidence recorded."}</p></SectionCard>)}
          </div>

          <SectionCard title="Top 3 priorities" description="The next work BOT would put at the top of the owner's list.">
            {report.top_priorities?.length ? <div className="space-y-2">{report.top_priorities.map((item, i) => <div key={`${item}-${i}`} className="flex gap-3 rounded-lg bg-white/5 px-4 py-3"><span className="font-heading text-sm font-semibold text-gold">{i + 1}</span><p className="text-sm">{item}</p></div>)}</div> : <p className="text-sm text-muted-foreground">No priority evidence is available yet.</p>}
          </SectionCard>

          <SectionCard title="Single highest-value next action" description="One thing to do before lower-priority work.">
            <div className="flex items-start gap-3 rounded-xl border border-gold/30 bg-gold/5 p-4"><Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-gold" /><p className="text-base font-medium">{report.highest_value_next_action || "Add current operating data and run Opportunity Radar."}</p></div>
          </SectionCard>

          <div className="flex justify-end"><Button variant="outline" onClick={() => generate(true)} disabled={generating}>Rewrite as AI executive narrative</Button></div>
        </>
      )}
    </div>
  );
}
