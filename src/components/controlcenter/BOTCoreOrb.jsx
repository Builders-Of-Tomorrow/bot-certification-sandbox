import React from "react";
import { Link } from "react-router-dom";
import { Rocket, Radar, ShieldCheck, ScrollText, Users } from "lucide-react";

// Five domain nodes orbiting the BOT core — each routes to a real workspace.
const NODES = [
  { label: "Strategy", to: "/missions", icon: Rocket, angle: -90 },
  { label: "Growth", to: "/opportunities", icon: Radar, angle: -18 },
  { label: "Automation", to: "/trust", icon: ShieldCheck, angle: 54 },
  { label: "Impact", to: "/proof-ledger", icon: ScrollText, angle: 126 },
  { label: "People", to: "/approvals", icon: Users, angle: 198 },
];

const RADIUS = 116;

export default function BOTCoreOrb() {
  return (
    <section className="bot-card relative overflow-hidden px-4 py-8 sm:py-10" aria-label="BOT command core">
      <div className="mb-5 text-center">
        <p className="text-[10px] uppercase tracking-[0.28em] text-gold/70">BOT Master OS</p>
        <h2 className="mt-1 font-heading text-lg font-semibold tracking-tight text-foreground sm:text-xl">Command Core</h2>
        <p className="mt-1 text-xs text-muted-foreground">Choose a domain to direct BOT's next move.</p>
      </div>

      <div className="relative mx-auto flex items-center justify-center" style={{ height: 300, maxWidth: 440 }}>
        {/* concentric glowing gold rings */}
        <div className="absolute rounded-full border border-gold/20" style={{ width: 290, height: 290, boxShadow: "0 0 40px -12px hsl(var(--gold) / 0.25)" }} aria-hidden="true" />
        <div className="absolute rounded-full border border-dashed border-gold/15" style={{ width: 210, height: 210 }} aria-hidden="true" />
        <div className="absolute rounded-full border border-gold/10" style={{ width: 140, height: 140 }} aria-hidden="true" />

        {/* center BOT orb */}
        <Link
          to="/"
          className="bot-ring-gold relative z-10 flex h-20 w-20 items-center justify-center rounded-full border border-gold/60 bg-card transition-transform hover:scale-105"
          aria-label="BOT home"
        >
          <span className="font-heading text-xl font-bold tracking-[0.12em] text-gold">BØT</span>
        </Link>

        {/* orbiting domain nodes */}
        {NODES.map(({ label, to, icon: Icon, angle }) => {
          const rad = (angle * Math.PI) / 180;
          const x = Math.cos(rad) * RADIUS;
          const y = Math.sin(rad) * RADIUS;
          return (
            <Link
              key={label}
              to={to}
              className="absolute z-20 flex w-[72px] flex-col items-center gap-1 rounded-lg border border-gold/30 bg-background/80 px-1.5 py-2 text-center backdrop-blur transition-colors hover:border-gold/60 hover:bg-gold/10"
              style={{ left: "50%", top: "50%", transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))` }}
            >
              <Icon className="h-4 w-4 text-gold" aria-hidden="true" />
              <span className="text-[10px] font-medium leading-tight text-foreground">{label}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}