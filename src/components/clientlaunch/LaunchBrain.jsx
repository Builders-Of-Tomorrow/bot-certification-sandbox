import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Brain, Loader2, AlertCircle } from "lucide-react";

export default function LaunchBrain({ businessProfileId, launchId }) {
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const analyze = async () => {
    setBusy(true); setError("");
    try {
      const response = await base44.functions.invoke("aiBrain", {
        mode: "launch_advice", business_profile_id: businessProfileId, launch_id: launchId, use_ai: true
      });
      setResult(response.data);
    } catch (err) {
      setResult(null);
      setError(err?.response?.data?.error || err?.message || "Could not analyze this launch.");
    } finally { setBusy(false); }
  };
  return <section className="bot-card space-y-3 p-5" aria-label="BOT Brain launch advice">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 font-heading text-sm font-semibold"><Brain className="h-4 w-4 text-gold" />BOT Brain · Launch Advice</h3>
      <Button size="sm" variant="outline" onClick={analyze} disabled={busy || !businessProfileId || !launchId}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Brain className="h-4 w-4" />}
        {busy ? "Analyzing..." : result ? "Refresh Advice" : "Analyze Launch"}
      </Button>
    </div>
    <p className="text-xs text-muted-foreground">On-demand advice from this client's recorded launch data. Review suggestions before acting. BOT does not approve tests, send messages, or mark the launch Live here.</p>
    {error && <p role="alert" className="flex gap-2 text-sm text-alert"><AlertCircle className="h-4 w-4" />{error}</p>}
    {result && <>
      {result.ai_summary && <p className="text-sm text-foreground">{result.ai_summary}</p>}
      {!result.ai_summary && <p className="text-xs text-muted-foreground">Showing recorded-data priorities; AI summary was unavailable.</p>}
      <ol className="space-y-2">
        {(result.priorities || []).map((priority, index) => <li key={index} className="rounded-md border border-border p-3 text-sm">
          <p className="font-medium text-gold">{index + 1}. {priority.action}</p>
          <p className="mt-1 text-xs text-muted-foreground">Based on: {priority.evidence}</p>
        </li>)}
      </ol>
      <p className="text-[11px] text-muted-foreground">Generated {new Date(result.generated_at).toLocaleString()} · Advisory only. Refresh after changing tasks, connections, or tests.</p>
    </>}
  </section>;
}
