import React from "react";
import { Link } from "react-router-dom";
import { useClient } from "@/lib/ClientContext";
import { Settings as SettingsIcon, Plug, ShieldAlert } from "lucide-react";
import AccountDeletionPanel from "@/components/settings/AccountDeletionPanel";
import AccountSessionPanel from "@/components/settings/AccountSessionPanel";

/* Minimal Settings placeholder — Phase 1 visual shell only.
 * No entity queries or writes. Workspace config and connections live elsewhere. */
export default function Settings() {
  const { selectedProfile } = useClient();

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header>
        <p className="text-[11px] uppercase tracking-[0.22em] text-gold">Control Center</p>
        <h1 className="mt-1 font-heading text-2xl font-bold tracking-tight text-white sm:text-3xl">Settings</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">Workspace configuration and connections.</p>
      </header>

      <AccountSessionPanel />

      <section className="bot-card p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-gold">
            <SettingsIcon className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Active workspace</p>
            <p className="truncate font-heading text-sm font-semibold text-white">
              {selectedProfile?.business_name || "No workspace selected"}
            </p>
          </div>
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-2">
        <Link to="/connect" className="bot-card p-4 transition-colors hover:bg-white/5">
          <Plug className="h-5 w-5 text-gold" />
          <p className="mt-2 font-heading text-sm font-semibold text-white">Integrations</p>
          <p className="mt-0.5 text-xs text-muted-foreground">Connect Gmail, Calendar, AI assistants.</p>
        </Link>
        <Link to="/safety" className="bot-card p-4 transition-colors hover:bg-white/5">
          <ShieldAlert className="h-5 w-5 text-gold" />
          <p className="mt-2 font-heading text-sm font-semibold text-white">Action Center</p>
          <p className="mt-0.5 text-xs text-muted-foreground">Approvals, recovery, audit history.</p>
        </Link>
      </div>

      <p className="pt-2 text-[10px] uppercase tracking-wider text-muted-foreground">Danger zone</p>
      <AccountDeletionPanel />
    </div>
  );
}