import React, { useState, useRef, useLayoutEffect } from "react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
import { ShieldAlert, Plug, Settings as SettingsIcon, MoreHorizontal } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { MODULE_REGISTRY, REQUIRED_CORE_MODULE_IDS, ALWAYS_AVAILABLE_NAV_MODULE_IDS } from "@/lib/clientFactory";
import { useClient, useTabMemory, tabForPath } from "@/lib/ClientContext";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import ResponsiveHeaderPanel from "@/components/bot/ResponsiveHeaderPanel";

// Mobile priority for the bottom bar — most-used executive destinations first.
const MOBILE_PRIORITY = [
  "missions",
  "opportunity_radar",
  "approvals",
  "proof_ledger",
  "business_twin",
  "trust",
  "ai_manager",
];

// Maximum visible tabs (including the More tab) so the bar stays touch-friendly.
// Arrangement: [Control Center, top 3 enabled optional, More].

function TabLink({ to, end, icon: Icon, label, activeColor = "text-gold", animate, id, rememberedRoute, clearTabRoute }) {
  const navigate = useNavigate();
  const location = useLocation();
  // "Active" = the tab that owns the current route (so a lead sheet, which
  // belongs to the Customers tab, resets to the Customers root when tapped).
  const ownsCurrent = tabForPath(location.pathname) === id;
  const target = rememberedRoute?.(id, to) || to;

  const handleClick = (e) => {
    // Let modifier-clicks (open in new tab, etc.) use the default link.
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (ownsCurrent) {
      // Tapping the tab that owns the current route resets it to its root.
      clearTabRoute?.(id);
      navigate(to);
    } else {
      // Resume the tab's remembered route, or its root on first visit.
      navigate(target);
    }
  };

  return (
    <NavLink
      to={to}
      end={end}
      aria-label={label}
      onClick={handleClick}
      className={({ isActive }) =>
        cn(
          "relative flex min-h-[44px] min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 py-1.5 text-[10px] font-medium transition-colors",
          isActive ? activeColor : "text-muted-foreground"
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span
              layoutId={animate ? "mobile-tab-indicator" : undefined}
              className="absolute top-0 left-1/2 h-[2px] w-7 -translate-x-1/2 rounded-full bg-current"
              transition={animate ? { type: "spring", stiffness: 380, damping: 30 } : { duration: 0 }}
            />
          )}
          <Icon className="h-5 w-5 select-none" aria-hidden="true" />
          <span className="bot-tabbar-label max-w-full select-none truncate leading-none">{label}</span>
        </>
      )}
    </NavLink>
  );
}

// "More" tab — opens a bottom sheet listing the remaining destinations.
function MoreTab({ entries, animate }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  // Highlight More when the current route belongs to any hidden destination.
  const ownsCurrent = entries.some((e) => tabForPath(location.pathname) === e.id);

  const go = (route) => {
    setOpen(false);
    navigate(route);
  };

  return (
    <>
      <ResponsiveHeaderPanel open={open} onOpenChange={setOpen} title="More destinations" trigger={(
      <button
        type="button"
        aria-label="More destinations"
        className={cn(
          "relative flex min-h-[44px] min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 py-1.5 text-[10px] font-medium transition-colors",
          ownsCurrent ? "text-gold" : "text-muted-foreground"
        )}
      >
        {ownsCurrent && (
          <motion.span
            layoutId={animate ? "mobile-tab-indicator" : undefined}
            className="absolute top-0 left-1/2 h-[2px] w-7 -translate-x-1/2 rounded-full bg-current"
            transition={animate ? { type: "spring", stiffness: 380, damping: 30 } : { duration: 0 }}
          />
        )}
        <MoreHorizontal className="h-5 w-5 select-none" aria-hidden="true" />
        <span className="bot-tabbar-label max-w-full select-none truncate leading-none">More</span>
      </button>
      )}>
            <ul>
              {entries.map(({ id, label, route, icon: Icon }) => (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => go(route)}
                    className="flex min-h-[48px] w-full items-center gap-3 rounded-md px-3 py-3 text-left text-sm transition-colors hover:bg-white/5"
                  >
                    <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere] font-medium">{label}</span>
                  </button>
                </li>
              ))}
            </ul>
      </ResponsiveHeaderPanel>
    </>
  );
}

export default function MobileTabBar() {
  const { enabledModules } = useClient();
  const { rememberedRoute, clearTabRoute } = useTabMemory() || {};
  const enabled = new Set(enabledModules);
  const isMobile = useIsMobile();
  const reduce = useReducedMotion();
  const animate = isMobile && !reduce;

  const core = [MODULE_REGISTRY["executive"]];
  const optional = MOBILE_PRIORITY.filter((id) => REQUIRED_CORE_MODULE_IDS.includes(id) || ALWAYS_AVAILABLE_NAV_MODULE_IDS.includes(id) || enabled.has(id)).map((id) => MODULE_REGISTRY[id]);

  // Reserve slots for Control Center and More. The remaining 3 slots hold the
  // top enabled optional destinations (4 visible tabs + More).
  // Keep the requested five destinations stable; module settings and backend
  // permissions are unchanged. Other enabled destinations remain under More.
  const visibleOptional = ["missions", "opportunity_radar", "approvals"].map((id) => MODULE_REGISTRY[id]);
  const hiddenOptional = optional.filter(({ id }) => !visibleOptional.some((tab) => tab.id === id));

  const settingsTab = { id: "settings", label: "Settings", route: "/settings", icon: SettingsIcon };

  // Everything that doesn't fit in the visible slots lives behind More.
  // Settings, Connect and Action Center are always reachable here.
  const moreEntries = [
    ...hiddenOptional.map(({ id, label, route, icon }) => ({ id, label, route, icon })),
    settingsTab,
    { id: "connect", label: "Connect", route: "/connect", icon: Plug },
    { id: "safety", label: "Action Center", route: "/safety", icon: ShieldAlert },
  ];

  const tabs = [...core, ...visibleOptional];
  const navRef = useRef(null);

  useLayoutEffect(() => {
    const measure = () => {
      const node = navRef.current;
      if (!node) return;
      const inset = parseFloat(getComputedStyle(node).paddingBottom) || 0;
      document.documentElement.style.setProperty("--bot-nav-measured-height", Math.max(0, node.getBoundingClientRect().height - inset) + "px");
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(navRef.current);
    return () => { observer.disconnect(); document.documentElement.style.removeProperty("--bot-nav-measured-height"); };
  }, []);

  return (
    <nav
      ref={navRef}
      aria-label="Primary"
      className="bot-tabbar select-none fixed inset-x-0 bottom-0 z-30 flex items-stretch border-t border-border bg-sidebar/95 backdrop-blur-md lg:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      {tabs.map(({ id, label, route, icon: Icon }) => (
        <TabLink
          key={id}
          to={route}
          end={route === "/"}
          icon={Icon}
          label={id === "executive" ? "Control" : label}
          animate={animate}
          id={id}
          rememberedRoute={rememberedRoute}
          clearTabRoute={clearTabRoute}
        />
      ))}
      <MoreTab entries={moreEntries} animate={animate} />
    </nav>
  );
}