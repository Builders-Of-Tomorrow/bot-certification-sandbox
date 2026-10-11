import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import {
  normalizeClientConfiguration,
  MODULE_REGISTRY,
  REQUIRED_CORE_MODULE_IDS,
} from "@/lib/clientFactory";
import { CLIENT_SELECTION_KEY } from "@/lib/workspace";
import { useLocation } from "react-router-dom";

const ClientContext = createContext(null);

function selectionKey(userId) {
  return `${CLIENT_SELECTION_KEY}:${userId}`;
}

export function ClientProvider({ children }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [selectedProfileId, setSelectedProfileId] = useState(null);

  // 1. Load accessible business profiles (the client list for the switcher).
  const profilesQuery = useQuery({
    queryKey: ["business-profiles", user?.id],
    queryFn: async () => {
      const all = await base44.entities.BusinessProfile.list("-updated_date", 100);
      return (all || []).filter((p) => p.created_by_id === user?.id || user?.role === "admin");
    },
    enabled: !!user?.id,
    staleTime: 30_000,
  });
  const profiles = profilesQuery.data || [];

  // 2. Resolve explicit selection: stored (revalidated) > single auto-select > require choice.
  useEffect(() => {
    if (profilesQuery.isLoading || profilesQuery.isError || !user?.id) return;
    if (profiles.length === 0) { setSelectedProfileId(null); return; }
    const stored = localStorage.getItem(selectionKey(user.id));
    const valid = stored && profiles.find((p) => p.id === stored);
    if (valid) { setSelectedProfileId(valid.id); return; }
    // Stored selection is stale or unauthorized — clear it so it can never be
    // restored without a fresh explicit choice (STEP 6).
    if (stored) localStorage.removeItem(selectionKey(user.id));
    if (profiles.length === 1) {
      setSelectedProfileId(profiles[0].id);
      localStorage.setItem(selectionKey(user.id), profiles[0].id);
      return;
    }
    setSelectedProfileId(null); // ambiguous — shell must require selection
  }, [profiles, profilesQuery.isLoading, profilesQuery.isError, user?.id]);

  // 3. Load the ClientConfiguration for the selected business. A successful
  //    lookup that returns nothing = "missing" (legacy defaults apply). An
  //    errored lookup = "error" (never silently enable everything).
  const configQuery = useQuery({
    queryKey: ["client-configuration", selectedProfileId],
    queryFn: async () => {
      if (!selectedProfileId) return null;
      const rows = await base44.entities.ClientConfiguration.filter(
        { business_profile_id: selectedProfileId },
        "-updated_date",
        10
      );
      return (rows || [])[0] || null;
    },
    enabled: !!selectedProfileId,
  });

  const rawConfig = configQuery.data;
  const configStatus = useMemo(() => {
    if (!selectedProfileId) return "ambiguous";
    if (configQuery.isLoading) return "loading";
    if (configQuery.isError) return "error";
    if (rawConfig === null) return "missing";
    return "ready";
  }, [selectedProfileId, configQuery.isLoading, configQuery.isError, rawConfig]);

  const normalizedConfig = useMemo(() => {
    if (rawConfig) return normalizeClientConfiguration(rawConfig);
    return normalizeClientConfiguration({ enabled_modules: Object.keys(MODULE_REGISTRY) });
  }, [rawConfig]);

  const enabledModules = useMemo(() => {
    if (configStatus === "error") return [...REQUIRED_CORE_MODULE_IDS]; // fail closed
    return normalizedConfig.enabled_modules;
  }, [normalizedConfig, configStatus]);

  const selectClient = useCallback((profileId) => {
    setSelectedProfileId(profileId);
    if (profileId && user?.id) localStorage.setItem(selectionKey(user.id), profileId);
    // Clear all client-scoped cached state so Client A data cannot persist under Client B.
    queryClient.removeQueries({ queryKey: ["client-scoped"] });
    queryClient.invalidateQueries({ queryKey: ["client-configuration"] });
  }, [user?.id, queryClient]);

  const status = useMemo(() => {
    if (profilesQuery.isLoading) return "loading";
    if (profilesQuery.isError) return "error";
    if (profiles.length === 0) return "no-clients";
    if (!selectedProfileId) return "select";
    return "ready";
  }, [profilesQuery.isLoading, profilesQuery.isError, profiles, selectedProfileId]);

  const selectedProfile = useMemo(
    () => profiles.find((p) => p.id === selectedProfileId) || null,
    [profiles, selectedProfileId]
  );

  const value = {
    status,
    profiles,
    selectedProfileId,
    selectedProfile,
    selectClient,
    config: normalizedConfig,
    configStatus,
    enabledModules,
    refresh: () => { profilesQuery.refetch(); configQuery.refetch(); },
  };

  return <ClientContext.Provider value={value}>{children}</ClientContext.Provider>;
}

