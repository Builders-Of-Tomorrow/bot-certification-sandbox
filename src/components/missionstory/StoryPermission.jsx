import React, { useState } from "react";
import { autonomyOwner } from "@/lib/missionStory";
import { Shield, Lock, ChevronDown, ChevronUp } from "lucide-react";

// Step 3: Permission / Autonomy
// Translates autonomy level into owner language — no technical jargon in the headline.
export default function StoryPermission({ trustProfile }) {
  const [showDetails, setShowDetails] = useState(false);

  if (!trustProfile) {
    return (
      <div className="rounded-lg border border-white/10 bg-white/5 p-4">
        <p className="text-sm text-muted-foreground">
          BOT's permission profile is being set up for this type of work. Until then, BOT operates in Shadow Mode —
          nothing happens without your approval.
        </p>
      </div>
    );
  }

  const level = trustProfile.autonomy_level || 'observe';
  const owner = autonomyOwner(level);
  const trustScore = trustProfile.trust_score || 0;
  const trustCeiling = trustProfile.trust_ceiling || 100;

  return (
    <div className="space-y-4">
      {/* Current permission — owner-friendly headline */}
      <div className="rounded-lg border border-gold/30 bg-gold/5 p-4">
        <div className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-gold" />
          <p className="text-sm font-bold uppercase tracking-wider text-gold">{owner.short}</p>
        </div>
        <p className="mt-2 text-sm font-medium text-foreground">{owner.label}</p>
        <p className="mt-1.5 text-sm text-muted-foreground">{owner.explanation}</p>
      </div>

      {/* Why */}
      <div className="rounded-lg border border-white/10 bg-white/5 p-3">
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Why?</p>
        <p className="mt-1 text-sm text-muted-foreground">{owner.why}</p>
      </div>

      {/* Trust score indicator */}
      <div className="rounded-lg border border-white/10 bg-white/5 p-3">
        <div className="flex items-center justify-between">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Trust Score</p>
          <p className="text-sm font-semibold text-foreground">{trustScore} / {trustCeiling}</p>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/5">
          <div className="h-full bot-gradient-gold transition-all" style={{ width: `${Math.min(100, (trustScore / trustCeiling) * 100)}%` }} />
        </div>
      </div>

      {/* Optional technical details */}
      <button
        onClick={() => setShowDetails(!showDetails)}
        className="flex min-h-[44px] w-full items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 text-xs text-muted-foreground hover:text-foreground"
      >
        <span className="flex items-center gap-1.5">
          <Lock className="h-3.5 w-3.5" />
          Technical details
        </span>
        {showDetails ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
      </button>
      {showDetails && (
        <div className="space-y-2 rounded-lg border border-white/10 bg-black/20 p-3 text-xs">
          <div className="flex justify-between"><span className="text-muted-foreground">Autonomy level</span><span className="font-mono text-foreground">{level}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Capability</span><span className="font-mono text-foreground">{trustProfile.capability}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Trust ceiling</span><span className="font-mono text-foreground">{trustCeiling}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Successful actions</span><span className="font-mono text-foreground">{trustProfile.successful_actions || 0}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Failed actions</span><span className="font-mono text-foreground">{trustProfile.failed_actions || 0}</span></div>
        </div>
      )}
    </div>
  );
}