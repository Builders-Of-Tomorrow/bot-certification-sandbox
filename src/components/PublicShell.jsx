import React from "react";
import { Link } from "react-router-dom";
import { Sparkles } from "lucide-react";

/**
 * PublicShell — minimal top nav + footer wrapper for public (unauthenticated)
 * pages like About and Contact. Uses the BOT black/gold tokens.
 */
export default function PublicShell({ children }) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-0 focus:left-0 focus:z-50 focus:rounded-md focus:bg-gold focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-black"
      >
        Skip to main content
      </a>
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bot-gradient-gold text-black">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="leading-tight">
              <p className="font-display text-sm font-semibold tracking-tight">BOT</p>
              <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Control Center</p>
            </div>
          </Link>
          <nav aria-label="Primary" className="flex items-center gap-4 text-sm">
            <Link to="/about" className="text-muted-foreground hover:text-gold">About</Link>
            <Link to="/results" className="text-muted-foreground hover:text-gold">Results</Link>
            <Link to="/contact" className="text-muted-foreground hover:text-gold">Contact</Link>
            <Link to="/login" className="text-gold hover:underline">Log in</Link>
          </nav>
        </div>
      </header>
      <main id="main-content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-10">{children}</main>
      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-3xl flex-col gap-2 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Builder of Tomorrow. All rights reserved.</p>
          <div className="flex gap-3">
            <Link to="/about" className="hover:text-gold">About</Link>
            <Link to="/results" className="hover:text-gold">Results</Link>
            <Link to="/contact" className="hover:text-gold">Contact</Link>
            <Link to="/login" className="hover:text-gold">Log in</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}