import React, { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Copy, ExternalLink, FileText, PackageOpen, Video } from "lucide-react";

const CAD = new Intl.NumberFormat("en-CA", {
  style: "currency",
  currency: "CAD",
  maximumFractionDigits: 2,
});

function formatCad(amount) {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) return null;
  return CAD.format(Number(amount));
}

function OfferCard({ item, onCopy, copyLabel }) {
  const setup = formatCad(item.setup_amount);
  const monthly = formatCad(item.monthly_amount);
  return (
    <article className="bot-card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-heading text-base font-semibold text-foreground">{item.title}</h3>
        {item.version && (
          <span className="shrink-0 rounded border border-gold/40 px-2 py-0.5 text-xs text-gold">
            Version {item.version}
          </span>
        )}
      </div>
      {item.summary && <p className="mt-2 text-sm text-muted-foreground">{item.summary}</p>}
      {(setup || monthly) && (
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
          {setup && (
            <span><span className="text-muted-foreground">Setup:</span> <span className="font-semibold text-gold">{setup}</span></span>
          )}
          {monthly && (
            <span><span className="text-muted-foreground">Monthly:</span> <span className="font-semibold text-gold">{monthly}</span></span>
          )}
        </div>
      )}
      {item.terms_note && (
        <p className="mt-3 text-sm text-muted-foreground">{item.terms_note}</p>
      )}
      <button
        type="button"
        onClick={() => onCopy(item, copyLabel)}
        className="mt-4 flex min-h-[44px] items-center gap-2 rounded-md border border-gold/40 px-3 py-2 text-sm font-medium text-gold hover:bg-gold/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
      >
        <Copy aria-hidden="true" className="h-4 w-4" /> Copy offer
      </button>
    </article>
  );
}

function LinkCard({ item, headingIcon: Icon, openLabel, copyLabel, onCopy }) {
  const hasUrl = Boolean(item.url);
  return (
    <article className="bot-card p-4 sm:p-5">
      <h3 className="font-heading text-base font-semibold text-foreground">{item.title}</h3>
      {item.summary && <p className="mt-2 text-sm text-muted-foreground">{item.summary}</p>}
      {hasUrl && (
        <div className="mt-4 flex flex-wrap gap-2">
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[44px] items-center gap-2 rounded-md border border-gold/40 px-3 py-2 text-sm font-medium text-gold hover:bg-gold/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
          >
            <ExternalLink aria-hidden="true" className="h-4 w-4" /> {openLabel}
          </a>
          <button
            type="button"
            onClick={() => onCopy(item, copyLabel)}
            className="flex min-h-[44px] items-center gap-2 rounded-md border border-border px-3 py-2 text-sm text-gold hover:bg-gold/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
          >
            <Copy aria-hidden="true" className="h-4 w-4" /> Copy link
          </button>
        </div>
      )}
    </article>
  );
}

export default function SalesKitOffers() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const rows = await base44.entities.SalesKitItem.filter(
          { status: "approved" },
          "sort_order",
          100
        );
        if (!active) return;
        setItems(rows || []);
        setLoadError(false);
      } catch {
        if (!active) return;
        setItems([]);
        setLoadError(true);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => { active = false; };
  }, []);

  const offers = useMemo(() => items.filter((i) => i.kind === "offer"), [items]);
  const demos = useMemo(() => items.filter((i) => i.kind === "demo"), [items]);
  const assets = useMemo(() => items.filter((i) => i.kind === "asset"), [items]);

  const copyText = async (text, label) => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(text);
      setCopyStatus(`${label} copied.`);
    } catch {
      setCopyStatus("Copy is unavailable in this browser. Select the text manually to copy it.");
    }
  };

  const copyOffer = (item) => {
    const lines = [item.title];
    const setup = formatCad(item.setup_amount);
    const monthly = formatCad(item.monthly_amount);
    if (setup) lines.push(`Setup: ${setup}`);
    if (monthly) lines.push(`Monthly: ${monthly}`);
    if (item.terms_note) lines.push(item.terms_note);
    if (item.version) lines.push(`Version ${item.version}`);
    copyText(lines.join("\n"), "Offer");
  };

  const copyLink = (item) => copyText(item.url || "", "Link");

  if (loading) {
    return (
      <div className="flex h-40 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-gold" />
      </div>
    );
  }

  return (
    <section aria-labelledby="sales-kit-offers-title" className="space-y-5">
      <div className="bot-card p-4 sm:p-5">
        <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-gold">Sales kit</p>
        <h2 id="sales-kit-offers-title" className="flex items-center gap-2 font-heading text-xl font-semibold">
          <PackageOpen aria-hidden="true" className="h-5 w-5 shrink-0 text-gold" />
          Approved offers &amp; demos
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Only approved items are shown. Never quote a price that is not listed here.
        </p>
      </div>

      <p className="min-h-5 text-sm text-gold" aria-live="polite" aria-atomic="true">{copyStatus}</p>

      {loadError ? (
        <div className="bot-card p-5 text-sm text-muted-foreground">
          Couldn't load the sales kit. Refresh to try again.
        </div>
      ) : offers.length === 0 ? (
        <div className="bot-card p-5 text-sm text-muted-foreground">
          No approved offers yet. Ask Josh before quoting any price.
        </div>
      ) : (
        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gold">Approved offers</h3>
          <div className="grid gap-3 md:grid-cols-2">
            {offers.map((item) => (
              <OfferCard key={item.id} item={item} onCopy={copyOffer} copyLabel="Offer" />
            ))}
          </div>
        </div>
      )}

      {demos.length > 0 && (
        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gold">Demo</h3>
          <div className="grid gap-3 md:grid-cols-2">
            {demos.map((item) => (
              <LinkCard
                key={item.id}
                item={item}
                headingIcon={Video}
                openLabel="Open demo"
                copyLabel="Link"
                onCopy={copyLink}
              />
            ))}
          </div>
        </div>
      )}

      {assets.length > 0 && (
        <div>
          <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gold">
            <FileText aria-hidden="true" className="h-4 w-4" /> Other materials
          </h3>
          <div className="grid gap-3 md:grid-cols-2">
            {assets.map((item) => (
              <LinkCard
                key={item.id}
                item={item}
                headingIcon={FileText}
                openLabel="Open material"
                copyLabel="Link"
                onCopy={copyLink}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}