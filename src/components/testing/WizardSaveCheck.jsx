import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";

const TESTER_ID = "6acc34b3546d02940c189f28";
const FIXTURES = [
  "BOT_TEST_WIZARD_CONCURRENT_20261012",
  "BOT_TEST_WIZARD_RECOVERY_20261012",
];

export default function WizardSaveCheck({ user }) {
  const [busy, setBusy] = useState(false);
  const [evidence, setEvidence] = useState(null);
  const [error, setError] = useState("");
  const allowed = user?.id === TESTER_ID && user?.role === "user" &&
    window.location.hostname === "share--bot-certification-sandbox.base44.app";

  const checkAuthorization = async () => {
    if (!allowed || busy) return;
    setBusy(true); setError(""); setEvidence(null);
    try {
      const actor = await base44.auth.me();
      if (actor.id !== TESTER_ID || actor.role !== "user") throw new Error("Real regular-user session is required.");
      const responses = [];
      for (const handler of ["applyConversationOutcome", "notifyPipelineStageChange"]) {
        try {
          const response = await base44.functions.invoke(handler, {});
          responses.push({ handler, status: response.status, error: response.data?.error || null });
        } catch (failure) {
          responses.push({ handler, status: failure?.response?.status || null,
            error: failure?.response?.data?.error || failure?.message || "Unknown failure" });
        }
      }
      setEvidence({ result: responses.every((r) => r.status === 403 && r.error === "Forbidden") ? "PASS" : "FAIL",
        check: "Live non-admin authorization", actor_id: actor.id, actor_role: actor.role,
        checked_at: new Date().toISOString(), payload: {}, responses });
    } catch (failure) {
      setError(failure?.message || "Authorization verification failed.");
    } finally { setBusy(false); }
  };

  const inspect = async (name) => {
    if (!allowed || busy) return;
    setBusy(true); setError(""); setEvidence(null);
    try {
      const actor = await base44.auth.me();
      if (actor.id !== TESTER_ID || actor.role !== "user") throw new Error("Real regular-user session is required.");
      const [configurations, profiles] = await Promise.all([
        base44.entities.ClientConfiguration.filter({ owner_user_id: actor.id, business_name: name }, "created_date", 100),
        base44.entities.BusinessProfile.filter({ business_name: name }, "created_date", 100),
      ]);
      const scopes = [];
      for (const profile of profiles) {
        const [trust, missions] = await Promise.all([
          base44.entities.TrustProfile.filter({ business_profile_id: profile.id }, "created_date", 100),
          base44.entities.Mission.filter({ business_profile_id: profile.id, name: "Complete onboarding" }, "created_date", 100),
        ]);
        const capabilityCounts = {};
        for (const row of trust) capabilityCounts[row.capability] = (capabilityCounts[row.capability] || 0) + 1;
        scopes.push({
          profile_id: profile.id,
          created_by_id: profile.created_by_id,
          client_configuration_id: profile.client_configuration_id,
          is_sample: profile.is_sample,
          bot_test_fixture: profile.bot_test_fixture === true,
          automation_paused: profile.automation_paused,
          trust_count: trust.length,
          distinct_capabilities: Object.keys(capabilityCounts).length,
          capability_counts: capabilityCounts,
          onboarding_mission_count: missions.length,
          onboarding_mission_ids: missions.map((m) => m.id),
        });
      }
      const config = configurations[0]; const profile = profiles[0]; const scope = scopes[0];
      const linked = configurations.length === 1 && profiles.length === 1 &&
        config.owner_user_id === actor.id && profile.created_by_id === actor.id &&
        config.business_profile_id === profile.id && profile.client_configuration_id === config.id;
      const complete = linked && ["ready_for_review", "complete"].includes(config.setup_status) &&
        scope.trust_count === 10 && scope.distinct_capabilities === 10 &&
        scope.onboarding_mission_count === 1;
      const fixtureSafe = scope?.bot_test_fixture === true && scope?.automation_paused === true;
      setEvidence({
        result: complete && fixtureSafe ? "PASS" : "INCOMPLETE_OR_FAIL",
        foundation_result: complete ? "PASS" : "INCOMPLETE_OR_FAIL",
        fixture_safety_result: fixtureSafe ? "PASS" : "INCOMPLETE_OR_FAIL",
        fixture: name, actor_id: actor.id, actor_role: actor.role,
        checked_at: new Date().toISOString(),
        configuration_count: configurations.length,
        profile_count: profiles.length,
        links_verified: linked,
        configurations: configurations.map((c) => ({
          id: c.id, owner_user_id: c.owner_user_id, business_profile_id: c.business_profile_id,
          setup_status: c.setup_status, onboarding_step: c.onboarding_step,
          wizard_idempotency_key: c.wizard_idempotency_key,
        })),
        scopes,
      });
    } catch (e) {
      setError(e?.response?.data?.error || e?.message || "Inspection failed.");
    } finally { setBusy(false); }
  };

  return (
    <main className="min-h-screen bg-background p-4 text-foreground">
      <div className="mx-auto max-w-3xl space-y-4">
        <h1 className="font-heading text-xl text-gold">Wizard save verification</h1>
        <p className="text-sm text-muted-foreground">Real session role: {user?.role}. Inspect synthetic Test fixtures or verify authorization with empty handler payloads.</p>
        {!allowed && <p>Use the authorized regular-user account and clone Testing link.</p>}
        <div className="flex flex-wrap gap-2">
          <Button disabled={!allowed || busy} onClick={checkAuthorization}>Check live non-admin authorization</Button>
          {FIXTURES.map((name, index) => <Button key={name} disabled={!allowed || busy} onClick={() => inspect(name)}>
            {index === 0 ? "Inspect concurrency fixture" : "Inspect recovery fixture"}
          </Button>)}
        </div>
        {error && <p role="alert" className="text-alert">{error}</p>}
        {evidence && <div className="rounded border border-border p-4">
          <h2 className="font-semibold">Verification: {evidence.result}</h2>
          <pre className="mt-3 overflow-x-auto text-xs">{JSON.stringify(evidence, null, 2)}</pre>
        </div>}
      </div>
    </main>
  );
}
