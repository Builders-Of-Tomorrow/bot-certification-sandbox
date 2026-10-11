import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { ClientProvider, useClient, TabMemoryProvider } from "@/lib/ClientContext";
import Sidebar from "@/components/bot/Sidebar";
import WebsiteRequestNotice from "@/components/bot/WebsiteRequestNotice";
import TopBar, { PausedBanner } from "@/components/bot/TopBar";
import MobileTabBar from "@/components/bot/MobileTabBar";
import MobileRouteTransition from "@/components/bot/MobileRouteTransition";
import { Loader2, ShieldAlert, Plus, Building2 } from "lucide-react";
import ErrorBoundary from "@/components/ErrorBoundary";
import { useAuth } from "@/lib/AuthContext";
import { isSalesCloser, SALES_WORKSPACE_ROUTE } from "@/lib/roles";

function Shell() {
  const { status, selectedProfile, selectedProfileId, profiles, selectClient } = useClient();
  const { user } = useAuth();
  const [paused, setPaused] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setPaused(!!selectedProfile?.automation_paused);
  }, [selectedProfile]);

  // Sales Closers are confined to their own workspace (/sales). Any admin
  // route redirects them before the client-status screens render — they
  // never see the Control Center, Safety Center, Trust/Autonomy, or any
  // admin configuration. This is the navigation + route enforcement layer.
  useEffect(() => {
    if (isSalesCloser(user) && location.pathname !== SALES_WORKSPACE_ROUTE) {
      navigate(SALES_WORKSPACE_ROUTE, { replace: true });
    }
  }, [user, location.pathname, navigate]);

  const togglePause = async () => {
    const next = !paused;
    setPaused(next);
    if (selectedProfile?.id) {
      try {
        await base44.entities.BusinessProfile.update(selectedProfile.id, { automation_paused: next });
      } catch {
        setPaused(!next);
      }
    }
  };

  // Sales Closers wait for the redirect to /sales; never render the admin shell.
  if (isSalesCloser(user) && location.pathname !== SALES_WORKSPACE_ROUTE) {
    return (
      <div className="flex h-[100dvh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-gold" />
      </div>
    );
  }

  if (status === "loading") {
    return (
      <div className="flex h-[100dvh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-gold" />
      </div>
    );
  }
  if (status === "error") {
    return (
      <div className="flex h-[100dvh] flex-col items-center justify-center gap-2 text-center">
        <p className="text-sm text-alert">Could not load your workspaces.</p>
        <p className="text-xs text-muted-foreground">Check your connection and reload.</p>
      </div>
    );
  }
  if (status === "no-clients") {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center px-6">
        <div className="bot-card max-w-md p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-md bg-gold/10 text-gold">
            <Building2 className="h-6 w-6" />
          </div>
          <h1 className="font-display text-xl font-semibold">No business set up yet</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Set up your business to create a Business Twin, module configuration, and the BOT trust foundation.
          </p>
          <Link
            to="/setup"
            className="mt-5 inline-flex items-center gap-2 rounded-md bot-gradient-gold px-4 py-2.5 text-sm font-semibold text-black"
          >
            <Plus className="h-4 w-4" /> Set up your business
          </Link>
        </div>
      </div>
    );
  }
  if (status === "select") {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center px-6">
        <div className="bot-card max-w-md w-full p-8">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-md bg-alert/10 text-alert">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="text-center font-display text-xl font-semibold">Select a workspace</h1>
          <p className="mt-2 text-center text-sm text-muted-foreground">
            You have access to multiple clients. Choose one to continue — BOT never guesses.
          </p>
          <div className="mt-5 space-y-2">
            {profiles.map((p) => (
              <button
                key={p.id}
                onClick={() => selectClient(p.id)}
                className="flex w-full items-center gap-3 rounded-md border border-border bg-card px-4 py-3 text-left text-sm transition-colors hover:bg-white/5"
              >
                <span className="h-2 w-2 rounded-full bg-gold" />
                <span className="min-w-0 flex-1 truncate font-medium">{p.business_name}</span>
                <span className="max-w-[40%] min-w-0 truncate text-[11px] text-muted-foreground" title={p.industry}>{p.industry || ""}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="radar-shell flex h-[100dvh] w-full min-w-0 max-w-full min-h-0 overflow-hidden text-foreground">
      <div className="radar-ambient" aria-hidden="true" />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-0 focus:left-0 focus:z-50 focus:rounded-md focus:bg-gold focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-black"
      >
        Skip to main content
      </a>
      <Sidebar />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <TopBar paused={paused} onTogglePause={togglePause} />
        <PausedBanner paused={paused} />
        <main id="main-content" className="bot-main-scroll bot-scrollbar w-full min-w-0 max-w-full min-h-0 flex-1 touch-auto overflow-x-hidden overflow-y-auto overscroll-contain will-change-scroll px-4 py-6 pb-[calc(var(--bot-nav-measured-height,var(--bot-nav-height))+env(safe-area-inset-bottom)+20px)] sm:px-6 lg:px-8 lg:pb-6">
          <div className="mx-auto w-full min-w-0 max-w-[1560px]">
            <WebsiteRequestNotice />
            {/* Keyed by client so switching clears all client-specific state */}
            <ErrorBoundary key={selectedProfileId}>
              <MobileRouteTransition />
            </ErrorBoundary>
          </div>
        </main>
      </div>
      <TabMemoryProvider>
        <MobileTabBar />
      </TabMemoryProvider>
    </div>
  );
}

export default function Layout() {
  return (
    <ClientProvider>
      <Shell />
    </ClientProvider>
  );
}