import React, { useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Loader2, ShieldCheck, ShieldAlert, ShieldX, Play, Rocket, Wrench } from "lucide-react";

const STATUS_META = {
  pass: { label: "PASS", icon: ShieldCheck, className: "text-success border-success/40 bg-success/10" },
  fail: { label: "FAIL", icon: ShieldX, className: "text-alert border-alert/40 bg-alert/10" },
  unverified: { label: "UNVERIFIED", icon: ShieldAlert, className: "text-gold border-gold/40 bg-gold/10" },
};

export default function LaunchGatePanel({ launch, businessProfileId }) {
  const [checks, setChecks] = useState([]);
  const [overall, setOverall] = useState("unverified");
  const [activatedAt, setActivatedAt] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [activating, setActivating] = useState(false);
  const [error, setError] = useState(null);
  const [loaded, setLoaded] = useState(false);

  const loadExisting = useCallback(async () => {
    if (!businessProfileId) return;
    try {
      const rows = await base44.entities.ClientReadinessCheck.filter(
        { business_profile_id: businessProfileId },
        "-verified_at",
        1
      );
      const latest = (rows || [])[0];
      if (latest) {
        setChecks(latest.checks || []);
        setOverall(latest.overall_status || "unverified");
        setActivatedAt(latest.activated_at || null);
      } else {
        setChecks([]);
        setOverall("unverified");
        setActivatedAt(null);
      }
    } catch (_e) {
      // ignore — fresh state
    } finally {
      setLoaded(true);
    }
  }, [businessProfileId]);

  useEffect(() => { loadExisting(); }, [loadExisting]);

  const runVerification = async () => {
    setVerifying(true);
    setError(null);
    try {
      const res = await base44.functions.invoke("verifyLaunchGate", {
        business_profile_id: businessProfileId,
        launch_id: launch?.id || "",
      });
      const data = res?.data || {};
      if (data.error) { setError(data.error); return; }
      setChecks(data.checks || []);
      setOverall(data.overall_status || "unverified");
      setActivatedAt(null);
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || "Verification failed.");
    } finally {
      setVerifying(false);
    }
  };

  const activate = async () => {
    setActivating(true);
    setError(null);
    try {
      const res = await base44.functions.invoke("activateClientLaunch", {
        business_profile_id: businessProfileId,
        launch_id: launch?.id,
      });
      const data = res?.data || {};
      if (data.error) { setError(data.error); return; }
      setActivatedAt(data.activated_at);
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || "Activation failed.");
    } finally {
      setActivating(false);
    }
  };

  const canActivate = overall === "pass" && !activatedAt && !!launch?.id;

  return (
    <div className="bot-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-heading text-base font-semibold text-gold">Launch Gate</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            All seven checks must pass before this client launch can be activated. A manual checkbox cannot substitute for verification.
          </p>
        </div>
        <Button onClick={runVerification} disabled={verifying || !businessProfileId} size="sm" variant="outline" className="min-h-[40px]">
          {verifying ? <><Loader2 className="mr-1 h-4 w-4 animate-spin" />Verifying…</> : <><Play className="mr-1 h-4 w-4" />Run verification</>}
        </Button>
      </div>

      {activatedAt && (
        <div className="mt-4 rounded-md border border-success/40 bg-success/10 p-3 text-sm text-success">
          <ShieldCheck className="mr-1 inline h-4 w-4" />
          Activated {new Date(activatedAt).toLocaleString()}
        </div>
      )}

      {error && (
        <div role="alert" className="mt-4 rounded-md border border-alert/30 bg-alert/10 p-3 text-sm text-alert">
          {error}
        </div>
      )}

      <div className="mt-4 space-y-2">
        {checks.length === 0 && loaded && (
          <p className="text-xs text-muted-foreground">No verification run yet. Click "Run verification" to check all seven gates.</p>
        )}
        {checks.map((c) => {
          const meta = STATUS_META[c.status] || STATUS_META.unverified;
          const Icon = meta.icon;
          return (
            <div key={c.key} className={`rounded-md border p-3 ${meta.className}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium">{c.label}</p>
                  <p className="mt-0.5 text-xs opacity-80">{c.evidence}</p>
                </div>
                <span className="flex shrink-0 items-center gap-1 text-xs font-semibold uppercase">
                  <Icon className="h-4 w-4" />{meta.label}
                </span>
              </div>
              {c.status !== 'pass' && c.fix_action && (
                <div className="mt-2 flex items-start gap-1.5 border-t border-current/20 pt-2 text-xs opacity-70">
                  <Wrench className="mt-0.5 h-3 w-3 shrink-0" />
                  <span>{c.fix_action}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-4">
        <div className="text-xs text-muted-foreground">
          Overall: <span className={`font-semibold ${overall === "pass" ? "text-success" : overall === "fail" ? "text-alert" : "text-gold"}`}>{overall.toUpperCase()}</span>
        </div>
        <Button
          onClick={activate}
          disabled={!canActivate || activating}
          size="sm"
          className="min-h-[40px] bot-gradient-gold text-black hover:opacity-90"
        >
          {activating ? <><Loader2 className="mr-1 h-4 w-4 animate-spin" />Activating…</> : <><Rocket className="mr-1 h-4 w-4" />Activate launch</>}
        </Button>
      </div>
      {!canActivate && !activatedAt && (
        <p className="mt-2 text-xs text-muted-foreground">
          {overall === "fail" ? "One or more checks failed — resolve them and re-run verification." : overall === "unverified" ? "Run verification first. Unverified checks block activation." : !launch?.id ? "Create a launch overview first." : "Activation unavailable."}
        </p>
      )}
    </div>
  );
}