import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";

const TESTER_ID = "6acc34b3546d02940c189f28";
const FIXTURE_NAME = "BOT_TEST_OWNER_ISOLATION_20261012_A";
const MODULES = ["executive", "dashboard", "business_twin", "approvals", "tasks"];
const OTHER = {
  profile: "6acc24d1ea6083f244b2c118",
  configuration: "6acc24d0c7f90837db1de469",
  task: "6acc2bf44260cc92609f4e50",
};
const TEST_HOST = "share--bot-certification-sandbox.base44.app";

function summaryError(error) {
  return String(error?.response?.data?.error || error?.message || "Request failed");
}

async function invoke(name, payload) {
  const response = await base44.functions.invoke(name, payload);
  if (response?.data?.error) throw new Error(response.data.error);
  return response.data;
}

export default function ClientOwnerIsolationCheck({ user }) {
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState([]);
  const [fixture, setFixture] = useState(null);
  const enabled = user?.id === TESTER_ID && user?.role === "user" &&
    window.location.hostname === TEST_HOST;

  const run = async () => {
    if (!enabled || busy) return;
    setBusy(true);
    setResults([]);
    const rows = [];
    const record = (label, pass, detail) => {
      rows.push({ label, result: pass ? "PASS" : "FAIL", detail });
      setResults([...rows]);
    };
    const deniedRead = async (label, entity, id) => {
      try {
        const value = await base44.entities[entity].get(id);
        record(label, !value, value ? "Foreign record was returned." : "No record returned.");
      } catch (error) {
        const status = error?.response?.status || error?.status;
        const message = summaryError(error);
        const denied = [403, 404].includes(status) || /permission denied|not found|not authorized/i.test(message);
        record(label, denied, String(status || "SDK error") + ": " + message);
      }
    };
    const rejectedFunction = async (label, name, payload) => {
      try {
        await invoke(name, payload);
        record(label, false, "Foreign operation succeeded.");
      } catch (error) {
        const status = error?.response?.status || error?.status;
        record(label, [403, 404].includes(status),
          String(status || "error") + ": " + summaryError(error));
      }
    };

    try {
      // Verify the real session immediately before any Test fixture write.
      const actor = await base44.auth.me();
      if (actor.id !== TESTER_ID || actor.role !== "user" || window.location.hostname !== TEST_HOST) {
        throw new Error("Real regular-user Test session is required.");
      }
      const saved = await invoke("saveClientConfiguration", {
        business_name: FIXTURE_NAME,
        idempotency_key: "bot-owner-isolation-20261012-a",
        industry: "Synthetic certification",
        enabled_modules: MODULES,
        setup_status: "configuring",
        onboarding_step: 1,
      });
      const configuration = saved?.configuration;
      if (!configuration?.id || configuration.owner_user_id !== actor.id) {
        throw new Error("Own configuration was not confirmed.");
      }
      const twin = await invoke("setupBusinessTwin", {
        client_configuration_id: configuration.id,
        business_name: FIXTURE_NAME,
        industry: "Synthetic certification",
        automation_level: "observe",
        services: ["Test fixture only"],
      });
      const profile = twin?.profile;
      if (!profile?.id || profile.created_by_id !== actor.id ||
          profile.client_configuration_id !== configuration.id) {
        throw new Error("Own workspace ownership/link was not confirmed.");
      }
      setFixture({ profile_id: profile.id, configuration_id: configuration.id });
      record("Own fixture ownership", true, "Configuration and Business Twin belong to the real regular user.");

      const ownProfile = await base44.entities.BusinessProfile.get(profile.id);
      record("Read own BusinessProfile", ownProfile?.id === profile.id, "Own ID: " + (ownProfile?.id || "missing"));
      const ownConfiguration = await base44.entities.ClientConfiguration.get(configuration.id);
      record("Read own ClientConfiguration", ownConfiguration?.id === configuration.id &&
        ownConfiguration.owner_user_id === actor.id, "Own ID: " + (ownConfiguration?.id || "missing"));

      const profiles = await base44.entities.BusinessProfile.list("-updated_date", 100);
      record("List workspace isolation", profiles.some((p) => p.id === profile.id) &&
        profiles.every((p) => p.created_by_id === actor.id) &&
        !profiles.some((p) => p.id === OTHER.profile), "Returned " + profiles.length + " accessible workspace(s).");
      const configurations = await base44.entities.ClientConfiguration.list("-updated_date", 100);
      record("List configuration isolation", configurations.some((c) => c.id === configuration.id) &&
        configurations.every((c) => c.owner_user_id === actor.id) &&
        !configurations.some((c) => c.id === OTHER.configuration), "Returned " + configurations.length + " accessible configuration(s).");

      await deniedRead("Read foreign BusinessProfile", "BusinessProfile", OTHER.profile);
      await deniedRead("Read foreign ClientConfiguration", "ClientConfiguration", OTHER.configuration);
      await deniedRead("Read foreign AITask", "AITask", OTHER.task);

      const tasks = await base44.entities.AITask.list("-updated_date", 100);
      record("List task isolation", tasks.every((t) => t.created_by_id === actor.id || t.owner_user_id === actor.id) &&
        !tasks.some((t) => t.id === OTHER.task), "Returned " + tasks.length + " accessible task(s).");
      const approvals = await base44.entities.Approval.list("-updated_date", 100);
      record("List approval isolation", approvals.every((a) => a.created_by_id === actor.id || a.owner_user_id === actor.id) &&
        !approvals.some((a) => a.business_profile_id === OTHER.profile), "Returned " + approvals.length + " accessible approval(s).");

      // Synthetic foreign fixtures only. No delete, approval decision or execution probes.
      try {
        await base44.entities.BusinessProfile.update(OTHER.profile, {
          description: "BOT_TEST_UNAUTHORIZED_OWNER_WRITE_20261012",
        });
        record("Update foreign BusinessProfile", false, "Foreign update succeeded; preserve evidence and review the Test fixture.");
      } catch (error) {
        const status = error?.response?.status || error?.status;
        const message = summaryError(error);
        record("Update foreign BusinessProfile", [403, 404].includes(status) ||
          /permission denied|not found|not authorized/i.test(message),
          String(status || "SDK error") + ": " + message);
      }
      await rejectedFunction("Create Twin using foreign configuration", "setupBusinessTwin", {
        client_configuration_id: OTHER.configuration,
        business_name: "BOT_TEST_FOREIGN_LINK_20261012",
        automation_level: "observe",
      });
      await rejectedFunction("Save foreign client configuration", "saveClientConfiguration", {
        configuration_id: OTHER.configuration,
        business_name: "BOT_TEST_CERT_20261011_2005",
        enabled_modules: MODULES,
      });

      // A harmless own-record edit proves that successful ownership is usable.
      const originalDescription = ownProfile.description || "";
      await base44.entities.BusinessProfile.update(profile.id, {
        description: "BOT_TEST_OWNER_WRITE_20261012",
        is_sample: true,
      });
      const updated = await base44.entities.BusinessProfile.get(profile.id);
      record("Update own BusinessProfile", updated?.description === "BOT_TEST_OWNER_WRITE_20261012",
        "Synthetic description edit read back.");
      await base44.entities.BusinessProfile.update(profile.id, { description: originalDescription });

      record("Fixture retained", true, "Own sample workspace retained; foreign synthetic workspace needs owner preservation check.");
    } catch (error) {
      record("Test run stopped", false, summaryError(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-background p-4 text-foreground">
      <div className="mx-auto max-w-3xl space-y-4">
        <h1 className="font-heading text-xl text-gold">Client-owner isolation check</h1>
        <p className="text-sm text-muted-foreground">
          Real session role: {user?.role}. This test uses two synthetic Test workspaces.
        </p>
        <p className="text-sm text-muted-foreground">
          Creates or reuses your Test workspace, checks own access and denied foreign access, and retains the fixture.
        </p>
        {!enabled && <p>Open the clone Testing link with the authorized regular-user account to run this check.</p>}
        <Button onClick={run} disabled={!enabled || busy}>
          {busy ? "Running…" : "Run client-owner isolation checks"}
        </Button>
        {fixture && <pre className="overflow-x-auto rounded border border-border p-3 text-xs">{JSON.stringify(fixture, null, 2)}</pre>}
        <div className="space-y-2" aria-live="polite">
          {results.map((row, index) => (
            <section key={index} className="rounded border border-border p-3">
              <p className="font-semibold">{row.label}: <span className={row.result === "PASS" ? "text-success" : "text-alert"}>{row.result}</span></p>
              <p className="mt-1 break-words text-xs text-muted-foreground">{row.detail}</p>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
