import React from "react";
import {
  Brain,
  TrendingUp,
  Users,
  Settings,
  Cog,
  Shield,
  Globe,
  Handshake,
} from "lucide-react";

const ORBIT_ICONS = [
  { Icon: Brain, angle: 0 },
  { Icon: TrendingUp, angle: 45 },
  { Icon: Users, angle: 90 },
  { Icon: Settings, angle: 135 },
  { Icon: Cog, angle: 180 },
  { Icon: Shield, angle: 225 },
  { Icon: Globe, angle: 270 },
  { Icon: Handshake, angle: 315 },
];

export default function AuthLayout(/** @type {any} */ { icon: _Icon, title, subtitle, footer, children }) {
  return (
    <div className="relative min-h-screen flex items-center justify-center overflow-hidden bg-black px-4 py-10">
      {/* ambient gold glow + faint grid */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <div className="absolute left-1/2 top-[42%] h-[620px] w-[620px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(230,199,106,0.14),transparent_62%)]" />
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(230,199,106,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(230,199,106,0.5) 1px, transparent 1px)",
            backgroundSize: "44px 44px",
            maskImage: "linear-gradient(to bottom, transparent, black 20%, black 80%, transparent)",
            WebkitMaskImage: "linear-gradient(to bottom, transparent, black 20%, black 80%, transparent)",
          }}
        />
      </div>

      <div className="relative z-10 w-full max-w-md">
        {/* Portal */}
        <div aria-hidden="true" className="relative mx-auto mb-7 h-[220px] w-[220px] sm:h-[250px] sm:w-[250px]">
          {/* BOT label */}
          <p className="absolute -top-6 left-1/2 -translate-x-1/2 font-heading text-2xl font-bold tracking-[0.22em] text-gold drop-shadow-[0_0_14px_rgba(230,199,106,0.65)]">
            B<span className="text-gold-soft">Ø</span>T
          </p>

          {/* Outer ring */}
          <div className="absolute inset-0 rounded-full border border-gold/60 shadow-[0_0_44px_-10px_rgba(230,199,106,0.55),inset_0_0_34px_-12px_rgba(230,199,106,0.45)]" />
          {/* Inner dashed ring */}
          <div className="absolute inset-[14%] rounded-full border border-dashed border-gold/25" />
          {/* Inner solid faint ring */}
          <div className="absolute inset-[30%] rounded-full border border-gold/15" />

          {/* Center text */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
            <span className="font-heading text-[10px] font-semibold uppercase tracking-[0.24em] text-white/90 sm:text-[11px]">
              Builders Of
            </span>
            <span className="mt-1 font-heading text-base font-bold uppercase tracking-[0.16em] text-white sm:text-lg">
              Tomorrow
            </span>
          </div>

          {/* Orbiting icons */}
          {ORBIT_ICONS.map(({ Icon, angle }, i) => {
            const rad = (angle - 90) * (Math.PI / 180);
            const r = 50;
            const x = 50 + r * Math.cos(rad);
            const y = 50 + r * Math.sin(rad);
            return (
              <div
                key={i}
                className="absolute flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-gold/40 bg-black/85 text-gold shadow-[0_0_16px_-5px_rgba(230,199,106,0.7)]"
                style={{ left: `${x}%`, top: `${y}%` }}
              >
                <Icon className="h-4 w-4" />
              </div>
            );
          })}
        </div>

        {/* Title */}
        <div className="mb-6 text-center">
          <h1 className="font-heading text-xl font-semibold tracking-tight text-white">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-gold/70">{subtitle}</p>}
        </div>

        {/* Form card */}
        <div className="rounded-xl border border-gold/25 bg-gradient-to-b from-[rgba(18,16,10,0.9)] to-[rgba(5,5,5,0.95)] p-6 shadow-[0_0_0_1px_rgba(230,199,106,0.05),0_22px_64px_-32px_rgba(230,199,106,0.45)]">
          {children}
        </div>

        {footer && <p className="mt-6 text-center text-sm text-gold/70">{footer}</p>}
      </div>
    </div>
  );
}