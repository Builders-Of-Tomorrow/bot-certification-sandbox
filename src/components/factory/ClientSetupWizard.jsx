import React, { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { discardWizardConfigurationResponseForCertification } from "@/lib/wizardCertificationFault";
import { findCompletedClientFoundation, findOwnedClientConfiguration, readCompletedClientFoundation, verifyClientFoundation } from "@/lib/clientSetupRecovery";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  MODULE_REGISTRY,
  MODULE_DEPENDENCIES,
  REQUIRED_CORE_MODULE_IDS,
  MODULE_IDS,
  VERTICAL_PACK_IDS,
  normalizeClientConfiguration,
  validateDependencyGraph,
  toggleModuleWithDeps,
  disableParentAndFreeDeps,
  requiredBy,
} from "@/lib/clientFactory";
import { Check, ChevronLeft, ChevronRight, Loader2, Lock } from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";

const STEPS = ["Business", "Bottleneck", "Goal", "Starter pack", "Modules", "Brand", "Review"];

const BOTTLENECKS = [
  ["not_enough_leads", "Not enough leads"],
  ["capacity", "Too much demand / not enough capacity"],
  ["quote_follow_up", "Quoting or follow-up"],
  ["scheduling", "Scheduling or booking"],
  ["staffing", "Staffing"],
  ["invoicing", "Invoicing or bookkeeping"],
  ["retention", "Customer retention"],
  ["reputation", "Reviews or reputation"],
  ["admin", "Repetitive admin"],
  ["other", "Other / not sure yet"],
];

const GOALS = [
  ["grow_revenue", "Grow revenue"],
  ["more_customers", "Get more customers"],
  ["handle_demand", "Handle more existing demand"],
  ["save_time", "Save owner time"],
  ["improve_follow_up", "Improve follow-up"],
  ["grow_team", "Hire or grow the team"],
  ["organize", "Improve organization"],
  ["repeat_business", "Increase repeat business"],
];

const VERTICAL_LABELS = {
  bot_internal_sales: "BOT Internal Sales (pilot)",
  general: "General small business",
  contractor: "Contractor / trades",
  automotive: "Automotive",
  landscaping: "Landscaping",
  local_retail: "Local retail",
};

const INITIAL_FORM = {
  business_name: "",
  industry: "",
  service_area: "",
  services_text: "",
  ideal_customers: "",
  primary_bottleneck: "",
  bottleneck_notes: "",
  primary_goal: "",
  vertical_pack: "general",
  enabled_modules: [...MODULE_IDS],
  website_required: false,
  brand_name: "",
  brand_logo_url: "",
  brand_primary_color: "",
  brand_secondary_color: "",
  brand_accent_color: "",
  brand_voice: "",
};

