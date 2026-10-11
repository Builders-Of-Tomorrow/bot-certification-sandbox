import React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import GlobalSearch from "@/components/bot/GlobalSearch";
import { useAuth } from "@/lib/AuthContext";
import { isSalesCloser } from "@/lib/roles";

/**
 * Lightweight BOT header for authenticated pages that intentionally sit
 * outside the full client/workspace Layout (for example Sales V2 and Setup).
 * Keeps role boundaries intact while providing consistent branding, search,
 * and a safe return path for owner/admin users.
 */
export default function StandaloneAppHeader({ pageLabel }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const closer = isSalesCloser(user);

  return (
    <header
      className="sticky top-0 z-30 flex min-h-16 items-center justify-between gap-3 border-b border-border bg-background/90 px-4 backdrop-blur-md sm:px-6"
      style={{ paddingTop: "env(safe-area-inset-top)" }}
    >
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={() => { if (!closer) navigate("/"); }}
          disabled={closer}
          className="shrink-0 text-left disabled:cursor-default"
          aria-label={closer ? "BOT" : "Return to Control Center"}
        >
          <p className="font-display text-sm font-semibold tracking-tight text-foreground">BOT</p>
          <p className="max-w-[120px] truncate text-[10px] uppercase tracking-[0.18em] text-muted-foreground sm:max-w-[220px]">
            {pageLabel}
          </p>
        </button>
        <GlobalSearch />
      </div>

      {!closer && (
        <button
          type="button"
          onClick={() => navigate("/")}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-xs font-semibold transition-colors hover:bg-white/5"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Control Center</span>
          <span className="sm:hidden">Exit</span>
        </button>
      )}
    </header>
  );
}