export function useClient() {
  const ctx = useContext(ClientContext);
  if (!ctx) throw new Error("useClient must be used within ClientProvider");
  return ctx;
}

// ── Tab-specific route memory (mobile) ────────────────────────────────
// Each primary mobile tab remembers its most recently active route so the
// user can switch tabs and return to where they left off. Memory is scoped
// per authenticated user (localStorage) and cleared on client switch so one
// client's deep links never leak into another. This lives in its own
// context so navigation updates only re-render the mobile tab bar, not the
// whole app shell.

const TAB_ROUTES_KEY = (userId) => `bot_tab_routes_v1:${userId}`;

const ROUTE_TO_TAB = {
  "/": "executive",
  "/pipeline": "pipeline",
  "/leads": "pipeline",
  "/missions": "missions",
  "/opportunities": "opportunity_radar",
  "/trust": "trust",
  "/proof": "proof",
  "/report": "weekly_report",
  "/money": "money_desk",
  "/tasks": "tasks",
  "/connect": "connect",
  "/safety": "safety",
};

const _TAB_PREFIXES = Object.keys(ROUTE_TO_TAB)
  .filter((k) => k !== "/")
  .sort((a, b) => b.length - a.length);

export function tabForPath(pathname) {
  if (!pathname || pathname === "/") return "executive";
  for (const p of _TAB_PREFIXES) {
    if (pathname === p || pathname.startsWith(p + "/")) return ROUTE_TO_TAB[p];
  }
  return null;
}

const TabMemoryContext = createContext(null);

export function TabMemoryProvider({ children }) {
  const { user } = useAuth();
  const { selectedProfileId } = useClient();
  const location = useLocation();
  // `mem` bundles the routes with the user id they belong to, so a user
  // identity change can never persist the previous user's routes under the
  // new user's storage key (the persist effect guards on mem.userId).
  const [mem, setMem] = useState({ userId: null, routes: {} });
  const firstProfile = useRef(true);
  const lastProfile = useRef(selectedProfileId);

  // Load persisted memory when the signed-in user changes.
  useEffect(() => {
    if (!user?.id) { setMem({ userId: null, routes: {} }); return; }
    try {
      const raw = localStorage.getItem(TAB_ROUTES_KEY(user.id));
      setMem({ userId: user.id, routes: raw ? JSON.parse(raw) : {} });
    } catch { setMem({ userId: user.id, routes: {} }); }
  }, [user?.id]);

  // Clear on client switch. Skip the initial resolve so a fresh login
  // doesn't wipe just-loaded memory. The remember effect does not re-run on
  // a client switch (pathname is unchanged), so stale nested routes are not
  // immediately restored.
  useEffect(() => {
    if (firstProfile.current) {
      firstProfile.current = false;
      lastProfile.current = selectedProfileId;
      return;
    }
    if (lastProfile.current !== selectedProfileId) {
      lastProfile.current = selectedProfileId;
      setMem((prev) => ({ ...prev, routes: {} }));
    }
  }, [selectedProfileId]);

  // Remember the current route for its tab on every navigation. Skipped until
  // memory is synced to the current user, so a stale previous-user state is
  // never mutated or persisted.
  useEffect(() => {
    if (mem.userId !== user?.id) return;
    const tab = tabForPath(location.pathname);
    if (!tab) return;
    setMem((prev) =>
      prev.routes[tab] === location.pathname
        ? prev
        : { ...prev, routes: { ...prev.routes, [tab]: location.pathname } }
    );
  }, [location.pathname, mem.userId, user?.id]);

  // Persist safely — only when memory belongs to the current user.
  useEffect(() => {
    if (!user?.id || mem.userId !== user?.id) return;
    try {
      localStorage.setItem(TAB_ROUTES_KEY(user.id), JSON.stringify(mem.routes));
    } catch {}
  }, [mem, user?.id]);

  const rememberedRoute = useCallback((tabId, root) => {
    if (mem.userId !== user?.id) return root;
    const r = mem.routes[tabId];
    if (!r || typeof r !== "string" || !r.startsWith("/")) return root;
    if (tabForPath(r) !== tabId) return root; // belongs to a different tab now
    return r;
  }, [mem, user?.id]);

  const clearTabRoute = useCallback((tabId) => {
    setMem((prev) => {
      if (!prev.routes[tabId]) return prev;
      const next = { ...prev.routes };
      delete next[tabId];
      return { ...prev, routes: next };
    });
  }, []);

  return (
    <TabMemoryContext.Provider value={{ rememberedRoute, clearTabRoute }}>
      {children}
    </TabMemoryContext.Provider>
  );
}

export function useTabMemory() {
  return useContext(TabMemoryContext);
}