import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { getActiveBusinessProfile } from "@/lib/workspace";
import PageHeader from "@/components/bot/PageHeader";
import StatTile from "@/components/bot/StatTile";
import StatusBadge from "@/components/bot/StatusBadge";
import EmptyState from "@/components/bot/EmptyState";
import { pct, scoreTone } from "@/lib/bot-utils";
import { ShieldCheck, Gauge, Lock, TrendingDown, Eye } from "lucide-react";

import AutomationTestPanel from "@/components/bot/AutomationTestPanel";
import CallSchedulingPanel from "@/components/bot/CallSchedulingPanel";
import AutonomyRecommendationPanel from "@/components/bot/AutonomyRecommendationPanel";

const LEVELS = ["observe", "recommend", "guarded_autopilot", "managed_autopilot"];

export default function Trust() {
  const [loading, setLoading] = useState(true);
  const [profiles, setProfiles] = useState([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [levelError, setLevelError] = useState("");
  const [changingLevelId, setChangingLevelId] = useState(null);

  const load = async () => {
    try {
      const user = await base44.auth.me();
      setIsAdmin(user?.role === "admin");
      const p = await getActiveBusinessProfile();
      if (!p) return setProfiles([]);
      setProfiles((await base44.entities.TrustProfile.filter({ business_profile_id: p.id, is_sample: false }, "-trust_score", 50)) || []);
    }
    catch { } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  // Frontend containment only: increases must use AutonomyRecommendationPanel
  // and the guarded approveAutonomyUpgrade handler. Backend enforcement is still pending.
  const setLevel = async (p, level) => {
    const currentRank = LEVELS.indexOf(p?.autonomy_level);
    const requestedRank = LEVELS.indexOf(level);
    if (!isAdmin || !p?.id || currentRank < 0 || requestedRank < 0 ||
        requestedRank >= currentRank || changingLevelId) return;

    setLevelError("");
    setChangingLevelId(p.id);
    try {
      // Reject a stale-screen attempt if the level has already changed.
      const fresh = await base44.entities.TrustProfile.get(p.id);
      const liveRank = LEVELS.indexOf(fresh?.autonomy_level);
      if (liveRank < 0 || requestedRank >= liveRank) {
        setLevelError("Autonomy changed. Refresh the page before selecting a lower level.");
        return;
      }
      await base44.entities.TrustProfile.update(p.id, { autonomy_level: level });
      await load();
    } catch (_error) {
      setLevelError("Could not lower autonomy. Please retry after refreshing.");
    } finally {
      setChangingLevelId(null);
    }
  };

  if (loading) return <div className="flex h-64 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-gold" /></div>;

  const avg = profiles.length ? Math.round(profiles.reduce((s, p) => s + (p.trust_score || 0), 0) / profiles.length) : 0;
  const auto = profiles.filter(p => p.autonomy_level === "guarded_autopilot" || p.autonomy_level === "managed_autopilot").length;
  const observing = profiles.filter(p => p.autonomy_level === "observe").length;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Trust & Autonomy" title="Autonomy Control Center" subtitle="BOT earns autonomy per capability. Inspect trust, adjust levels, and set limits — BOT can never escalate itself without your approval." />

      <CallSchedulingPanel />
      <AutomationTestPanel />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile label="Average trust" value={pct(avg)} icon={Gauge} accent />
        <StatTile label="On autopilot" value={auto} sub="guarded / managed" icon={ShieldCheck} />
        <StatTile label="Observe only" value={observing} sub="learning, not acting" icon={Eye} />
      </div>

      <div className="rounded-xl border border-gold/20 bg-gold/5 p-4">
        <div className="flex items-start gap-3">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
          <p className="text-xs text-muted-foreground">BOT cannot grant itself sensitive permissions. It may recommend greater autonomy, but every significant upgrade requires your approval. If performance drops, BOT automatically reduces its own autonomy.</p>
        </div>
      </div>

      {profiles.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {profiles.map(p => (
            <div key={p.id} className="bot-card p-5 animate-fade-in">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-heading text-base font-semibold tracking-tight capitalize">{p.capability?.replace(/_/g, " ")}</h3>
                  <p className="mt-0.5 text-xs text-muted-foreground">{p.recent_performance || "No recent activity"}</p>
                </div>
                <StatusBadge tone={scoreTone(p.trust_score)}>Trust {Math.round(p.trust_score || 0)}</StatusBadge>
              </div>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/5">
                <div className="h-full bot-gradient-gold" style={{ width: `${Math.min(100, p.trust_score || 0)}%` }} />
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-lg bg-white/5 px-2 py-2"><p className="text-emerald-300 font-semibold">{p.successful_actions || 0}</p><p className="text-muted-foreground">success</p></div>
                <div className="rounded-lg bg-white/5 px-2 py-2"><p className="text-red-300 font-semibold">{p.failed_actions || 0}</p><p className="text-muted-foreground">failed</p></div>
                <div className="rounded-lg bg-white/5 px-2 py-2"><p className="text-amber-300 font-semibold">{p.rollback_count || 0}</p><p className="text-muted-foreground">rollbacks</p></div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                <StatusBadge tone="slate">allowed spend {p.allowed_spend ? `$${p.allowed_spend}` : "—"}</StatusBadge>
                <StatusBadge tone="slate">{pct(p.avg_confidence)} avg confidence</StatusBadge>
              </div>
              {p.last_change_explanation && (
                <div className="mt-3 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">Why trust changed:</span> {p.last_change_explanation}
                </div>
              )}
              <div className="mt-4">
                <p className="mb-1.5 text-[10px] uppercase tracking-wider text-muted-foreground">Autonomy level</p>
                <p className="mb-2 text-[11px] text-muted-foreground">Manual decreases only. Increases require the approval process below.</p>
                <div className="flex flex-wrap gap-1.5">
                  {LEVELS.map(l => {
                    const currentRank = LEVELS.indexOf(p.autonomy_level);
                    const canDecrease = isAdmin && currentRank >= 0 &&
                      LEVELS.indexOf(l) < currentRank && !changingLevelId;
                    return (
                      <button key={l} disabled={!canDecrease}
                        title={!isAdmin ? "Only BOT admins may change autonomy." :
                          p.autonomy_level === l ? "Current autonomy level." :
                          canDecrease ? "Lower autonomy level." : "Increasing autonomy requires evidence-based approval."}
                        onClick={() => setLevel(p, l)}
                        className={`rounded-md border px-2.5 py-1.5 text-[11px] capitalize transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${p.autonomy_level === l ? "border-gold/40 bg-gold/15 text-gold" : "border-white/10 text-muted-foreground hover:text-foreground"}`}>
                        {l.replace(/_/g, " ")}
                      </button>
                    );
                  })}
                </div>
                {levelError && <p role="alert" className="mt-2 text-xs text-red-300">{levelError}</p>}
              </div>

              <AutonomyRecommendationPanel profile={p} isAdmin={isAdmin} onUpdated={load} />
            </div>
          ))}
        </div>
      ) : (
        <EmptyState icon={ShieldCheck} title="No trust profiles yet" description="BOT starts every capability in Observe mode. Trust profiles appear as BOT begins working and proving outcomes." />
      )}

      <div className="bot-card p-5">
        <div className="flex items-center gap-2">
          <Eye className="h-4 w-4 text-gold" />
          <h3 className="font-heading text-sm font-semibold">Shadow Mode</h3>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Before earning autonomy, BOT can simulate what it would have done without performing the real action — then compare simulated decisions against actual outcomes as evidence toward trust.</p>
        <div className="mt-3 rounded-lg bg-white/5 px-3 py-2 text-xs text-muted-foreground"><TrendingDown className="mr-1.5 inline h-3 w-3" />Shadow Mode runs alongside Observe and Recommend levels. Enable it per capability once execution channels are connected.</div>
      </div>
    </div>
  );
}