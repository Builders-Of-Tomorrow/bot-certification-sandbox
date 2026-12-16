import React, { useState, useEffect, useCallback, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Loader2, Play, Lock, AlertTriangle } from "lucide-react";
import ClientOwnerIsolationCheck from "@/components/testing/ClientOwnerIsolationCheck";
import WizardSaveCheck from "@/components/testing/WizardSaveCheck";

const ALLOWED_USER_IDS = ["6acc34b3546d02940c189f28"];

// Helper: invoke a backend function, catching Axios errors for non-2xx responses.
async function invoke(name, payload) {
  try {
    const res = await base44.functions.invoke(name, payload);
    return { status: res.status, body: res.data, ok: true };
  } catch (err) {
    return {
      status: err?.response?.status || 0,
      body: err?.response?.data || { error: err?.message || "Unknown error" },
      ok: false,
    };
  }
}

// Helper: wrap a frontend SDK call, catching errors.
async function sdkCatch(fn) {
  try {
    const result = await fn();
    return { ok: true, result };
  } catch (err) {
    return {
      ok: false,
      status: err?.response?.status || 0,
      error: err?.response?.data?.error || err?.message || "Unknown error",
    };
  }
}

function StatusBadge({ status }) {
  const is2xx = status >= 200 && status < 300;
  const is403 = status === 403;
  const is404 = status === 404;
  const cls = is2xx
    ? "text-success border-success/40 bg-success/10"
    : is403
    ? "text-alert border-alert/40 bg-alert/10"
    : is404
    ? "text-gold border-gold/40 bg-gold/10"
    : "text-muted-foreground border-border bg-muted/10";
  return (
    <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-mono font-semibold ${cls}`}>
      {status || "ERR"}
    </span>
  );
}

function ResultRow({ label, tag, status, body, audit = null, error = null }) {
  return (
    <div className="rounded-md border border-white/10 bg-black/40 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-sm text-gold">{label}</span>
        <div className="flex items-center gap-2">
          {tag && (
            <span className="rounded border border-gold/30 bg-gold/5 px-1.5 py-0.5 text-[10px] font-mono text-gold/70">
              {tag}
            </span>
          )}
          <StatusBadge status={status} />
        </div>
      </div>
      {error && (
        <p className="mt-1.5 text-xs text-alert">{error}</p>
      )}
      {body && (
        <pre className="mt-1.5 overflow-x-auto rounded bg-black/60 p-2 text-[11px] text-muted-foreground max-h-32">
          {JSON.stringify(body, null, 2)}
        </pre>
      )}
      {audit && (
        <div className="mt-1.5 text-[11px] text-gold/60">
          AuditLog: <span className="font-mono">{audit.action}</span> | result: <span className="font-mono">{audit.result}</span>
          {audit.id && <span className="ml-2 text-muted-foreground">({audit.id.slice(-8)})</span>}
        </div>
      )}
    </div>
  );
}

function Section({ title, tag, children }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 border-b border-gold/20 pb-2">
        <h2 className="font-heading text-base font-semibold text-gold">{title}</h2>
        {tag && (
          <span className="rounded border border-gold/30 bg-gold/5 px-2 py-0.5 text-[10px] font-mono text-gold/70">
            {tag}
          </span>
        )}
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function SalesAuthorizationCheck({ user }) {
  const [busy, setBusy] = useState(false);
  const [evidence, setEvidence] = useState(null);
  const [error, setError] = useState("");
  const permitted = user?.id === "6acd464d38629fc4c28f3085" && user?.role === "sales_closer" &&
    window.location.hostname === "share--bot-certification-sandbox.base44.app";

  const check = async () => {
    if (!permitted || busy) return;
    setBusy(true); setEvidence(null); setError("");
    try {
      const actor = await base44.auth.me();
      if (actor.id !== "6acd464d38629fc4c28f3085" || actor.role !== "sales_closer") {
        throw new Error("Sign in with the approved sales-closer account.");
      }
      const responses = [];
      for (const handler of ["applyConversationOutcome", "notifyPipelineStageChange"]) {
        const response = await invoke(handler, {});
        responses.push({ handler, status: response.status, error: response.body?.error || null });
      }
      setEvidence({
        result: responses.every((r) => r.status === 403 && r.error === "Forbidden") ? "PASS" : "FAIL",
        check: "Live sales-closer authorization",
        app_id: "6acba3f0176155e7cebeec91",
        host: window.location.hostname, actor_id: actor.id, actor_role: actor.role,
        checked_at: new Date().toISOString(), payload: {}, responses,
      });
    } catch (failure) {
      setError(failure?.message || "Verification failed.");
    } finally { setBusy(false); }
  };

  return (
    <main className="min-h-screen bg-background p-4 text-foreground">
      <div className="mx-auto max-w-3xl space-y-4">
        <h1 className="font-heading text-xl text-gold">Sales-closer authorization verification</h1>
        <p>Session role: {user?.role || "signed out"}. Account ID: {user?.id || "none"}.</p>
        <p className="text-sm text-muted-foreground">This check sends empty payloads to two handlers. No business record IDs are supplied.</p>
        {!permitted && <p>Sign in with the approved sales-closer account using the sandbox Testing link.</p>}
        <Button disabled={!permitted || busy} onClick={check}>Check live sales-closer authorization</Button>
        {error && <p role="alert">{error}</p>}
        {evidence && <div className="rounded border border-border p-4">
          <h2 className="font-semibold">Verification: {evidence.result}</h2>
          <pre className="mt-3 overflow-x-auto text-xs">{JSON.stringify(evidence, null, 2)}</pre>
        </div>}
      </div>
    </main>
  );
}

export default function HardeningCheck() {
  const authorizationOnly = new URLSearchParams(window.location.search).get("sales_auth_check") === "1";
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [testData, setTestData] = useState(null);
  const [authResults, setAuthResults] = useState(null);
  const [roleBoundaryResults, setRoleBoundaryResults] = useState(null);
  const [auditLogs, setAuditLogs] = useState(null);
  const [rlsResults, setRlsResults] = useState(null);
  const [dnsResults, setDnsResults] = useState(null);
  const [running, setRunning] = useState(false);
  const [setupError, setSetupError] = useState(null);
  const ranRef = useRef(false);

  const isAdmin = user?.role === "admin";
  const isAuthorizedTester = ALLOWED_USER_IDS.includes(user?.id);
  const isSalesCloser = isAuthorizedTester && user?.role === "sales_closer";
  const isClientOwnerTester = isAuthorizedTester && user?.role === "user";
  const allowed = isAdmin || isSalesCloser;

  useEffect(() => {
    base44.auth
      .me()
      .then((u) => setUser(u))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const runAll = useCallback(async () => {
    if (authorizationOnly || !allowed || running) return;
    setRunning(true);
    setSetupError(null);
    setAuthResults(null);
    setRoleBoundaryResults(null);
    setAuditLogs(null);
    setRlsResults(null);
    setDnsResults(null);

    // Step 1: Setup — get test data ids
    const setupRes = await invoke("setupHardeningTest", { action: "setup" });
    if (!setupRes.ok || setupRes.body?.error) {
      setSetupError(setupRes.body?.error || "Setup failed");
      setRunning(false);
      return;
    }
    const td = setupRes.body;
    setTestData(td);

    // Step 2: GAP 1 — Authorization tests (real functions, real session)
    const auth = {};
    auth.register = await invoke("manageTemplateRegistry", {
      action: "register",
      template_id: td.test_template_id,
    });
    auth.revoke = await invoke("manageTemplateRegistry", {
      action: "revoke",
      registry_id: td.test_registry_id,
      revoke_reason: "HARDENING TEST",
    });
    auth.oauth = await invoke("saveExternalAccountVerification", {
      business_profile_id: td.business_profile_id,
      account_type: "stripe",
      method: "oauth",
      evidence: "test-oauth-token",
      account_label: "HARDENING-TEST-OAUTH",
    });
    auth.attestation = await invoke("saveExternalAccountVerification", {
      business_profile_id: td.business_profile_id,
      account_type: "other",
      method: "admin_attestation",
      evidence: "test-evidence",
      reason: "HARDENING TEST",
      account_label: "HARDENING-TEST-ATTEST",
    });
    setAuthResults(auth);

    // Step 2B: Critical role boundaries — fake IDs, so no record can change.
    if (isSalesCloser) {
      const boundaries = {};
      boundaries.decideApproval = await invoke("decideApproval", {
        approval_id: "hardening-nonexistent-approval",
        decision: "approved",
      });
      boundaries.executeTask = await invoke("executeTask", {
        approval_id: "hardening-nonexistent-approval",
      });
      boundaries.saveClientConfiguration = await invoke("saveClientConfiguration", {
        business_name: "HARDENING-NONEXISTENT",
        enabled_modules: ["executive", "dashboard", "business_twin"],
      });
      setRoleBoundaryResults(boundaries);
    }

    // Step 3: Audit lookup — find AuditLog entries created by the auth tests
    const auditRes = await invoke("setupHardeningTest", { action: "audit" });
    if (auditRes.ok && auditRes.body?.audit_logs) {
      setAuditLogs(auditRes.body.audit_logs);
    }

    // Step 4: GAP 2 — RLS tests (sales_closer only, using frontend SDK)
    if (isSalesCloser) {
      const rls = {};

      // List all ExternalAccountVerification records (RLS-enforced)
      const listRes = await sdkCatch(() =>
        base44.entities.ExternalAccountVerification.list("-created_date", 50)
      );
      if (listRes.ok) {
        rls.list = {
          ok: true,
          count: listRes.result.length,
          records: listRes.result.map((r) => ({
            id: r.id,
            owner_user_id: r.owner_user_id,
            account_label: r.account_label,
          })),
        };
      } else {
        rls.list = { ok: false, status: listRes.status, error: listRes.error };
      }

      // Try to update the other user's record
      rls.updateOther = await sdkCatch(() =>
        base44.entities.ExternalAccountVerification.update(td.other_record_id, {
          evidence: "HACKED",
        })
      );

      // Try to delete the other user's record
      rls.deleteOther = await sdkCatch(() =>
        base44.entities.ExternalAccountVerification.delete(td.other_record_id)
      );

      // verifyLaunchGate with unowned workspace
      rls.verifyGate = await invoke("verifyLaunchGate", {
        business_profile_id: td.business_profile_id,
        launch_id: "fake-launch-id",
      });

      setRlsResults(rls);
    }

    // Step 5: GAP 3 — DNS mocked tests (any user)
    const dns = {};
    const domain = "example-test-domain.com";

    // Issue a token, then issue a second one for the same workspace + domain.
    // Tokens are random, so the two must differ — nothing public predicts them.
    const tokenRes = await invoke("testDnsVerification", {
      business_profile_id: td.business_profile_id,
      domain,
      mock_txt_records: [],
    });
    const token = tokenRes.body?.token || "";
    const secondTokenRes = await invoke("testDnsVerification", {
      business_profile_id: td.business_profile_id,
      domain,
      mock_txt_records: [],
    });
    const secondToken = secondTokenRes.body?.token || "";
    const tokensDiffer = Boolean(token && secondToken && token !== secondToken);
    dns.nonDeterministic = {
      status: tokensDiffer ? "verified" : "pending",
      body: {
        first_token: token,
        second_token: secondToken,
        distinct: tokensDiffer,
        valid_format: Boolean(tokenRes.body?.token_is_valid_format),
      },
    };

    // Test 1: exact TXT match → expect "verified"
    dns.matchingToken = await invoke("testDnsVerification", {
      business_profile_id: td.business_profile_id,
      domain,
      token,
      mock_txt_records: [token],
    });

    // Test 2: TXT record that only contains the token → expect "pending"
    dns.substringRecord = await invoke("testDnsVerification", {
      business_profile_id: td.business_profile_id,
      domain,
      token,
      mock_txt_records: [`prefix-${token}-suffix`],
    });

    setDnsResults(dns);
    setRunning(false);
  }, [authorizationOnly, allowed, isSalesCloser, running]);

  // Auto-run on load
  useEffect(() => {
    if (!authorizationOnly && allowed && !running && !ranRef.current) {
      ranRef.current = true;
      runAll();
    }
  }, [authorizationOnly, allowed, running, runAll]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-gold" />
      </div>
    );
  }

  if (authorizationOnly) return <SalesAuthorizationCheck user={user} />;

  if (isClientOwnerTester) {
    if (new URLSearchParams(window.location.search).get("wizard_save_check") === "1") return <WizardSaveCheck user={user} />;
    return <ClientOwnerIsolationCheck user={user} />;
  }

  if (!allowed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-center">
          <Lock className="mx-auto h-12 w-12 text-muted-foreground" />
          <p className="mt-4 font-mono text-sm text-muted-foreground">
            Access denied. This page is restricted to authorized test users.
          </p>
        </div>
      </div>
    );
  }

  // Match AuditLog entries to auth test results
  const findAudit = (tool, actionContains) => {
    if (!auditLogs) return null;
    const match = auditLogs.find(
      (l) => l.tool === tool && (l.action || "").includes(actionContains)
    );
    return match || null;
  };

  return (
    <div className="min-h-screen bg-background p-4 md:p-6">
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="font-heading text-xl font-bold text-gold">
              Hardening Check
            </h1>
            <p className="mt-1 text-xs text-muted-foreground">
              User: {user?.full_name || user?.email} ({user?.role}) —{" "}
              <span className="font-mono">{user?.id}</span>
            </p>
          </div>
          <Button
            onClick={runAll}
            disabled={running}
            size="sm"
            variant="outline"
            className="min-h-[40px] border-gold/40 text-gold"
          >
            {running ? (
              <>
                <Loader2 className="mr-1 h-4 w-4 animate-spin" /> Running…
              </>
            ) : (
              <>
                <Play className="mr-1 h-4 w-4" /> Re-run tests
              </>
            )}
          </Button>
        </div>

        {setupError && (
          <div className="flex items-center gap-2 rounded-md border border-alert/40 bg-alert/10 p-3 text-sm text-alert">
            <AlertTriangle className="h-4 w-4" />
            Setup error: {setupError}
          </div>
        )}

        {/* GAP 1: Authorization Tests */}
        <Section title="GAP 1 — Authorization Tests" tag="RUNTIME-REAL">
          <p className="text-xs text-muted-foreground">
            Calls the REAL deployed functions with the logged-in user's real session.
            Expected for sales_closer: 403 on manageTemplateRegistry (role check first);
            404 on saveExternalAccountVerification (assertWorkspaceOwnership fails first —
            sales_closer owns no workspace, so the role check is never reached).
          </p>
          {user?.role !== "admin" && (
            <p className="text-xs text-muted-foreground">
              AuditLog entries are admin-only, so the audit references are hidden for this
              role. The checks still run with your real session and report normally.
            </p>
          )}
          {authResults ? (
            <>
              <ResultRow
                label="manageTemplateRegistry:register"
                tag="RUNTIME-REAL"
                status={authResults.register?.status}
                body={authResults.register?.body}
                audit={findAudit("manageTemplateRegistry", "denied")}
              />
              <ResultRow
                label="manageTemplateRegistry:revoke"
                tag="RUNTIME-REAL"
                status={authResults.revoke?.status}
                body={authResults.revoke?.body}
                audit={findAudit("manageTemplateRegistry", "denied")}
              />
              <ResultRow
                label="saveExternalAccountVerification:oauth"
                tag="RUNTIME-REAL"
                status={authResults.oauth?.status}
                body={authResults.oauth?.body}
                audit={findAudit("saveExternalAccountVerification", "denied")}
              />
              <ResultRow
                label="saveExternalAccountVerification:admin_attestation"
                tag="RUNTIME-REAL"
                status={authResults.attestation?.status}
                body={authResults.attestation?.body}
                audit={findAudit("saveExternalAccountVerification", "denied")}
              />
            </>
          ) : (
            <p className="text-xs text-muted-foreground">Waiting for results…</p>
          )}
        </Section>

        {isSalesCloser && (
          <Section title="GAP 1B — Critical Role Boundaries" tag="RUNTIME-REAL">
            <p className="text-xs text-muted-foreground">
              Calls approval, execution and client-configuration functions with
              non-existent test IDs. Expected: every call is rejected with 403
              before input lookup or any write occurs.
            </p>
            {roleBoundaryResults ? (
              <>
                <ResultRow
                  label="decideApproval"
                  tag="RUNTIME-REAL"
                  status={roleBoundaryResults.decideApproval?.status}
                  body={roleBoundaryResults.decideApproval?.body}
                />
                <ResultRow
                  label="executeTask"
                  tag="RUNTIME-REAL"
                  status={roleBoundaryResults.executeTask?.status}
                  body={roleBoundaryResults.executeTask?.body}
                />
                <ResultRow
                  label="saveClientConfiguration"
                  tag="RUNTIME-REAL"
                  status={roleBoundaryResults.saveClientConfiguration?.status}
                  body={roleBoundaryResults.saveClientConfiguration?.body}
                />
              </>
            ) : (
              <p className="text-xs text-muted-foreground">Waiting for results…</p>
            )}
          </Section>
        )}

        {/* GAP 2: RLS Tests */}
        {isSalesCloser && (
          <Section title="GAP 2 — RLS Tests" tag="RUNTIME-REAL">
            <p className="text-xs text-muted-foreground">
              Uses the logged-in user's frontend SDK session (NOT service role).
              Expected: only own ExternalAccountVerification record visible;
              update/delete of other user's record denied; verifyLaunchGate returns 404.
            </p>
            {rlsResults ? (
              <>
                <ResultRow
                  label="List ExternalAccountVerification (RLS-enforced)"
                  tag="RUNTIME-REAL"
                  status={rlsResults.list?.ok ? 200 : rlsResults.list?.status}
                  body={
                    rlsResults.list?.ok
                      ? {
                          count: rlsResults.list.count,
                          records: rlsResults.list.records,
                          note:
                            rlsResults.list.count === 1
                              ? "PASS — only own record visible"
                              : `CHECK — expected 1 record, got ${rlsResults.list.count}`,
                        }
                      : { error: rlsResults.list?.error }
                  }
                />
                <ResultRow
                  label="Update other user's record"
                  tag="RUNTIME-REAL"
                  status={rlsResults.updateOther?.ok ? 200 : rlsResults.updateOther?.status}
                  body={
                    rlsResults.updateOther?.ok
                      ? { error: "UNEXPECTED — update succeeded!" }
                      : { error: rlsResults.updateOther?.error }
                  }
                />
                <ResultRow
                  label="Delete other user's record"
                  tag="RUNTIME-REAL"
                  status={rlsResults.deleteOther?.ok ? 200 : rlsResults.deleteOther?.status}
                  body={
                    rlsResults.deleteOther?.ok
                      ? { error: "UNEXPECTED — delete succeeded!" }
                      : { error: rlsResults.deleteOther?.error }
                  }
                />
                <ResultRow
                  label="verifyLaunchGate (unowned workspace)"
                  tag="RUNTIME-REAL"
                  status={rlsResults.verifyGate?.status}
                  body={rlsResults.verifyGate?.body}
                />
              </>
            ) : (
              <p className="text-xs text-muted-foreground">Waiting for results…</p>
            )}
          </Section>
        )}

        {/* GAP 3: DNS Mocked Tests */}
        <Section title="GAP 3 — DNS Token Matching" tag="RUNTIME-MOCKED">
          <p className="text-xs text-muted-foreground">
            Tests the shared token generation + matching logic with mocked DNS TXT
            responses (no live DNS lookup). Expected: tokens are random and cannot be
            derived from the workspace or domain; an exact TXT match → "verified";
            a record that only contains the token → "pending".
          </p>
          {dnsResults ? (
            <>
              <ResultRow
                label="Tokens are random (two issues for same bp + domain differ)"
                tag="RUNTIME-MOCKED"
                status={dnsResults.nonDeterministic?.status}
                body={dnsResults.nonDeterministic?.body}
              />
              <ResultRow
                label="Exact token match"
                tag="RUNTIME-MOCKED"
                status={dnsResults.matchingToken?.status}
                body={dnsResults.matchingToken?.body}
              />
              <ResultRow
                label="Record only containing the token (substring) is rejected"
                tag="RUNTIME-MOCKED"
                status={dnsResults.substringRecord?.status}
                body={dnsResults.substringRecord?.body}
              />
            </>
          ) : (
            <p className="text-xs text-muted-foreground">Waiting for results…</p>
          )}
        </Section>

        {/* Test data info */}
        {testData && (
          <div className="rounded-md border border-white/10 bg-black/40 p-3">
            <p className="font-mono text-xs text-muted-foreground">
              Test data: template={testData.test_template_id?.slice(-8)} registry={testData.test_registry_id?.slice(-8)} own={testData.own_record_id?.slice(-8)} other={testData.other_record_id?.slice(-8)} bp={testData.business_profile_id?.slice(-8)}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}