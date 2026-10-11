import React, { useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Loader2, ClipboardCheck, Pencil, Plus, ChevronDown, ChevronUp, CheckCircle2, XCircle, CircleDot, ExternalLink } from "lucide-react";
import LaunchTestChecklistEditor from "@/components/clientlaunch/LaunchTestChecklistEditor";
import LaunchTestResultForm from "@/components/clientlaunch/LaunchTestResultForm";

const RESULT_META = {
  passed: { label: "Passed", icon: CheckCircle2, cls: "text-success border-success/50" },
  failed: { label: "Failed", icon: XCircle, cls: "text-alert border-alert/50" },
  not_completed: { label: "Not Completed", icon: CircleDot, cls: "text-muted-foreground border-border" },
};

function fmtDate(iso) {
  if (!iso) return "—";
  try { return new Date(iso).toLocaleString(); } catch { return iso; }
}

export default function LaunchTestPanel({ launch, businessProfileId }) {
  const [checklist, setChecklist] = useState(null);
  const [results, setResults] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [connections, setConnections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(false);
  const [recordingStep, setRecordingStep] = useState(null);
  const [retestOf, setRetestOf] = useState(null);
  const [openStep, setOpenStep] = useState(null);

  const load = useCallback(async () => {
    if (!launch?.id) return;
    setLoading(true);
    setError(null);
    try {
      const [cl, rs, ts, cs] = await Promise.all([
        base44.entities.LaunchTestChecklist.filter({ launch_id: launch.id }, "created_date", 10),
        base44.entities.LaunchTestResult.filter({ launch_id: launch.id }, "-sequence", 200),
        base44.entities.LaunchTask.filter({ launch_id: launch.id }, "order", 100),
        base44.entities.LaunchConnection.filter({ launch_id: launch.id }, "-created_date", 100),
      ]);
      setChecklist((cl || [])[0] || null);
      setResults(rs || []);
      setTasks(ts || []);
      setConnections(cs || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [launch?.id]);

  useEffect(() => { load(); }, [load]);

  const reviewResult = async (resultId) => {
    try {
      await base44.functions.invoke("recordLaunchTestResult", { action: "review", business_profile_id: businessProfileId, result_id: resultId });
      await load();
    } catch (err) {
      setError(err);
    }
  };

  const viewEvidence = async (result) => {
    if (result.evidence_link) { window.open(result.evidence_link, "_blank", "noopener"); return; }
    if (result.evidence_file_uri) {
      try {
        const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: result.evidence_file_uri });
        window.open(signed_url, "_blank", "noopener");
      } catch (err) { setError(err); }
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center py-6"><Loader2 className="h-6 w-6 animate-spin text-gold" /></div>;
  }

  const resultsByStep = (stepId) => results.filter((r) => (r.step_id || null) === (stepId || null));
  const latestForStep = (stepId) => {
    const list = resultsByStep(stepId);
    return list.length ? list.reduce((a, b) => (a.sequence > b.sequence ? a : b)) : null;
  };

  return (
    <section className="bot-card space-y-3 p-5" aria-label="Launch Test Records">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-heading text-sm font-semibold"><ClipboardCheck className="h-4 w-4 text-gold" /> Launch Test Records</h3>
        {checklist && !editing && !recordingStep && (
          <Button size="sm" variant="outline" onClick={() => setEditing(true)}><Pencil className="h-3.5 w-3.5" /> Edit checklist</Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">Record pass/fail for each step. Failures are preserved — retesting adds a new result, never overwrites history. A connection check alone does not pass a workflow test.</p>
      {error && <p role="alert" className="flex items-center gap-2 text-xs text-alert">Could not load test records. Try again.</p>}

      {editing ? (
        <LaunchTestChecklistEditor checklist={checklist} launch={launch} businessProfileId={businessProfileId}
          onSaved={() => { setEditing(false); load(); }} onCancel={() => setEditing(false)} />
      ) : !checklist ? (
        <div className="rounded-md border border-dashed border-border p-6 text-center">
          <p className="text-sm text-muted-foreground">No test checklist yet. Create one for the first promised outcome.</p>
          <Button onClick={() => setEditing(true)} className="mt-3"><Plus className="h-4 w-4" /> Create test checklist</Button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="rounded-md border border-border p-3">
            <p className="text-sm font-semibold text-foreground">{checklist.title}</p>
            {checklist.outcome_being_tested && <p className="text-xs text-muted-foreground">Outcome: {checklist.outcome_being_tested}</p>}
          </div>

          {checklist.steps?.map((step, i) => {
            const latest = latestForStep(step.id);
            const history = resultsByStep(step.id).sort((a, b) => b.sequence - a.sequence);
            const meta = latest ? RESULT_META[latest.result] : RESULT_META.not_completed;
            const Icon = meta.icon;
            const isOpen = openStep === step.id;
            return (
              <div key={step.id} className="rounded-md border border-border p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground"><span className="text-muted-foreground">Step {i + 1}.</span> {step.label}</p>
                    {step.expected_result && <p className="mt-0.5 text-xs text-muted-foreground">Expected: {step.expected_result}</p>}
                  </div>
                  <span className={`flex shrink-0 items-center gap-1 rounded-full border px-2 py-1 text-xs ${meta.cls}`}><Icon className="h-3 w-3" />{meta.label}</span>
                </div>

                {latest && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Last tested {fmtDate(latest.tested_at)} by {latest.tested_by}
                    {latest.reviewed_by ? <> · Reviewed by {latest.reviewed_by} {fmtDate(latest.reviewed_at)}</> : latest.result === "passed" && (latest.evidence_link || latest.evidence_file_uri) ? <> · <button className="text-gold underline" onClick={() => reviewResult(latest.id)}>Approve result</button></> : <> · Needs a passing result with evidence</>}
                  </p>
                )}

                <div className="mt-2 flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => { setRecordingStep(step); setRetestOf(null); }}>Record result</Button>
                  {latest && <Button size="sm" variant="ghost" onClick={() => { setRecordingStep(step); setRetestOf(latest); }}>Retest</Button>}
                  {history.length > 0 && (
                    <Button size="sm" variant="ghost" onClick={() => setOpenStep(isOpen ? null : step.id)}>
                      {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />} History ({history.length})
                    </Button>
                  )}
                </div>

                {recordingStep?.id === step.id && (
                  <div className="mt-3">
                    <LaunchTestResultForm step={{ ...step, checklist_id: checklist.id }} previousResult={retestOf} launch={launch}
                      businessProfileId={businessProfileId} tasks={tasks} connections={connections}
                      onSaved={() => { setRecordingStep(null); setRetestOf(null); load(); }}
                      onCancel={() => { setRecordingStep(null); setRetestOf(null); }} />
                  </div>
                )}

                {isOpen && history.length > 0 && !recordingStep && (
                  <div className="mt-3 space-y-2">
                    {history.map((r) => {
                      const m = RESULT_META[r.result];
                      return (
                        <div key={r.id} className="rounded-md border border-border bg-card/40 p-2.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className={`flex items-center gap-1 font-semibold ${m.cls.split(" ")[0]}`}><m.icon className="h-3 w-3" />{m.label} · seq {r.sequence}{r.supersedes_id ? " (retest)" : ""}</span>
                            <span className="text-muted-foreground">{fmtDate(r.tested_at)}</span>
                          </div>
                          {r.actual_result && <p className="mt-1 text-foreground">Actual: {r.actual_result}</p>}
                          {r.issue_discovered && <p className="mt-1 text-alert">Issue: {r.issue_discovered}</p>}
                          {r.next_action && <p className="mt-1 text-gold">Next: {r.next_action}</p>}
                          {(r.evidence_link || r.evidence_file_uri) && (
                            <button className="mt-1 flex items-center gap-1 text-gold underline" onClick={() => viewEvidence(r)}><ExternalLink className="h-3 w-3" /> View evidence</button>
                          )}
                          <p className="mt-1 text-muted-foreground">By {r.tested_by}{r.reviewed_by ? ` · Reviewed by ${r.reviewed_by} ${fmtDate(r.reviewed_at)}` : ""}</p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}