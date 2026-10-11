import React, { useState } from "react";
import { useAuth } from "@/lib/AuthContext";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { LogOut, Loader2, UserCircle2 } from "lucide-react";

/**
 * AccountSessionPanel — the "Account & session" section shown at the top of
 * Settings. Exposes Sign out prominently and honestly.
 *
 * Sign out reuses the supported SDK logout (base44.auth.logout) — the same
 * path the existing sign-out used — then hard-redirects to /login so the app
 * reinitializes fresh (no protected content remains in memory). It does NOT
 * delete data or submit an account-deletion request. Per-user workspace
 * selection and tab memory are keyed by user id and revalidated by
 * ClientContext on the next login, so no explicit clearing is needed.
 */
export default function AccountSessionPanel() {
  const { user } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState("");

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    setError("");
    try {
      await base44.auth.logout();
      window.location.href = "/login";
    } catch (err) {
      setError(err?.message || "Could not sign out. Try again.");
      setSigningOut(false);
    }
  };

  return (
    <section className="bot-card p-5" aria-label="Account and session">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-gold">
          <UserCircle2 className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Account &amp; session</p>
          <h2 className="truncate font-heading text-sm font-semibold text-white">
            {user?.email || "Signed in"}
          </h2>
          {user?.role && (
            <p className="text-xs capitalize text-muted-foreground">{user.role.replace("_", " ")}</p>
          )}
        </div>
      </div>

      <p className="mt-4 text-sm text-muted-foreground">
        Signing out ends your current session on this device. Your workspace data is preserved.
      </p>

      {error && (
        <p role="alert" className="mt-2 text-sm text-alert">
          {error}
        </p>
      )}

      <Button
        variant="outline"
        onClick={handleSignOut}
        disabled={signingOut}
        className="mt-3 min-h-[44px] w-full sm:w-auto"
      >
        {signingOut ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> Signing out…
          </>
        ) : (
          <>
            <LogOut className="mr-2 h-4 w-4" aria-hidden="true" /> Sign out
          </>
        )}
      </Button>
    </section>
  );
}