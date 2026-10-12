import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import StandaloneAppHeader from "@/components/bot/StandaloneAppHeader";
import ClientSetupWizard from "@/components/factory/ClientSetupWizard";
import { useAuth } from "@/lib/AuthContext";
import { isSalesCloser, SALES_WORKSPACE_ROUTE } from "@/lib/roles";

export default function ClientSetup() {
  const navigate = useNavigate();
  const { user } = useAuth();
  // Sales Closers cannot reach the business setup wizard (it sits outside the
  // admin Layout, so the Shell redirect doesn't cover it). Bounce to /sales.
  useEffect(() => {
    if (isSalesCloser(user)) navigate(SALES_WORKSPACE_ROUTE, { replace: true });
  }, [user, navigate]);
  if (isSalesCloser(user)) return null;
  return (
    <div className="radar-shell min-h-[100dvh] bg-background text-foreground">
      <StandaloneAppHeader pageLabel="Business Setup" />
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="mb-8">
          <p className="text-[11px] uppercase tracking-[0.2em] text-gold">Business Setup</p>
          <h1 className="mt-1.5 font-display text-2xl font-semibold tracking-tightest sm:text-3xl">Set up your business</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Start with the business, its main bottleneck and the modules it actually needs. BOT will create the Business Twin foundation from this setup.</p>
        </div>
        <ClientSetupWizard onComplete={() => navigate("/", { replace: true })} />
      </main>
    </div>
  );
}