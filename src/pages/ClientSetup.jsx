import React, { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { CLIENT_SELECTION_KEY } from "@/lib/workspace";
import { openCompletedClientFoundation } from "@/lib/clientSetupRecovery";
import { useNavigate } from "react-router-dom";
import StandaloneAppHeader from "@/components/bot/StandaloneAppHeader";
import ClientSetupWizard from "@/components/factory/ClientSetupWizard";
import { useAuth } from "@/lib/AuthContext";
import { isSalesCloser, SALES_WORKSPACE_ROUTE } from "@/lib/roles";

export default function ClientSetup() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const opening = useRef(false);
  const [openError, setOpenError] = useState("");
  const openFoundation = async (done) => {
    if (opening.current) return;
    opening.current = true;
    setOpenError("");
    try {
      await openCompletedClientFoundation(base44, user, done?.configuration?.id, (profileId) => {
        localStorage.setItem(`${CLIENT_SELECTION_KEY}:${user.id}`, profileId);
        // Setup is outside ClientProvider. Drop the old shell's cached lists
        // before it remounts so it validates the newly saved workspace afresh.
        queryClient.removeQueries({ queryKey: ["business-profiles", user.id], exact: true });
        queryClient.removeQueries({ queryKey: ["client-scoped"] });
        queryClient.removeQueries({ queryKey: ["client-configuration"] });
        navigate("/", { replace: true });
      });
    } catch (error) {
      setOpenError(error?.message || "Could not open your saved workspace. Please try again.");
    } finally {
      opening.current = false;
    }
  };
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
        {openError && <p role="alert" className="mb-4 text-sm text-alert">{openError}</p>}
        <ClientSetupWizard onComplete={openFoundation} />
      </main>
    </div>
  );
}