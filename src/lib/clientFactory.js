import {
  LayoutDashboard, Gauge, Brain, Users, WalletCards, Radar, Rocket,
  ListTodo, ShieldCheck, ScrollText, FileText, CheckCircle2,
} from "lucide-react";

export const CLIENT_FACTORY_VERSION = "1.1";

export const VERTICAL_PACK_IDS = [
  "bot_internal_sales",
  "general",
  "contractor",
  "automotive",
  "landscaping",
  "local_retail",
];

export const MODULE_IDS = [
  "executive",
  "business_twin",
  "opportunity_radar",
  "missions",
  "pipeline",
  "trust",
  "proof",
  "weekly_report",
  "dashboard",
  "money_desk",
  "tasks",
  "approvals",
];

// Always-on core modules — never removable from a configuration.
export const REQUIRED_CORE_MODULE_IDS = ["executive", "dashboard", "business_twin"];

// Navigation-only aliases for the existing Proof and Trust pages. These are
// always reachable but are not separate persisted client modules.
export const ALWAYS_AVAILABLE_NAV_MODULE_IDS = ["proof_ledger", "ai_manager"];

// BOT's permanent safety layer. These surfaces stay reachable through the
// Safety Center regardless of enabled_modules — disabling them only means
// "no new operations," never "erase access to existing obligations/history."
export const SAFETY_MODULE_IDS = ["approvals", "proof"];

// Authoritative dependency map: parent -> required dependencies.
// Selecting a parent auto-enables and locks its dependencies; the user cannot
// silently deselect a locked dependency. Mirrored server-side in
// base44/functions/saveClientConfiguration/entry.ts — keep in sync.
export const MODULE_DEPENDENCIES = {
  missions: ["approvals", "trust", "proof"],
};

// Single authoritative module registry: id -> { label, route, icon, core }.
// Sidebar, MobileTabBar and the wizard all read from here.
export const MODULE_REGISTRY = {
  executive:         { id: "executive", label: "Control Center", route: "/", icon: LayoutDashboard, core: true },
  dashboard:         { id: "dashboard", label: "Dashboard", route: "/dashboard", icon: Gauge, core: true },
  business_twin:     { id: "business_twin", label: "Business Twin", route: "/business-twin", icon: Brain, core: true },
  pipeline:          { id: "pipeline", label: "Customers", route: "/pipeline", icon: Users },
  money_desk:        { id: "money_desk", label: "Money Desk", route: "/money", icon: WalletCards },
  opportunity_radar: { id: "opportunity_radar", label: "Opportunities", route: "/opportunities", icon: Radar },
  missions:          { id: "missions", label: "Missions", route: "/missions", icon: Rocket },
  tasks:             { id: "tasks", label: "Tasks", route: "/tasks", icon: ListTodo },
  trust:             { id: "trust", label: "Automations", route: "/trust", icon: ShieldCheck },
  proof:             { id: "proof", label: "Proof", route: "/proof", icon: ScrollText },
  weekly_report:     { id: "weekly_report", label: "Reports", route: "/report", icon: FileText },
  approvals:         { id: "approvals", label: "Approvals", route: "/approvals", icon: CheckCircle2 },
  proof_ledger:      { id: "proof_ledger", label: "Proof Ledger", route: "/proof-ledger", icon: ScrollText },
  ai_manager:        { id: "ai_manager", label: "AI Manager", route: "/ai-manager", icon: ShieldCheck },
};

export const DEFAULT_CLIENT_CONFIGURATION = Object.freeze({
  vertical_pack: "general",
  primary_bottleneck: "",
  primary_goal: "",
  website_required: false,
  enabled_modules: [...MODULE_IDS],
  brand_name: "",
  brand_logo_url: "",
  brand_primary_color: "",
  brand_secondary_color: "",
  brand_accent_color: "",
  brand_voice: "",
  setup_status: "draft",
  onboarding_step: 1,
  launch_status: "not_started",
  configuration_version: CLIENT_FACTORY_VERSION,
  created_from_template: true,
});

// Modules locked because an enabled parent requires them.
export function lockedByDependencies(enabledModules) {
  const enabled = new Set(enabledModules);
  const locked = new Set();
  for (const [parent, deps] of Object.entries(MODULE_DEPENDENCIES)) {
    if (!enabled.has(parent)) continue;
    for (const dep of deps) if (enabled.has(dep)) locked.add(dep);
  }
  return locked;
}

