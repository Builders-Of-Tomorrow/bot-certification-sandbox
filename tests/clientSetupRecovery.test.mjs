import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  findOwnedClientConfiguration, findCompletedClientFoundation,
  readCompletedClientFoundation, verifyClientFoundation, openCompletedClientFoundation,
} from "../src/lib/clientSetupRecovery.js";

const user = { id: "owner-a", role: "user" };
const configuration = {
  id: "config-a", owner_user_id: user.id, business_name: "Certification Shop",
  business_profile_id: "twin-a", setup_status: "ready_for_review",
};
const profile = {
  id: "twin-a", created_by_id: user.id, business_name: configuration.business_name,
  client_configuration_id: configuration.id,
};
function client({ rows = [configuration], config = configuration, twin = profile, failure } = {}) {
  const calls = [];
  return {
    calls,
    entities: {
      ClientConfiguration: {
        filter: async (query, sort, limit) => {
          calls.push({ query, sort, limit });
          if (failure) throw failure;
          return rows;
        },
        get: async () => config,
      },
      BusinessProfile: { get: async () => twin },
    },
  };
}

test("a new browser session recovers a persisted foundation from independent reads", async () => {
  const sdk = client();
  const result = await findCompletedClientFoundation(sdk, user);
  assert.equal(result.configuration.id, configuration.id);
  assert.equal(result.profile.id, profile.id);
  assert.equal(result.recovered, true);
  assert.equal(sdk.calls[0].query.owner_user_id, user.id);
});
test("completion handoff activates the verified saved Twin instead of the previous workspace", async () => {
  let selected = "old-workspace";
  await openCompletedClientFoundation(client(), user, configuration.id, (id) => { selected = id; });
  assert.equal(selected, profile.id);
});
test("completion handoff preserves selection on foreign, broken, incomplete or unreadable records", async () => {
  for (const sdk of [
    client({ config: { ...configuration, owner_user_id: "other" } }),
    client({ twin: { ...profile, client_configuration_id: "wrong" } }),
    client({ config: { ...configuration, setup_status: "configuring" } }),
    { entities: { ClientConfiguration: { get: async () => { throw new Error("offline"); } } } },
  ]) {
    let activations = 0;
    await assert.rejects(openCompletedClientFoundation(sdk, user, configuration.id, () => { activations++; }));
    assert.equal(activations, 0);
  }
});

test("same-name preflight finds the existing configuration regardless of a new key", async () => {
  const sdk = client();
  const result = await findOwnedClientConfiguration(sdk, user, "  Certification Shop  ");
  assert.equal(result.id, configuration.id);
  assert.deepEqual(sdk.calls[0].query, { owner_user_id: user.id, business_name: "Certification Shop" });
});
test("a distinct business name does not reuse another foundation", async () => {
  const sdk = client({ rows: [] });
  assert.equal(await findOwnedClientConfiguration(sdk, user, "Second Shop"), null);
  assert.equal(sdk.calls[0].query.business_name, "Second Shop");
});
test("an interrupted setup remains available for retry", async () => {
  const draft = { ...configuration, setup_status: "configuring", business_profile_id: "" };
  const sdk = client({ rows: [draft] });
  assert.equal((await findOwnedClientConfiguration(sdk, user, configuration.business_name)).id, draft.id);
  assert.equal(await readCompletedClientFoundation(sdk, user, draft), null);
});
test("a failed existing-record query fails closed", async () => {
  await assert.rejects(findCompletedClientFoundation(client({ failure: new Error("network unavailable") }), user), /network unavailable/);
  await assert.rejects(findOwnedClientConfiguration(client({ failure: new Error("network unavailable") }), user, configuration.business_name), /network unavailable/);
});
test("foreign records and broken links cannot restore setup success", async () => {
  assert.equal(verifyClientFoundation(user, configuration, { ...profile, created_by_id: "owner-b" }), false);
  assert.equal(verifyClientFoundation(user, configuration, { ...profile, client_configuration_id: "config-b" }), false);
  await assert.rejects(readCompletedClientFoundation(client({ twin: { ...profile, created_by_id: "owner-b" } }), user, configuration), /could not be verified/);
  await assert.rejects(findOwnedClientConfiguration(client({ rows: [{ ...configuration, owner_user_id: "owner-b" }] }), user, configuration.business_name), /could not be verified/);
});
test("a completed configuration without a Twin blocks fresh setup", async () => {
  await assert.rejects(readCompletedClientFoundation(client(), user, { ...configuration, business_profile_id: "" }), /could not be verified/);
});

