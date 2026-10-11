import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  MODULE_IDS, MODULE_REGISTRY, REQUIRED_CORE_MODULE_IDS, ALWAYS_AVAILABLE_NAV_MODULE_IDS,
  MODULE_DEPENDENCIES, VERTICAL_PACK_IDS,
  DEFAULT_CLIENT_CONFIGURATION, normalizeClientConfiguration,
  validateDependencyGraph, toggleModuleWithDeps,
} from "../src/lib/clientFactory.js";

function backendArray(name) {
  const backend = readFileSync(new URL("../base44/functions/saveClientConfiguration/entry.ts", import.meta.url), "utf8");
  const match = backend.match(new RegExp("const " + name + "(?::[^=]+)? = \\[([\\s\\S]*?)\\];"));
  assert.ok(match, "backend " + name + " must be declared");
  return Array.from(match[1].matchAll(/["']([^"']+)["']/g), (m) => m[1]);
}

test("all required core modules are persisted valid module IDs", () => {
  for (const id of REQUIRED_CORE_MODULE_IDS) {
    assert.ok(MODULE_IDS.includes(id), "Non-persisted core module: " + id);
    assert.ok(MODULE_REGISTRY[id], "Missing registry entry: " + id);
  }
});

test("frontend and backend agree on persistable modules and required core modules", () => {
  assert.deepEqual(new Set(MODULE_IDS), new Set(backendArray("MODULE_IDS")));
  assert.deepEqual(new Set(REQUIRED_CORE_MODULE_IDS), new Set(backendArray("REQUIRED_CORE_MODULE_IDS")));
});

test("fresh and legacy configuration normalization always produces a valid graph", () => {
  const samples = [
    undefined,
    {},
    { enabled_modules: ["pipeline", "trust"] },
    { enabled_modules: [] },
    { enabled_modules: ["executive", "dashboard", "business_twin"] },
    DEFAULT_CLIENT_CONFIGURATION,
    ...VERTICAL_PACK_IDS.map((vertical_pack) => ({ vertical_pack, enabled_modules: [...MODULE_IDS] })),
  ];
  for (const sample of samples) {
    const normalized = normalizeClientConfiguration(sample);
    const result = validateDependencyGraph(normalized.enabled_modules);
    assert.equal(result.valid, true, JSON.stringify({ sample, errors: result.errors }));
    for (const core of REQUIRED_CORE_MODULE_IDS) assert.ok(normalized.enabled_modules.includes(core));
    for (const id of normalized.enabled_modules) assert.ok(MODULE_IDS.includes(id));
  }
});

test("navigation-only core aliases remain accessible without polluting saved module lists", () => {
  for (const id of ALWAYS_AVAILABLE_NAV_MODULE_IDS) {
    assert.ok(MODULE_REGISTRY[id]);
    assert.ok(!MODULE_IDS.includes(id), id + " should not be saved as a separate module");
  }
});

test("mission dependencies and locked core cannot silently be turned off", () => {
  const normalized = normalizeClientConfiguration({ enabled_modules: ["missions"] });
  assert.equal(validateDependencyGraph(normalized.enabled_modules).valid, false, "Dependency validation must reject missing mission dependencies");
  const withDependencies = [...normalized.enabled_modules, ...MODULE_DEPENDENCIES.missions];
  assert.equal(validateDependencyGraph(withDependencies).valid, true);
  for (const core of REQUIRED_CORE_MODULE_IDS) {
    assert.ok(toggleModuleWithDeps(withDependencies, core).includes(core));
  }
});
