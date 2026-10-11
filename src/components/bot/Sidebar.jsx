import React from "react";
import { NavLink } from "react-router-dom";
import { ShieldAlert, Sparkles, Plug, Rocket, Settings as SettingsIcon, BriefcaseBusiness, Users } from "lucide-react";
import {
  MODULE_REGISTRY,
  REQUIRED_CORE_MODULE_IDS,
  ALWAYS_AVAILABLE_NAV_MODULE_IDS,
} from "@/lib/clientFactory";
import { useClient } from "@/lib/ClientContext";
import { useAuth } from "@/lib/AuthContext";
import { isAdmin } from "@/lib/roles";
import { cn } from "@/lib/utils";

// Cleaner executive navigation order. Primary = the main executive nav;
// secondary = supporting modules kept reachable but out of the primary list.
const PRIMARY_NAV = [
  "executive",
  "missions",
  "opportunity_radar",
  "approvals",
  "proof_ledger",
  "business_twin",
  "trust",
  "ai_manager",
];
const SECONDARY_NAV = ["dashboard", "pipeline", "money_desk", "tasks", "weekly_report"];

export default function Sidebar() {
  const { enabledModules } = useClient();
  const { user } = useAuth();
  const enabled = new Set(enabledModules);

  const primary = PRIMARY_NAV.filter(
    (id) => REQUIRED_CORE_MODULE_IDS.includes(id) || ALWAYS_AVAILABLE_NAV_MODULE_IDS.includes(id) || enabled.has(id)
  ).map((id) => MODULE_REGISTRY[id]);
  const secondary = SECONDARY_NAV.filter((id) => enabled.has(id)).map(
    (id) => MODULE_REGISTRY[id]
  );

  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-sidebar lg:flex">
      <div className="flex items-center gap-2.5 px-4 py-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bot-gradient-gold text-black">
          <Sparkles className="h-4 w-4" />
        </div>
        <div className="leading-tight">
          <p className="font-display text-sm font-semibold tracking-tight">BOT</p>
          <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Control Center</p>
        </div>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto bot-scrollbar px-2 py-2">
        {primary.map(({ id, label, route, icon: Icon }) => (
          <NavItem key={id} to={route} label={label} Icon={Icon} end={route === "/"} />
        ))}
        <NavItem to="/sales-v2" label="Sales V2" Icon={BriefcaseBusiness} />
        {secondary.length > 0 && (
          <>
            <p className="px-2 pt-3 pb-1 text-[10px] uppercase tracking-wider text-muted-foreground">More</p>
            {secondary.map(({ id, label, route, icon: Icon }) => (
              <NavItem key={id} to={route} label={label} Icon={Icon} />
            ))}
          </>
        )}
      </nav>
      <div className="border-t border-border px-2 py-2">
        <NavItem to="/client-launch" label="Client Launch" Icon={Rocket} />
        {isAdmin(user) && <NavItem to="/employees" label="Employees" Icon={Users} />}
        <NavItem to="/settings" label="Settings" Icon={SettingsIcon} />
        <NavItem to="/connect" label="Connect AI Assistant" Icon={Plug} />
        <NavItem to="/safety" label="Action Center" Icon={ShieldAlert} />
        <div className="flex gap-2 px-2 pt-2 text-[11px] text-muted-foreground">
          <NavLink to="/about" className="hover:text-gold">About</NavLink>
          <span aria-hidden="true">·</span>
          <NavLink to="/contact" className="hover:text-gold">Contact</NavLink>
        </div>
        <p className="px-2 pt-2 text-[10px] leading-relaxed text-muted-foreground">
          BOT earns the right to act. Observe → Prove → Recommend → Execute → Measure.
        </p>
      </div>
    </aside>
  );
}

function NavItem({ to, label, Icon, end }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors",
          isActive ? "bg-gold/10 text-gold" : "text-muted-foreground hover:bg-white/5 hover:text-foreground"
        )
      }
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span className="truncate">{label}</span>
    </NavLink>
  );
}