// Parent modules that currently require depId to stay enabled.
export function requiredBy(depId, enabledModules) {
  const enabled = new Set(enabledModules);
  const parents = [];
  for (const [parent, deps] of Object.entries(MODULE_DEPENDENCIES)) {
    if (enabled.has(parent) && deps.includes(depId)) parents.push(parent);
  }
  return parents;
}

// Compute the full transitive closure of dependencies for the enabled
// modules. Uses a bounded fixpoint iteration: the result Set grows
// monotonically and can never exceed |MODULE_IDS|, so a cycle in the
// dependency map terminates safely instead of looping forever.
export function resolveTransitive(enabledModules) {
  const result = new Set(enabledModules);
  let changed = true;
  let iterations = 0;
  const maxIterations = MODULE_IDS.length + 1;
  while (changed) {
    if (iterations++ > maxIterations) throw new Error("Dependency cycle detected in module graph.");
    changed = false;
    for (const id of [...result]) {
      for (const dep of MODULE_DEPENDENCIES[id] || []) {
        if (!result.has(dep)) { result.add(dep); changed = true; }
      }
    }
  }
  return [...result];
}

// Toggle a module honoring dependencies. Returns the new enabled_modules,
// or null if the toggle is blocked (a dependency a parent requires) so the
// UI can offer the keep-vs-disable-parent choice.
export function toggleModuleWithDeps(currentEnabled, moduleId) {
  const enabled = new Set(currentEnabled);
  if (REQUIRED_CORE_MODULE_IDS.includes(moduleId)) return [...enabled];
  if (enabled.has(moduleId)) {
    const parents = requiredBy(moduleId, [...enabled]);
    if (parents.length) return null;
    enabled.delete(moduleId);
    return [...enabled];
  }
  enabled.add(moduleId);
  return resolveTransitive([...enabled]);
}

// Disable a parent and free any dependency no other enabled module requires.
export function disableParentAndFreeDeps(currentEnabled, parentId) {
  const enabled = new Set(currentEnabled);
  enabled.delete(parentId);
  for (const dep of MODULE_DEPENDENCIES[parentId] || []) {
    const stillRequired = Object.entries(MODULE_DEPENDENCIES).some(
      ([p, ds]) => p !== parentId && enabled.has(p) && ds.includes(dep)
    );
    if (!stillRequired && !REQUIRED_CORE_MODULE_IDS.includes(dep)) enabled.delete(dep);
  }
  return [...enabled];
}

// Validate a dependency graph. Used client-side and mirrored server-side.
export function validateDependencyGraph(enabledModules) {
  const errors = [];
  const enabled = new Set(enabledModules);
  for (const core of REQUIRED_CORE_MODULE_IDS) {
    if (!enabled.has(core)) errors.push(`Core module "${core}" must be enabled.`);
  }
  for (const [parent, deps] of Object.entries(MODULE_DEPENDENCIES)) {
    if (enabled.has(parent)) {
      for (const dep of deps) {
        if (!enabled.has(dep)) errors.push(`Module "${parent}" requires "${dep}".`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

export function normalizeClientConfiguration(input = {}) {
  const verticalPack = VERTICAL_PACK_IDS.includes(input.vertical_pack)
    ? input.vertical_pack
    : DEFAULT_CLIENT_CONFIGURATION.vertical_pack;

  const requestedModules = Array.isArray(input.enabled_modules)
    ? input.enabled_modules.filter((id) => MODULE_IDS.includes(id))
    : [...DEFAULT_CLIENT_CONFIGURATION.enabled_modules];

  // Always include core, dedupe, and order by the canonical MODULE_IDS.
  const requestedSet = new Set(requestedModules);
  for (const core of REQUIRED_CORE_MODULE_IDS) requestedSet.add(core);
  const enabled_modules = MODULE_IDS.filter((id) => requestedSet.has(id));

  return {
    ...DEFAULT_CLIENT_CONFIGURATION,
    ...input,
    vertical_pack: verticalPack,
    enabled_modules,
    website_required: input.website_required === true,
    onboarding_step: Number.isFinite(Number(input.onboarding_step))
      ? Math.max(1, Number(input.onboarding_step))
      : 1,
    configuration_version: String(input.configuration_version || CLIENT_FACTORY_VERSION),
    created_from_template: input.created_from_template !== false,
  };
}