function draftKey(userId) { return `bot_wizard_draft:${userId}`; }
function configIdKey(userId) { return `bot_wizard_config_id:${userId}`; }
function idemKeyKey(userId) { return `bot_wizard_idemkey:${userId}`; }
function successKey(userId) { return `bot_wizard_success:${userId}`; }
function newIdempotencyKey() {
  try { if (crypto?.randomUUID) return crypto.randomUUID(); } catch {}
  return `wz-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function FieldLabel({ children }) {
  return <label className="text-xs font-medium text-muted-foreground">{children}</label>;
}

function ChoiceCard({ selected, onClick, title, description = "" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full rounded-md border p-4 text-left transition-colors ${selected ? "border-gold/60 bg-gold/10" : "border-border bg-white/[0.03] hover:bg-white/[0.06]"}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium">{title}</p>
          {description && <p className="mt-1 text-xs text-muted-foreground">{description}</p>}
        </div>
        {selected && <Check className="h-4 w-4 shrink-0 text-gold" />}
      </div>
    </button>
  );
}

export default function ClientSetupWizard({ onComplete }) {
  const queryClient = useQueryClient();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(INITIAL_FORM);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(null);
  const [userId, setUserId] = useState(null);
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [pendingChoice, setPendingChoice] = useState(null);
  const [hydrating, setHydrating] = useState(true);
  const [hydrationError, setHydrationError] = useState("");
  const [hydrationAttempt, setHydrationAttempt] = useState(0);
  const submitting = useRef(false);
  const hydratedRef = useRef(false);
  const newBusinessRef = useRef(false);

  // Block setup until the signed-in owner's persisted foundation is checked.
  // Storage can disappear on a new device or session without making setup new.
  useEffect(() => {
    let alive = true;
    hydratedRef.current = false;
    setHydrating(true);
    setHydrationError("");
    (async () => {
      try {
        const u = await base44.auth.me();
        if (!u?.id) throw new Error("You must be signed in to check your setup.");
        if (!alive) return;
        setUserId(u.id);
        let draft = null;
        let marker = null;
        try { draft = JSON.parse(localStorage.getItem(draftKey(u.id)) || "null"); } catch {}
        try { marker = JSON.parse(sessionStorage.getItem(successKey(u.id)) || "null"); } catch {}
        let foundation = null;
        if (marker?.configuration_id) {
          try {
            const configuration = await base44.entities.ClientConfiguration.get(marker.configuration_id);
            foundation = await readCompletedClientFoundation(base44, u, configuration);
          } catch (e) {
            // A missing cached record may be stale. Other read failures must
            // not unlock a new setup and cause another duplicate.
            if ((e?.status || e?.response?.status) !== 404) throw e;
          }
        }
        newBusinessRef.current = draft?.new_business === true;
        if (!foundation && (!newBusinessRef.current || draft?.form?.business_name?.trim())) {
          foundation = await findCompletedClientFoundation(base44, u, draft?.form?.business_name || "");
        }
        if (!alive) return;
        if (foundation) {
          setDone(foundation);
          try {
            sessionStorage.setItem(successKey(u.id), JSON.stringify({
              profile_id: foundation.profile.id,
              configuration_id: foundation.configuration.id,
            }));
          } catch {}
        } else {
          setDone(null);
          let key = null;
          try { key = localStorage.getItem(idemKeyKey(u.id)); } catch {}
          if (!key) {
            key = newIdempotencyKey();
            try { localStorage.setItem(idemKeyKey(u.id), key); } catch {}
          }
          setIdempotencyKey(key);
          if (draft?.form) setForm({ ...INITIAL_FORM, ...draft.form });
          if (Number.isInteger(draft?.step)) {
            setStep(Math.max(0, Math.min(STEPS.length - 1, draft.step)));
          }
        }
        hydratedRef.current = true;
      } catch (e) {
        if (alive) setHydrationError(e?.message || "Could not check your existing setup. Try again.");
      } finally {
        if (alive) setHydrating(false);
      }
    })();
    return () => { alive = false; };
  }, [hydrationAttempt]);

  useEffect(() => {
    if (!userId || !hydratedRef.current || hydrating || hydrationError || done) return;
    try {
      localStorage.setItem(draftKey(userId), JSON.stringify({ form, step, new_business: newBusinessRef.current }));
    } catch {
      // local draft persistence is a convenience only
    }
  }, [form, step, userId, hydrating, hydrationError, done]);

  const progress = Math.round(((step + 1) / STEPS.length) * 100);
  const services = useMemo(
    () => form.services_text.split(",").map((item) => item.trim()).filter(Boolean),
    [form.services_text]
  );

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const validateStep = () => {
    if (step === 0 && !form.business_name.trim()) return "Business name is required.";
    if (step === 1 && !form.primary_bottleneck) return "Choose the main bottleneck so BOT knows what to solve first.";
    if (step === 2 && !form.primary_goal) return "Choose the main goal for the first version.";
    return "";
  };

  const next = () => {
    const message = validateStep();
    if (message) { setError(message); return; }
    setError("");
    setStep((value) => Math.min(STEPS.length - 1, value + 1));
  };

  const back = () => {
    setError("");
    setStep((value) => Math.max(0, value - 1));
  };

  const onToggleModule = (id) => {
    if (REQUIRED_CORE_MODULE_IDS.includes(id)) return;
    // Disabling a parent frees its now-optional dependencies.
    if (MODULE_DEPENDENCIES[id] && form.enabled_modules.includes(id)) {
      setForm((current) => ({ ...current, enabled_modules: disableParentAndFreeDeps(current.enabled_modules, id) }));
      return;
    }
    const nextEnabled = toggleModuleWithDeps(form.enabled_modules, id);
    if (nextEnabled === null) {
      // Locked dependency — offer the choice instead of silently deselecting.
      setPendingChoice({ moduleId: id, parents: requiredBy(id, form.enabled_modules) });
      return;
    }
    setForm((current) => ({ ...current, enabled_modules: nextEnabled }));
  };

  const keepDependency = () => setPendingChoice(null);
  const disableParents = () => {
    let next = [...form.enabled_modules];
    for (const parent of pendingChoice.parents) {
      next = disableParentAndFreeDeps(next, parent);
    }
    setForm((current) => ({ ...current, enabled_modules: next }));
    setPendingChoice(null);
  };

  const finish = async () => {
    if (submitting.current || hydrating || hydrationError || !hydratedRef.current) return;
    submitting.current = true;
    setSaving(true);
    setError("");

    try {
      const user = await base44.auth.me();
      if (!user?.id || user.id !== userId) throw new Error("Your session changed. Reload the page before finishing setup.");

      const normalized = normalizeClientConfiguration({
        owner_user_id: user.id,
        business_name: form.business_name.trim(),
        industry: form.industry.trim(),
        vertical_pack: form.vertical_pack,
        primary_bottleneck: form.bottleneck_notes.trim()
          ? `${form.primary_bottleneck}: ${form.bottleneck_notes.trim()}`
          : form.primary_bottleneck,
        primary_goal: form.primary_goal,
        website_required: form.website_required,
        enabled_modules: form.enabled_modules,
        brand_name: form.brand_name.trim() || form.business_name.trim(),
        brand_logo_url: form.brand_logo_url.trim(),
        brand_primary_color: form.brand_primary_color.trim(),
        brand_secondary_color: form.brand_secondary_color.trim(),
        brand_accent_color: form.brand_accent_color.trim(),
        brand_voice: form.brand_voice.trim(),
        setup_status: "configuring",
        onboarding_step: STEPS.length,
        launch_status: "not_started",
      });

      // Client-side dependency validation (server-side repeats this).
      const { valid, errors } = validateDependencyGraph(normalized.enabled_modules);
      if (!valid) throw new Error(errors.join(" "));

      // Reuse a stored configuration ID only after verifying ownership and
      // distinguishing not-found from a network/authorization error so a
      // failed read never causes a duplicate configuration.
      let existing = null;
      const savedConfigId = localStorage.getItem(configIdKey(user.id));
      if (savedConfigId) {
        try {
          existing = await base44.entities.ClientConfiguration.get(savedConfigId);
        } catch (e) {
          const status = e?.status || e?.response?.status;
          if (status === 404) {
            existing = null;
          } else {
            throw new Error("Could not verify your saved draft. Check your connection and try again.");
          }
        }
        if (existing && existing.owner_user_id !== user.id) existing = null;
      }

      // Check persisted owner + business identity even with a fresh browser key.
      // Recover a completed foundation without invoking any write or scan.
      const matching = await findOwnedClientConfiguration(base44, user, form.business_name);
      if (matching) {
        const foundation = await readCompletedClientFoundation(base44, user, matching);
        if (foundation) {
          try {
            sessionStorage.setItem(successKey(user.id), JSON.stringify({
              profile_id: foundation.profile.id,
              configuration_id: foundation.configuration.id,
            }));
          } catch {}
          setDone(foundation);
          return;
        }
        existing = matching; // safely resume an interrupted setup
      }
      const setupKey = existing?.wizard_idempotency_key || idempotencyKey;

      // Save through the server-side function: validates the full dependency
      // graph + ownership, then saves atomically.
      const saveRes = await base44.functions.invoke("saveClientConfiguration", {
        configuration_id: existing?.id || undefined,
        idempotency_key: setupKey,
        ...normalized,
      });
      if (saveRes?.data?.error) throw new Error(saveRes.data.error);
      discardWizardConfigurationResponseForCertification(user, form.business_name.trim());
      let configuration = saveRes?.data?.configuration;
      if (!configuration?.id) throw new Error("Could not save client configuration.");

      // Store the config ID immediately so a retry after a setupBusinessTwin
      // failure reuses this configuration instead of creating a duplicate.
      localStorage.setItem(configIdKey(user.id), configuration.id);

      const response = await base44.functions.invoke("setupBusinessTwin", {
        client_configuration_id: configuration.id,
        business_name: form.business_name.trim(),
        industry: form.industry.trim(),
        service_area: form.service_area.trim(),
        services,
        ideal_customers: form.ideal_customers.trim(),
        goals: form.primary_goal,
        automation_level: "recommend",
      });
      if (response?.data?.error) throw new Error(response.data.error);
      const profile = response?.data?.profile;
      if (!profile?.id) throw new Error("Business Twin setup did not return a profile.");

      const saveRes2 = await base44.functions.invoke("saveClientConfiguration", {
        configuration_id: configuration.id,
        idempotency_key: setupKey,
        ...normalized,
        business_profile_id: profile.id,
        setup_status: "ready_for_review",
        onboarding_step: STEPS.length,
      });
      if (saveRes2?.data?.error) throw new Error(saveRes2.data.error);
      configuration = saveRes2?.data?.configuration;

      // Keep the owner-setup path consistent with the reusable Clean Client
      // Template: when Opportunity Radar is enabled, attempt the first scan now.
      // A scan failure does not invalidate an otherwise valid client foundation;
      // it can be retried safely from the Opportunities page.
      let firstOpportunityScan = {
        attempted: false,
        ok: false,
        created: 0,
        skipped_reason: "",
        error: "",
      };
      if (normalized.enabled_modules.includes("opportunity_radar")) {
        firstOpportunityScan.attempted = true;
        try {
          const scanRes = await base44.functions.invoke("opportunityEngine", { business_profile_id: profile.id });
          if (scanRes?.data?.error) throw new Error(scanRes.data.error);
          firstOpportunityScan.ok = scanRes?.data?.ok === true;
          firstOpportunityScan.created = Number(scanRes?.data?.created || 0);
        } catch (scanErr) {
          firstOpportunityScan.error = scanErr?.response?.data?.error || scanErr?.message || "Initial Opportunity Scan failed.";
        }
      } else {
        firstOpportunityScan.skipped_reason = "opportunity_radar module is disabled";
      }

      // Fresh, independent read confirms the required records actually persist
      // in the active database before we show success. A returned ID alone is
      // not proof — the Sep 28 run saved to Test while the owner checked
      // Production, so the records appeared "missing".
      let confirmedConfig = null;
      let confirmedProfile = null;
      try {
        confirmedConfig = await base44.entities.ClientConfiguration.get(configuration.id);
        confirmedProfile = await base44.entities.BusinessProfile.get(profile.id);
      } catch {
        throw new Error(
          `Saved records could not be confirmed after write. Your client may have been created — note these IDs — Business Twin: ${profile.id}, Configuration: ${configuration.id}. Check the workspace, or contact support.`
        );
      }
      if (!confirmedConfig?.id || !confirmedProfile?.id) {
        throw new Error(
          `Saved records could not be confirmed after write. Your client may have been created — note these IDs — Business Twin: ${profile.id}, Configuration: ${configuration.id}. Check the workspace, or contact support.`
        );
      }
      if (!verifyClientFoundation(user, confirmedConfig, confirmedProfile)) {
        throw new Error(
          `Client configuration is not linked to the Business Twin (expected ${profile.id}, found ${confirmedConfig.business_profile_id || "none"}). Note these IDs — Business Twin: ${profile.id}, Configuration: ${configuration.id}.`
        );
      }

      localStorage.removeItem(draftKey(user.id));
      localStorage.removeItem(configIdKey(user.id));
      localStorage.removeItem(idemKeyKey(user.id));
      try {
        sessionStorage.setItem(successKey(user.id), JSON.stringify({
          profile_id: confirmedProfile.id,
          configuration_id: confirmedConfig.id,
        }));
      } catch {}
      queryClient.invalidateQueries({ queryKey: ["business-profiles"] });
      setDone({ profile: confirmedProfile, configuration: confirmedConfig, firstOpportunityScan });
    } catch (err) {
      const raw = err?.response?.data?.error || err?.message || "";
      setError(
        /app not found/i.test(raw)
          ? "This app couldn't be reached (stale app reference). Reload the page and try again — your entries are kept."
          : (raw || "Could not finish client setup.")
      );
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  };

  if (hydrating || hydrationError) {
    return (
      <div className="mx-auto w-full max-w-2xl rounded-md border border-border p-6 text-center space-y-3">
        {hydrating ? (
          <div role="status" className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />Checking your saved setup…
          </div>
        ) : (
          <>
            <p role="alert" className="text-sm text-alert">{hydrationError}</p>
            <Button type="button" variant="outline" onClick={() => setHydrationAttempt((value) => value + 1)}>Retry setup check</Button>
          </>
        )}
      </div>
    );
  }

  if (done) {
    return (
      <div className="mx-auto w-full max-w-2xl space-y-4">
        <div className="rounded-md border border-gold/40 bg-gold/5 p-6 text-center space-y-3">
          <Check className="mx-auto h-8 w-8 text-gold" />
          <h2 className="font-display text-xl font-semibold">{done.recovered ? "Your business is already set up" : "Client foundation created"}</h2>
          <p className="text-sm text-muted-foreground">{done.profile?.business_name}</p>
          <div className="text-xs text-muted-foreground space-y-1 font-mono break-all">
            <p>Business Twin ID: {done.profile?.id}</p>
            <p>Configuration ID: {done.configuration?.id}</p>
          </div>
          <p className="text-xs text-muted-foreground">Save these IDs to confirm your client workspace saved correctly.</p>
          <Button
            type="button"
            onClick={() => {
              // Keep the verified completion marker when leaving this page.
              // Returning to /setup re-reads the records instead of starting over.
              onComplete?.(done);
            }}
            className="min-h-[44px] bot-gradient-gold text-black hover:opacity-90"
          >
            Go to Control Center
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-[44px]"
            onClick={() => {
              const key = newIdempotencyKey();
              newBusinessRef.current = true;
              try {
                sessionStorage.removeItem(successKey(userId));
                localStorage.removeItem(configIdKey(userId));
                localStorage.setItem(idemKeyKey(userId), key);
                localStorage.setItem(draftKey(userId), JSON.stringify({
                  form: INITIAL_FORM, step: 0, new_business: true,
                }));
              } catch {}
              setIdempotencyKey(key);
              setForm(INITIAL_FORM);
              setStep(0);
              setError("");
              setDone(null);
            }}
          >
            Set up another business
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <div>
        <div className="flex items-center justify-between gap-4 text-xs text-muted-foreground">
          <span>Client setup · Step {step + 1} of {STEPS.length}</span>
          <span>{progress}%</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div className="h-full bot-gradient-gold transition-all" style={{ width: `${progress}%` }} />
        </div>
        <h2 className="mt-4 font-display text-2xl font-semibold">{STEPS[step]}</h2>
      </div>

      <div className="rounded-md border border-border bg-white/[0.02] p-5 sm:p-6">
        {step === 0 && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5"><FieldLabel>Business name *</FieldLabel><Input value={form.business_name} onChange={set("business_name")} placeholder="Business name" /></div>
              <div className="space-y-1.5"><FieldLabel>Industry</FieldLabel><Input value={form.industry} onChange={set("industry")} placeholder="Construction, automotive…" /></div>
              <div className="space-y-1.5"><FieldLabel>Service area</FieldLabel><Input value={form.service_area} onChange={set("service_area")} placeholder="Town, region or service area" /></div>
              <div className="space-y-1.5"><FieldLabel>Main services</FieldLabel><Input value={form.services_text} onChange={set("services_text")} placeholder="Roofing, siding, repairs" /></div>
            </div>
            <div className="space-y-1.5"><FieldLabel>Ideal customers</FieldLabel><Textarea value={form.ideal_customers} onChange={set("ideal_customers")} rows={3} placeholder="Who do you serve best?" /></div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">What is holding the business back the most right now?</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {BOTTLENECKS.map(([id, label]) => <ChoiceCard key={id} selected={form.primary_bottleneck === id} onClick={() => setForm({ ...form, primary_bottleneck: id })} title={label} />)}
            </div>
            <div className="space-y-1.5"><FieldLabel>Anything BOT should know about it?</FieldLabel><Textarea value={form.bottleneck_notes} onChange={set("bottleneck_notes")} rows={3} placeholder="Short explanation — optional" /></div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">What result matters most for the first version?</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {GOALS.map(([id, label]) => <ChoiceCard key={id} selected={form.primary_goal === id} onClick={() => setForm({ ...form, primary_goal: id })} title={label} />)}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Choose the closest starter pack. You can still customize everything later.</p>
            {VERTICAL_PACK_IDS.map((id) => <ChoiceCard key={id} selected={form.vertical_pack === id} onClick={() => setForm({ ...form, vertical_pack: id })} title={VERTICAL_LABELS[id]} description={id === "bot_internal_sales" ? "Use BOT's own sales workflow to test lead capture, follow-ups, discovery, demos, and results. No connections are activated by choosing this pack." : ""} />)}
            {form.vertical_pack === "bot_internal_sales" && (
              <div className="rounded-md border border-gold/40 bg-gold/5 p-4 text-sm">
                <p className="font-medium text-gold">Pilot verification checklist</p>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
                  <li>Confirm the BOT workspace and capture the starting lead count.</li>
                  <li>Add one clearly marked test lead and verify its source.</li>
                  <li>Record outreach, discovery notes, follow-up date, and demo status in the same lead record.</li>
                  <li>Check the pipeline and proof against those records; exclude test leads from real results.</li>
                </ol>
                <p className="mt-3 text-xs text-muted-foreground">Email, calendar, and payment connections must be authorized and tested separately. Choosing this pack does not connect them or import messages.</p>
              </div>
            )}
          </div>
        )}

        {step === 4 && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Choose what this client needs. Core modules stay enabled. Selecting a parent module auto-enables its dependencies.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {MODULE_IDS.map((id) => {
                const reg = MODULE_REGISTRY[id];
                const core = REQUIRED_CORE_MODULE_IDS.includes(id);
                const selected = form.enabled_modules.includes(id);
                const parents = requiredBy(id, form.enabled_modules);
                const locked = parents.length > 0;
                return (
                  <div
                    key={id}
                    className={`rounded-md border p-4 transition-colors ${selected ? "border-gold/60 bg-gold/10" : "border-border bg-white/[0.03]"}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium">{reg.label}</p>
                        {core ? (
                          <p className="mt-1 text-xs text-muted-foreground">Core — always enabled</p>
                        ) : locked ? (
                          <p className="mt-1 flex items-center gap-1 text-xs text-gold">
                            <Lock className="h-3 w-3" /> Required by {parents.map((p) => MODULE_REGISTRY[p].label).join(", ")}
                          </p>
                        ) : (
                          <p className="mt-1 text-xs text-muted-foreground">Optional client module</p>
                        )}
                      </div>
                      {core ? (
                        <Lock className="h-4 w-4 shrink-0 text-muted-foreground" />
                      ) : locked ? (
                        <Lock className="h-4 w-4 shrink-0 text-gold" />
                      ) : selected ? (
                        <Check className="h-4 w-4 shrink-0 text-gold" />
                      ) : (
                        <div className="h-4 w-4 shrink-0 rounded-full border border-border" />
                      )}
                    </div>
                    {!core && (
                      <button
                        type="button"
                        onClick={() => onToggleModule(id)}
                        className={`mt-2 inline-flex min-h-[44px] items-center text-xs font-medium hover:underline ${locked ? "text-alert" : "text-gold"}`}
                      >
                        {locked ? "Disable dependency…" : selected ? "Disable" : "Enable"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5"><FieldLabel>Brand name</FieldLabel><Input value={form.brand_name} onChange={set("brand_name")} placeholder={form.business_name || "Brand name"} /></div>
              <div className="space-y-1.5"><FieldLabel>Logo URL</FieldLabel><Input value={form.brand_logo_url} onChange={set("brand_logo_url")} placeholder="Optional" /></div>
              <div className="space-y-1.5"><FieldLabel>Primary color</FieldLabel><Input value={form.brand_primary_color} onChange={set("brand_primary_color")} placeholder="#111111" /></div>
              <div className="space-y-1.5"><FieldLabel>Secondary color</FieldLabel><Input value={form.brand_secondary_color} onChange={set("brand_secondary_color")} placeholder="#ffffff" /></div>
              <div className="space-y-1.5"><FieldLabel>Accent color</FieldLabel><Input value={form.brand_accent_color} onChange={set("brand_accent_color")} placeholder="#d4af37" /></div>
              <div className="space-y-1.5"><FieldLabel>Brand voice</FieldLabel><Input value={form.brand_voice} onChange={set("brand_voice")} placeholder="Professional, friendly, direct…" /></div>
            </div>
            <label className="flex cursor-pointer items-center gap-3 rounded-md border border-border p-4">
              <input type="checkbox" checked={form.website_required} onChange={(event) => setForm({ ...form, website_required: event.target.checked })} className="h-4 w-4" />
              <span><span className="block text-sm font-medium">Website required</span><span className="block text-xs text-muted-foreground">Prepare website setup in the later branding phase.</span></span>
            </label>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-4 text-sm">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-md bg-white/5 p-4"><p className="text-xs text-muted-foreground">Business</p><p className="mt-1 font-medium">{form.business_name}</p><p className="text-xs text-muted-foreground">{form.industry || "Industry not specified"} · {form.service_area || "Service area not specified"}</p></div>
              <div className="rounded-md bg-white/5 p-4"><p className="text-xs text-muted-foreground">Starter pack</p><p className="mt-1 font-medium">{VERTICAL_LABELS[form.vertical_pack]}</p></div>
              <div className="rounded-md bg-white/5 p-4"><p className="text-xs text-muted-foreground">Main bottleneck</p><p className="mt-1 font-medium">{BOTTLENECKS.find(([id]) => id === form.primary_bottleneck)?.[1] || form.primary_bottleneck}</p></div>
              <div className="rounded-md bg-white/5 p-4"><p className="text-xs text-muted-foreground">Main goal</p><p className="mt-1 font-medium">{GOALS.find(([id]) => id === form.primary_goal)?.[1] || form.primary_goal}</p></div>
            </div>
            <div className="rounded-md bg-white/5 p-4"><p className="text-xs text-muted-foreground">Enabled modules</p><p className="mt-1">{form.enabled_modules.map((id) => MODULE_REGISTRY[id]?.label || id).join(", ")}</p></div>
            <div className="rounded-md bg-white/5 p-4"><p className="text-xs text-muted-foreground">Brand & website</p><p className="mt-1">{form.brand_name || form.business_name} · Website {form.website_required ? "required" : "not required"}</p></div>
            <p className="text-xs text-muted-foreground">Finishing creates one Client Configuration, one linked Business Twin, the standard BOT trust/onboarding foundation, and—when Opportunity Radar is enabled—attempts the first internal Opportunity Scan. No external customer action is taken.</p>
          </div>
        )}

        {error && <p className="mt-4 rounded-md border border-alert/30 bg-alert/10 px-3 py-2 text-sm text-alert">{error}</p>}
      </div>

      <div className="flex items-center justify-between gap-3">
        <Button type="button" variant="outline" onClick={back} disabled={step === 0 || saving} className="min-h-[44px]"><ChevronLeft className="mr-1 h-4 w-4" />Back</Button>
        {step < STEPS.length - 1 ? (
          <Button type="button" onClick={next} disabled={saving} className="min-h-[44px] bot-gradient-gold text-black hover:opacity-90">Next<ChevronRight className="ml-1 h-4 w-4" /></Button>
        ) : (
          <Button type="button" onClick={finish} disabled={saving} className="min-h-[44px] bot-gradient-gold text-black hover:opacity-90">
            {saving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Creating client system…</> : "Create Client Foundation"}
          </Button>
        )}
      </div>

      <Dialog open={!!pendingChoice} onOpenChange={(open) => !open && setPendingChoice(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Required by {pendingChoice?.parents.map((p) => MODULE_REGISTRY[p].label).join(", ") || "a parent module"}</DialogTitle>
            <DialogDescription>
              This module is a dependency of an enabled module. You can keep it enabled, or disable the module(s) that require it.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Button type="button" onClick={keepDependency} className="min-h-[44px] bot-gradient-gold text-black hover:opacity-90">Keep dependency enabled</Button>
            <Button type="button" variant="outline" onClick={disableParents} className="min-h-[44px]">
              Disable {pendingChoice?.parents.map((p) => MODULE_REGISTRY[p].label).join(", ")} too
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}