// Exercise the actual component's effects and rendered markup. The harness
// controls identity changes and delayed responses without a hosted connector.
const require = createRequire(import.meta.url);
const ts = require("typescript");
const source = readFileSync("src/components/controlcenter/UpcomingCallsCard.jsx", "utf8");
function calendarHarness(invoke, { simulateCalendarOutsideQuarantine = false } = {}) {
  // Compile an in-memory simulation only for the existing role/race tests.
  // The default exercises the unchanged quarantine source; no file is rewritten.
  assert.match(source, /const CALENDAR_REQUESTS_ENABLED = false;/);
  const harnessSource = simulateCalendarOutsideQuarantine
    ? source.replace("const CALENDAR_REQUESTS_ENABLED = false;", "const CALENDAR_REQUESTS_ENABLED = true;")
    : source;
  const compiled = ts.transpileModule(harnessSource, {
    compilerOptions: { jsx: ts.JsxEmit.React, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText;
  let cursor = 0;
  let auth = {};
  const slots = [];
  let pending = [];
  const hooks = {
    ...React,
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = typeof initial === "function" ? initial() : initial;
      return [slots[index], (value) => { slots[index] = typeof value === "function" ? value(slots[index]) : value; }];
    },
    useEffect(effect, deps) {
      const index = cursor++;
      const previous = slots[index];
      if (!previous || deps.some((value, i) => !Object.is(value, previous.deps[i]))) {
        pending.push(() => {
          previous?.cleanup?.();
          slots[index] = { deps, cleanup: effect() };
        });
      }
    },
  };
  function Card(props) {
    return React.createElement("section", null, props.title,
      props.loading ? "Loading" : props.error || (props.empty ? props.emptyTitle : props.children),
      props.emptyDescription);
  }
  const exports = {};
  vm.runInNewContext(compiled, {
    exports,
    require(name) {
      if (name === "react") return hooks;
      if (name === "@/api/base44Client") return { base44: { functions: { invoke } } };
      if (name === "@/lib/AuthContext") return { useAuth: () => auth };
      if (name === "@/components/bot/DashboardCard") return { default: Card, __esModule: true };
      if (name === "lucide-react") return { PhoneCall: () => null, ArrowRight: () => null, Video: () => null };
      throw new Error("Unexpected import " + name);
    },
  });
  return {
    render(nextAuth) {
      auth = nextAuth;
      cursor = 0;
      return renderToStaticMarkup(exports.default());
    },
    commit() {
      const effects = pending;
      pending = [];
      effects.forEach((effect) => effect());
    },
  };
}
const session = (role, id = "actor-a") => ({
  user: role ? { id, role } : null,
  isAuthenticated: !!role, isLoadingAuth: false, authChecked: true,
});
const tick = () => new Promise((resolve) => setImmediate(resolve));
const event = { id: "private-a", summary: "Private admin meeting", start: "2026-11-01T10:00:00Z", meetLink: "https://meet.example/private", htmlLink: "https://calendar.example/private" };

test("actual calendar quarantine prevents requests and hides private events for every role", async () => {
  let calls = 0;
  const h = calendarHarness(async () => { calls++; return { data: { events: [event] } }; });
  for (const role of ["admin", "user", "sales_closer", "business_owner", null]) {
    h.render(session(role));
    h.commit();
    await tick();
    const html = h.render(session(role));
    assert.match(html, /Calendar paused/);
    assert.doesNotMatch(html, /Private admin meeting|meet.example|calendar.example/);
  }
  assert.equal(calls, 0);
});

// These simulations retain auth and stale-response coverage without changing
// the live sandbox's quarantine or invoking any real services.
test("ordinary users, closers, business owners and anonymous sessions never request the shared calendar", async () => {
  let calls = 0;
  const h = calendarHarness(async () => { calls++; return { data: { events: [event] } }; }, { simulateCalendarOutsideQuarantine: true });
  for (const role of ["user", "sales_closer", "business_owner", null]) {
    h.render(session(role));
    h.commit();
    await tick();
    const html = h.render(session(role));
    assert.doesNotMatch(html, /Private admin meeting|meet.example|calendar.example/);
    assert.match(html, /No calendar connected/);
  }
  assert.equal(calls, 0);
});
test("authentication loading blocks calendar requests even with an old admin identity", async () => {
  let calls = 0;
  const h = calendarHarness(async () => { calls++; return { data: { events: [event] } }; }, { simulateCalendarOutsideQuarantine: true });
  assert.match(h.render({ ...session("admin"), isLoadingAuth: true }), /Loading/);
  h.commit();
  await tick();
  assert.equal(calls, 0);
});
test("switching away from admin hides cached event titles and URLs before effect cleanup", async () => {
  const h = calendarHarness(async () => ({ data: { events: [event] } }), { simulateCalendarOutsideQuarantine: true });
  h.render(session("admin"));
  h.commit();
  await tick();
  assert.match(h.render(session("admin")), /Private admin meeting/);
  assert.doesNotMatch(h.render(session("user", "client-b")), /Private admin meeting|meet.example|calendar.example/);
  h.commit();
  assert.doesNotMatch(h.render(session("admin", "admin-b")), /Private admin meeting|meet.example|calendar.example/);
});
test("a late admin response cannot populate a non-admin calendar card", async () => {
  let resolve;
  const h = calendarHarness(() => new Promise((done) => { resolve = done; }), { simulateCalendarOutsideQuarantine: true });
  h.render(session("admin"));
  h.commit();
  h.render(session("user", "client-b"));
  h.commit();
  resolve({ data: { events: [event] } });
  await tick();
  assert.doesNotMatch(h.render(session("user", "client-b")), /Private admin meeting|meet.example|calendar.example/);
});

const factory = await import("../src/lib/clientFactory.js");
const wizardSource = readFileSync("src/components/factory/ClientSetupWizard.jsx", "utf8");
const wizardCode = ts.transpileModule(wizardSource, {
  compilerOptions: { jsx: ts.JsxEmit.React, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
}).outputText;
function wizardHarness(sdk, storage = { local: new Map(), session: new Map() }) {
  const slots = [];
  let cursor = 0;
  let pending = [];
  const hooks = {
    ...React,
    useState(initial) {
      const i = cursor++;
      if (!(i in slots)) slots[i] = typeof initial === "function" ? initial() : initial;
      return [slots[i], (value) => { slots[i] = typeof value === "function" ? value(slots[i]) : value; }];
    },
    useRef(initial) {
      const i = cursor++;
      if (!(i in slots)) slots[i] = { current: initial };
      return slots[i];
    },
    useMemo(fn) { cursor++; return fn(); },
    useEffect(fn, deps) {
      const i = cursor++;
      const previous = slots[i];
      if (!previous || deps.some((value, j) => !Object.is(value, previous.deps[j]))) {
        pending.push(() => { previous?.cleanup?.(); slots[i] = { deps, cleanup: fn() }; });
      }
    },
  };
  const cache = (values) => ({
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  });
  const exports = {};
  const Stub = () => null;
  vm.runInNewContext(wizardCode, {
    exports,
    localStorage: cache(storage.local), sessionStorage: cache(storage.session),
    crypto: { randomUUID: () => "new-browser-key" },
    require(name) {
      if (name === "react") return hooks;
      if (name === "@/api/base44Client") return { base44: sdk };
      if (name === "@/lib/clientSetupRecovery") return {
        findOwnedClientConfiguration, findCompletedClientFoundation,
        readCompletedClientFoundation, verifyClientFoundation, openCompletedClientFoundation,
      };
      if (name === "@/lib/clientFactory") return factory;
      if (name === "@tanstack/react-query") return { useQueryClient: () => ({ invalidateQueries() {} }) };
      if (name.endsWith("/button")) return { Button: Stub };
      if (name.endsWith("/input")) return { Input: Stub };
      if (name.endsWith("/textarea")) return { Textarea: Stub };
      if (name.endsWith("/dialog")) return { Dialog: Stub, DialogContent: Stub, DialogHeader: Stub, DialogTitle: Stub, DialogDescription: Stub };
      if (name === "lucide-react") return { Check: Stub, ChevronLeft: Stub, ChevronRight: Stub, Loader2: Stub, Lock: Stub };
      throw new Error("Unexpected import " + name);
    },
  });
  let tree;
  const visit = (node, predicate) => {
    if (!node || typeof node !== "object") return null;
    if (Array.isArray(node)) {
      for (const item of node) { const found = visit(item, predicate); if (found) return found; }
      return null;
    }
    if (predicate(node)) return node;
    return visit(node.props?.children, predicate);
  };
  const text = (node) => typeof node === "string" ? node : Array.isArray(node) ? node.map(text).join("") : node?.props ? text(node.props.children) : "";
  return {
    storage,
    render() { cursor = 0; tree = exports.default({}); return tree; },
    commit() { const effects = pending; pending = []; effects.forEach((fn) => fn()); },
    text() { return text(tree); },
    async click(label) {
      const element = visit(tree, (node) => !!node.props?.onClick && text(node) === label);
      assert.ok(element, "Missing control: " + label);
      await element.props.onClick();
      this.render(); this.commit();
    },
    change(placeholder, value) {
      const element = visit(tree, (node) => node.props?.placeholder === placeholder);
      assert.ok(element, "Missing field: " + placeholder);
      element.props.onChange({ target: { value } });
      this.render(); this.commit();
    },
    choose(label) {
      const element = visit(tree, (node) => node.props?.title === label && !!node.props?.onClick);
      assert.ok(element, "Missing choice: " + label);
      element.props.onClick();
      this.render(); this.commit();
    },
  };
}
function wizardSdk() {
  let writes = 0;
  const sdk = client();
  sdk.auth = { me: async () => user };
  sdk.functions = { invoke: async () => { writes++; throw new Error("Unexpected setup write"); } };
  sdk.getWrites = () => writes;
  return sdk;
}
test("the actual wizard reuses a same-name foundation after starting with a fresh key", async () => {
  const sdk = wizardSdk();
  const h = wizardHarness(sdk);
  h.render(); h.commit(); await tick(); h.render(); h.commit();
  assert.match(h.text(), /Your business is already set up/);
  await h.click("Set up another business");
  assert.equal(h.storage.local.get("bot_wizard_idemkey:" + user.id), "new-browser-key");
  h.change("Business name", configuration.business_name);
  await h.click("Next");
  h.choose("Quoting or follow-up");
  await h.click("Next");
  h.choose("Improve follow-up");
  await h.click("Next");
  await h.click("Next");
  await h.click("Next");
  await h.click("Next");
  await h.click("Create Client Foundation");
  assert.match(h.text(), /Your business is already set up/);
  assert.match(h.text(), /config-a/);
  assert.equal(sdk.getWrites(), 0);
});
test("an explicit blank new-business draft survives a reload without recovering the old business", async () => {
  const sdk = wizardSdk();
  const first = wizardHarness(sdk);
  first.render(); first.commit(); await tick(); first.render(); first.commit();
  await first.click("Set up another business");
  const reload = wizardHarness(sdk, first.storage);
  reload.render(); reload.commit(); await tick(); reload.render(); reload.commit();
  assert.match(reload.text(), /Client setup/);
  assert.doesNotMatch(reload.text(), /Your business is already set up/);
  assert.equal(sdk.getWrites(), 0);
});
test("the actual wizard recovers a saved configuration after its response is lost and the page reloads", async () => {
  let savedConfig = null;
  let savedProfile = null;
  let configCreates = 0;
  let profileCreates = 0;
  let discardFirstSave = true;
  let invocationCount = 0;
  const clone = (value) => value ? structuredClone(value) : null;
  const sdk = {
    auth: { me: async () => user },
    entities: {
      ClientConfiguration: {
        filter: async (query) => {
          if (!savedConfig) return [];
          const matches = Object.entries(query).every(([key, value]) =>
            value && typeof value === "object" && "$in" in value
              ? value.$in.includes(savedConfig[key])
              : savedConfig[key] === value
          );
          return matches ? [clone(savedConfig)] : [];
        },
        get: async (id) => {
          if (!savedConfig || savedConfig.id !== id) throw Object.assign(new Error("not found"), { status: 404 });
          return clone(savedConfig);
        },
      },
      BusinessProfile: {
        get: async (id) => {
          if (!savedProfile || savedProfile.id !== id) throw Object.assign(new Error("not found"), { status: 404 });
          return clone(savedProfile);
        },
      },
    },
    functions: {
      invoke: async (name, body) => {
        invocationCount++;
        if (name === "saveClientConfiguration") {
          if (!savedConfig) {
            configCreates++;
            savedConfig = { ...structuredClone(body), id: "lost-response-config", owner_user_id: user.id, wizard_idempotency_key: body.idempotency_key };
          } else {
            assert.equal(body.configuration_id, savedConfig.id);
            Object.assign(savedConfig, structuredClone(body));
          }
          if (discardFirstSave) {
            discardFirstSave = false;
            throw new Error("Simulated configuration response loss");
          }
          return { data: { ok: true, configuration: clone(savedConfig) } };
        }
        if (name === "setupBusinessTwin") {
          assert.equal(body.client_configuration_id, savedConfig.id);
          if (!savedProfile) {
            profileCreates++;
            savedProfile = { id: "recovered-twin", created_by_id: user.id, business_name: body.business_name, client_configuration_id: savedConfig.id };
          }
          savedConfig.business_profile_id = savedProfile.id;
          return { data: { ok: true, profile: clone(savedProfile) } };
        }
        if (name === "opportunityEngine") return { data: { ok: true, created: 0 } };
        throw new Error("Unexpected function " + name);
      },
    },
  };
  const first = wizardHarness(sdk);
  first.render(); first.commit(); await tick(); first.render(); first.commit();
  first.change("Business name", "Lost Response Shop");
  await first.click("Next");
  first.choose("Repetitive admin"); await first.click("Next");
  first.choose("Save owner time"); await first.click("Next");
  await first.click("Next"); await first.click("Next"); await first.click("Next");
  await first.click("Create Client Foundation");
  assert.match(first.text(), /Simulated configuration response loss/);
  assert.equal(configCreates, 1);
  assert.equal(profileCreates, 0);
  assert.equal(first.storage.local.has("bot_wizard_config_id:" + user.id), false);
  const retryKey = first.storage.local.get("bot_wizard_idemkey:" + user.id);

  const reload = wizardHarness(sdk, first.storage);
  reload.render(); reload.commit(); await tick(); reload.render(); reload.commit();
  assert.equal(JSON.parse(reload.storage.local.get("bot_wizard_draft:" + user.id)).step, 6);
  assert.match(reload.text(), /Review.*Lost Response Shop.*Create Client Foundation/);
  assert.equal(reload.storage.local.get("bot_wizard_idemkey:" + user.id), retryKey);
  await reload.click("Create Client Foundation");
  assert.match(reload.text(), /Client foundation created/);
  assert.match(reload.text(), /lost-response-config/);
  assert.match(reload.text(), /recovered-twin/);
  assert.equal(configCreates, 1);
  assert.equal(profileCreates, 1);
  assert.equal(savedConfig.setup_status, "ready_for_review");
  assert.equal(verifyClientFoundation(user, savedConfig, savedProfile), true);

  const writesBefore = invocationCount;
  const completedReload = wizardHarness(sdk, reload.storage);
  completedReload.render(); completedReload.commit(); await tick(); completedReload.render(); completedReload.commit();
  assert.match(completedReload.text(), /Your business is already set up/);
  assert.equal(invocationCount, writesBefore);
});

test("the actual wizard blocks all creation controls when saved setup cannot be read", async () => {
  const sdk = wizardSdk();
  sdk.entities.ClientConfiguration.filter = async () => { throw new Error("saved setup unavailable"); };
  const h = wizardHarness(sdk);
  h.render(); h.commit(); await tick(); h.render(); h.commit();
  assert.match(h.text(), /Retry setup check/);
  assert.doesNotMatch(h.text(), /Create Client Foundation/);
  assert.equal(sdk.getWrites(), 0);
});
