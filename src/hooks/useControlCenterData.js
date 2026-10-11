import { useCallback, useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { getActiveBusinessProfile } from "@/lib/workspace";
import {
  isOnboardingMission,
  isProductionProof,
  isProductionOpportunity,
} from "@/lib/bot-utils";

/**
 * useControlCenterData — loads all BOT intelligence for the Control Center in
 * a single pass, reusing the same entity queries and production filters as
 * Home.jsx. No backend logic is duplicated; this only reads existing entities
 * through the SDK (RLS-enforced). Returns { loading, error, data, refetch }.
 *
 * `refetch` silently re-runs the data pass (without flipping `loading`) so
 * interactive cards can refresh after an action without flashing spinners.
 */
export function useControlCenterData() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);
  const [refetchKey, setRefetchKey] = useState(0);

  const refetch = useCallback(() => setRefetchKey((k) => k + 1), []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const profile = await getActiveBusinessProfile();
        if (alive) setError(null);
        if (!profile) {
          if (alive) {
            setData({ profile: null, opps: [], missions: [], proof: [], approvals: [], leads: [], tasks: [], aiTasks: [], trust: [] });
            if (refetchKey === 0) setLoading(false);
          }
          return;
        }
        const scope = { business_profile_id: profile.id, is_sample: false };
        const [opps, missions, proof, approvals, leads, tasks, aiTasks, trust] = await Promise.all([
          base44.entities.Opportunity.filter(scope, "-opportunity_score", 50),
          base44.entities.Mission.filter(scope, "-created_date", 50),
          base44.entities.ProofEntry.filter({ business_profile_id: profile.id }, "-created_date", 100),
          base44.entities.Approval.filter(scope, "-created_date", 50),
          base44.entities.Lead.filter(scope, "-updated_date", 200),
          base44.entities.Task.filter(scope, "-updated_date", 200),
          base44.entities.AITask.filter(scope, "-created_date", 100),
          base44.entities.TrustProfile.filter(scope, "-trust_score", 50),
        ]);
        if (!alive) return;
        setData({
          profile,
          opps: (opps || []).filter(isProductionOpportunity),
          missions: (missions || []).filter((m) => !isOnboardingMission(m)),
          proof: (proof || []).filter(isProductionProof),
          approvals: approvals || [],
          leads: leads || [],
          tasks: tasks || [],
          aiTasks: aiTasks || [],
          trust: trust || [],
        });
      } catch (e) {
        if (alive) setError(e?.message || "Could not load Control Center data.");
      } finally {
        if (alive && refetchKey === 0) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [refetchKey]);

  return { loading, error, data, refetch };
}