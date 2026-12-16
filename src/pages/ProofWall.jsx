import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import PublicShell from "@/components/PublicShell";
import { Button } from "@/components/ui/button";
import { Loader2, TrendingUp, Clock, CheckCircle2 } from "lucide-react";

function formatCurrency(value) {
  if (!value || value <= 0) return null;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatHours(value) {
  if (!value || value <= 0) return null;
  const h = Number(value);
  if (h < 1) return `${Math.round(h * 60)} min`;
  return `${h % 1 === 0 ? h : h.toFixed(1)} hrs`;
}

export default function ProofWall() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await base44.functions.invoke("getPublicProofEntries", {});
        if (cancelled) return;
        setEntries(res?.data?.entries || []);
      } catch (err) {
        if (!cancelled) setError(err?.message || "Could not load outcomes.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const totalRevenue = entries.reduce((s, e) => s + (e.revenueAttributed || 0), 0);
  const totalHours = entries.reduce((s, e) => s + (e.hoursSaved || 0), 0);

  return (
    <PublicShell>
      <article className="space-y-8">
        <header className="space-y-3">
          <p className="text-xs uppercase tracking-[0.2em] text-gold">Proof Ledger</p>
          <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Real outcomes, measured.
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
            Every outcome below was recorded by BOT while running a mission for a real
            small business. No vanity metrics &mdash; just attributed revenue and hours
            saved, published without client or customer details.
          </p>
        </header>

        {loading ? (
          <div className="flex items-center justify-center py-16 text-muted-foreground">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading outcomes&hellip;
          </div>
        ) : error ? (
          <div className="rounded-md border border-alert/30 bg-alert/10 p-4 text-sm text-alert">
            {error}
          </div>
        ) : entries.length === 0 ? (
          <div className="rounded-md border border-border bg-card/50 p-8 text-center text-muted-foreground">
            Outcomes will appear here once BOT completes its first missions.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-3">
              <div className="bot-card p-4">
                <div className="flex items-center gap-2 text-gold">
                  <CheckCircle2 className="h-4 w-4" />
                  <span className="text-[10px] uppercase tracking-wider">Outcomes</span>
                </div>
                <p className="mt-2 font-heading text-2xl font-bold text-foreground">
                  {entries.length}
                </p>
              </div>
              <div className="bot-card p-4">
                <div className="flex items-center gap-2 text-gold">
                  <TrendingUp className="h-4 w-4" />
                  <span className="text-[10px] uppercase tracking-wider">Revenue</span>
                </div>
                <p className="mt-2 font-heading text-2xl font-bold text-foreground">
                  {formatCurrency(totalRevenue) || "—"}
                </p>
              </div>
              <div className="bot-card p-4">
                <div className="flex items-center gap-2 text-gold">
                  <Clock className="h-4 w-4" />
                  <span className="text-[10px] uppercase tracking-wider">Hours saved</span>
                </div>
                <p className="mt-2 font-heading text-2xl font-bold text-foreground">
                  {totalHours > 0 ? Math.round(totalHours) : "—"}
                </p>
              </div>
            </div>

            <ul className="space-y-3">
              {entries.map((e, index) => {
                const revenue = formatCurrency(e.revenueAttributed);
                const hours = formatHours(e.hoursSaved);
                return (
                  <li key={`${e.createdMonth || "entry"}-${index}`} className="bot-card p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center rounded-full border border-gold/30 bg-gold/10 px-2.5 py-0.5 text-[11px] font-medium text-gold">
                        {e.outcomeType}
                      </span>
                      {revenue && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                          <TrendingUp className="h-3 w-3" /> {revenue} attributed
                        </span>
                      )}
                      {hours && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-sky-400">
                          <Clock className="h-3 w-3" /> {hours} saved
                        </span>
                      )}
                    </div>
                    {e.createdMonth && (
                      <p className="mt-3 text-xs uppercase tracking-wider text-muted-foreground">
                        {e.createdMonth}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}

        <section className="rounded-lg border border-gold/30 bg-gradient-to-b from-gold/5 to-transparent p-6 text-center sm:p-8">
          <h2 className="font-heading text-xl font-bold text-foreground">
            Want outcomes like these for your business?
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            BOT starts in observation mode and earns autonomy through measured
            results &mdash; just like the outcomes above.
          </p>
          <Button asChild className="mt-4 bot-gradient-gold text-black">
            <Link to="/register">Get started with BOT</Link>
          </Button>
        </section>
      </article>
    </PublicShell>
  );
}