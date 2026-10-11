import React from "react";
import PublicShell from "@/components/PublicShell";

export default function About() {
  return (
    <PublicShell>
      <article className="space-y-6">
        <h1 className="font-heading text-3xl font-bold tracking-tight text-foreground">About BOT</h1>
        <div className="space-y-4 text-base leading-relaxed text-muted-foreground">
          <p>
            BOT is an autonomous AI operating partner built for small businesses. It works alongside
            the owner to find opportunities, run missions, and execute the day-to-day tasks that grow a
            business &mdash; always under the owner's control. BOT starts in observation mode, earns trust
            through measured results, and only acts when the evidence supports it.
          </p>
          <p>
            The platform brings together an Opportunity Radar that scans for growth, Mission Control that
            turns recommendations into controlled execution, a Trust Profile that tracks how much autonomy
            BOT has earned, and a Proof Ledger that records what actually happened. A Business Twin mirrors
            the owner's operation so every decision is made in context, and a Lead Sheet keeps every
            prospect conversation in one place.
          </p>
          <p>
            BOT is built for small business owners &mdash; contractors, automotive shops, landscaping
            companies, and local retailers &mdash; who want growth without giving up control. It is designed
            and built by Builder of Tomorrow, a team focused on giving every small business an operating
            partner that earns its place.
          </p>
        </div>
      </article>
    </PublicShell>
  );
}