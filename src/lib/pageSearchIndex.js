import { MODULE_REGISTRY } from "@/lib/clientFactory";
import { isSalesCloser } from "@/lib/roles";
import {
  Settings as SettingsIcon, Plug, ShieldAlert, Rocket, Users,
  BriefcaseBusiness, Globe, LayoutDashboard,
} from "lucide-react";

// Plain-language descriptions + search aliases for each module route.
const MODULE_META = {
  executive: { title: "Dashboard — Control Center", description: "Command deck — missions, opportunities, and pipeline at a glance.", aliases: ["dashboard", "control center", "home", "command", "overview", "system health"] },
  dashboard: { title: "Metrics Dashboard", description: "Operational metrics and gauges.", aliases: ["metrics", "gauges", "operational metrics"] },
  business_twin: { description: "Your business profile and market memory.", aliases: ["business twin", "business profile", "twin", "market memory", "profile", "business memory", "business goals", "goals"] },
  pipeline: { description: "Customers and sales pipeline.", aliases: ["customers", "pipeline", "leads", "clients", "sales pipeline"] },
  money_desk: { description: "Money desk — invoices, expenses, and taxes.", aliases: ["money", "money desk", "finance", "invoices", "expenses", "taxes", "revenue"] },
  opportunity_radar: { description: "Opportunity radar — growth ideas ranked by impact.", aliases: ["opportunities", "radar", "ideas", "growth", "opportunity"] },
  missions: { description: "Missions — planned campaigns and executions.", aliases: ["missions", "projects", "campaigns", "executions"] },
  tasks: { description: "Tasks and to-dos.", aliases: ["tasks", "to-do", "todo", "checklist"] },
  trust: { title: "Automations — AI Manager", description: "Automations, trust, and autonomy permissions.", aliases: ["automations", "trust", "autonomy", "permissions", "automation", "ai manager", "manager"] },
  proof: { title: "Proof Ledger", description: "Proof ledger of outcomes and results.", aliases: ["proof", "results", "outcomes", "ledger", "proof ledger"] },
  weekly_report: { description: "Weekly executive report.", aliases: ["reports", "weekly report", "analytics", "executive report", "report"] },
  approvals: { description: "Approvals queue and decisions.", aliases: ["approvals", "review", "queue", "decisions"] },
};

const ADMIN_USER = ["admin", "user"];
const ALL_ROLES = ["admin", "user", "sales_closer"];

// Navigable application pages that live outside MODULE_REGISTRY. Every route
// here is a real, existing route from src/App.jsx — none are invented.
const EXTRA_PAGES = [
  { title: "Settings", route: "/settings", icon: SettingsIcon, description: "Workspace config, integrations, account, and sign out.", aliases: ["settings", "logout", "sign out", "signout", "sign-out", "account", "preferences"], roles: ADMIN_USER },
  { title: "Connect AI Assistant", route: "/connect", icon: Plug, description: "Connect Gmail, Calendar, Google Sheets, and AI assistants.", aliases: ["connect", "integrations", "gmail", "calendar", "google", "sheets", "ai assistant", "connections"], roles: ADMIN_USER },
  { title: "Action Center", route: "/safety", icon: ShieldAlert, description: "Approvals, recovery, audit history, and rollbacks.", aliases: ["action center", "safety", "safety center", "approvals", "recovery", "audit", "rollback", "alerts"], roles: ADMIN_USER },
  { title: "Client Launch", route: "/client-launch", icon: Rocket, description: "Track client launches from sale to live.", aliases: ["client launch", "launch", "deployments"], roles: ADMIN_USER },
  { title: "Employees", route: "/employees", icon: Users, description: "Manage team members and invitations.", aliases: ["employees", "team", "staff", "people", "users", "invitations"], roles: ["admin"] },
  { title: "Website Requests", route: "/website-requests", icon: Globe, description: "Review inbound website quote requests.", aliases: ["website requests", "quote requests", "intake", "web requests"], roles: ADMIN_USER },
  { title: "Client Setup", route: "/setup", icon: LayoutDashboard, description: "Set up a new client business and modules.", aliases: ["setup", "wizard", "new client", "client setup", "onboarding wizard"], roles: ADMIN_USER },
  { title: "Sales V2", route: "/sales-v2", icon: BriefcaseBusiness, description: "Sales closer workspace and pipeline.", aliases: ["sales", "sales v2", "closer", "sales pipeline"], roles: ALL_ROLES },
];

// Nav aliases that open the same page as another module; listing them would
// show the same destination twice in search (proof_ledger → Proof page,
// ai_manager → Trust page). Their names are searchable via the aliases above.
const ALIAS_MODULE_IDS = new Set(["proof_ledger", "ai_manager"]);

function buildIndex() {
  const fromRegistry = Object.values(MODULE_REGISTRY).filter((m) => !ALIAS_MODULE_IDS.has(m.id)).map((m) => {
    const meta = MODULE_META[m.id] || {};
    return {
      title: meta.title || m.label,
      route: m.route,
      icon: m.icon,
      description: meta.description || "",
      aliases: meta.aliases || [],
      // Registry routes are admin/owner surfaces; Sales Closers are confined
      // to /sales-v2 by the router and never reach these.
      roles: ADMIN_USER,
    };
  });
  return [...fromRegistry, ...EXTRA_PAGES];
}

const ALL_PAGES = buildIndex();

// Permission filter: only pages the signed-in user is authorized to access.
// Enforced again at the destination by the router / ProtectedRoute / RLS.
export function getSearchablePages(user) {
  if (isSalesCloser(user)) {
    return ALL_PAGES.filter((p) => p.roles.includes("sales_closer"));
  }
  return ALL_PAGES.filter((p) => p.roles.includes("admin") || p.roles.includes("user"));
}

// Lower score = better match. Title exact/startsWith beats alias beats description.
function score(page, q) {
  const title = page.title.toLowerCase();
  let s = 0;
  if (title === q) s -= 100;
  else if (title.startsWith(q)) s -= 60;
  else if (title.includes(q)) s -= 40;
  if (page.aliases.some((a) => { a = a.toLowerCase(); return a === q || a.startsWith(q) || a.includes(q); })) s -= 30;
  if (page.description.toLowerCase().includes(q)) s -= 10;
  return s;
}

export function searchPages(user, query) {
  const pages = getSearchablePages(user);
  const q = query.trim().toLowerCase();
  if (!q) {
    // Empty input: show authorized shortcuts, Control Center first.
    return [...pages].sort((a, b) => (a.route === "/" ? -1 : b.route === "/" ? 1 : 0));
  }
  return pages
    .filter((p) =>
      p.title.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q) ||
      p.aliases.some((a) => a.toLowerCase().includes(q))
    )
    .sort((a, b) => score(a, q) - score(b, q));
}