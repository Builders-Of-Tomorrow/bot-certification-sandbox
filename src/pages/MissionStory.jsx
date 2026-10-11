import React, { useEffect, useState, useCallback, useRef } from "react";
import { useParams, Link, useSearchParams } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { capabilityForMission } from "@/lib/missionStory";
import { getVerificationTier } from "@/lib/proofVerification";
import { testDb } from "@/lib/testDb";
import { DEMO_IDS, RESET_VALUES, RESET_AUDIT_LOGS } from "@/lib/goldenDemoReset";

import StorySection from "@/components/missionstory/StorySection";
import StoryOpportunity from "@/components/missionstory/StoryOpportunity";
import StoryPlan from "@/components/missionstory/StoryPlan";
import StoryPermission from "@/components/missionstory/StoryPermission";
import StoryShadow from "@/components/missionstory/StoryShadow";
import StoryAction from "@/components/missionstory/StoryAction";
import StoryResult from "@/components/missionstory/StoryResult";
import StoryProof from "@/components/missionstory/StoryProof";
import StoryTrust from "@/components/missionstory/StoryTrust";
import StoryAutonomyProgress from "@/components/missionstory/StoryAutonomyProgress";
import StoryValueSummary from "@/components/missionstory/StoryValueSummary";

import {
  Telescope, ClipboardList, Shield, Eye, Zap, Activity,
  ShieldCheck, Heart, TrendingUp, BarChart3, ArrowLeft, AlertCircle,
  RotateCcw, CheckCircle2,
} from "lucide-react";

// SDK wrapper for non-demo (Production) reads
const sdkDb = {
  get: (entity, id) => base44.entities[entity].get(id),
  filter: (entity, query, sort = "-created_date", limit = 100) =>
    base44.entities[entity].filter(query, sort, limit),
};

export default function MissionStory() {
  const { missionId } = useParams();
  const [searchParams] = useSearchParams();
  const isDemo = searchParams.get("demo") === "true";
  const db = isDemo ? testDb : sdkDb;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [resetting, setResetting] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const planRef = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const mission = await db.get("Mission", missionId);

      const [
        opportunityRes,
        shadowActionsRes,
        proofEntriesRes,
        auditLogsRes,
        tasksRes,
        allProofsRes,
        allMissionsRes,
      ] = await Promise.all([
        mission.originating_opportunity_id
          ? db.get("Opportunity", mission.originating_opportunity_id).catch(() => null)
          : Promise.resolve(null),
        db.filter(
          "ShadowAction",
          { mission_id: missionId, business_profile_id: mission.business_profile_id },
          "-created_date", 50
        ).catch(() => []),
        db.filter(
          "ProofEntry",
          { mission_id: missionId },
          "-created_date", 50
        ).catch(() => []),
        db.filter(
          "AuditLog",
          { mission_id: missionId },
          "-created_date", 100
        ).catch(() => []),
        db.filter(
          "Task",
          { mission_id: missionId },
          "-created_date", 50
        ).catch(() => []),
        db.filter(
          "ProofEntry",
          { business_profile_id: mission.business_profile_id },
          "-created_date", 500
        ).catch(() => []),
        db.filter(
          "Mission",
          isDemo
            ? { business_profile_id: mission.business_profile_id }
            : { business_profile_id: mission.business_profile_id, is_sample: false },
          "-created_date", 200
        ).catch(() => []),
      ]);

      const opportunity = opportunityRes;
      const shadowActions = shadowActionsRes || [];
      const proofEntries = proofEntriesRes || [];
      const auditLogs = auditLogsRes || [];
      const tasks = tasksRes || [];
      const allProofs = allProofsRes || [];
      const allMissions = allMissionsRes || [];

      const capability = capabilityForMission(mission, opportunity, shadowActions);
      const trustProfiles = await db.filter(
        "TrustProfile",
        { business_profile_id: mission.business_profile_id, capability },
        "-created_date", 10
      ).catch(() => []);
      const trustProfile = trustProfiles?.[0] || null;

      let lead = null;
      const leadId = opportunity?.related_customers_leads?.[0];
      if (leadId) {
        lead = await db.get("Lead", leadId).catch(() => null);
      }

      setData({
        mission, opportunity, shadowActions, proofEntries, auditLogs,
        tasks, trustProfile, lead, allProofs, allMissions, capability,
      });
    } catch (e) {
      setError(e?.message || "Could not load mission story.");
    } finally {
      setLoading(false);
    }
  }, [missionId, isDemo]);

  useEffect(() => { load(); }, [load]);

  const scrollToPlan = () => {
    planRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleReset = async () => {
    setShowResetConfirm(false);
    setResetting(true);
    setResetDone(false);
    setError("");
    try {
      // 1. Delete all existing AuditLogs for the demo mission
      await testDb.deleteMany("AuditLog", { mission_id: DEMO_IDS.mission });

      // 2. In parallel: re-create AuditLogs + reset all entity records
      await Promise.all([
        testDb.bulkCreate("AuditLog", RESET_AUDIT_LOGS),
        testDb.update("Mission", DEMO_IDS.mission, RESET_VALUES.mission),
        testDb.update("Opportunity", DEMO_IDS.opportunity, RESET_VALUES.opportunity),
        testDb.update("Lead", DEMO_IDS.lead, RESET_VALUES.lead),
        testDb.update("ProofEntry", DEMO_IDS.proofEntry, RESET_VALUES.proofEntry),
        testDb.update("ShadowAction", DEMO_IDS.shadowAction, RESET_VALUES.shadowAction),
        testDb.update("Task", DEMO_IDS.task, RESET_VALUES.task),
        testDb.update("TrustProfile", DEMO_IDS.trustProfile, RESET_VALUES.trustProfile),
        testDb.update("BusinessMemory", DEMO_IDS.businessMemory, RESET_VALUES.businessMemory),
      ]);

      setResetDone(true);
      setTimeout(() => setResetDone(false), 3000);
      await load();
    } catch (e) {
      setError(e?.message || "Could not reset demo data.");
    } finally {
      setResetting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-gold" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-4">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
          <p className="text-sm text-red-200">{error}</p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/missions"><ArrowLeft className="mr-1.5 h-4 w-4" /> Back to Missions</Link>
        </Button>
      </div>
    );
  }

  if (!data?.mission) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">Mission not found.</p>
        <Button asChild variant="outline" size="sm">
          <Link to="/missions"><ArrowLeft className="mr-1.5 h-4 w-4" /> Back to Missions</Link>
        </Button>
      </div>
    );
  }

  const { mission, opportunity, shadowActions, proofEntries, auditLogs, tasks, trustProfile, lead, allProofs, allMissions } = data;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {isDemo && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-gold/40 bg-gold/10 px-4 py-2.5 text-sm">
            <div className="flex items-center gap-2 min-w-0">
              <Eye className="h-4 w-4 shrink-0 text-gold" />
              <span className="font-heading text-gold">GOLDEN DEMO</span>
              <span className="text-muted-foreground hidden sm:inline">— isolated demo data from Test DB. No production records are shown.</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowResetConfirm(true)}
              disabled={resetting}
              className="min-h-[40px] shrink-0 border-gold/40 text-gold hover:bg-gold/10"
            >
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              {resetting ? "Resetting…" : "Reset Demo"}
            </Button>
          </div>
          {resetDone && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-300 animate-fade-in">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Demo restored to starting state. Ready for your next walkthrough.
            </div>
          )}
        </div>
      )}

      {/* Reset confirmation dialog */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setShowResetConfirm(false)}>
          <div className="max-w-sm space-y-4 rounded-lg border border-gold/30 bg-card p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start gap-2">
              <RotateCcw className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
              <div>
                <h3 className="font-heading text-base font-semibold text-foreground">Reset Golden Demo?</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  This clears all demo activities and restores the demo to its starting state. Use this between prospect walkthroughs.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setShowResetConfirm(false)}>Cancel</Button>
              <Button size="sm" onClick={handleReset} className="bot-gradient-gold text-black">
                <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Reset
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-[0.2em] text-gold">Mission Story</p>
          <h1 className="mt-1.5 font-heading text-xl font-semibold tracking-tightest sm:text-2xl truncate">
            {mission.name}
          </h1>
          {mission.goal && <p className="mt-1 text-sm text-muted-foreground line-clamp-2">{mission.goal}</p>}
        </div>
        <Button asChild variant="outline" size="sm" className="min-h-[44px] shrink-0">
          <Link to="/missions"><ArrowLeft className="mr-1.5 h-4 w-4" /> All Missions</Link>
        </Button>
      </div>

      {/* Story timeline */}
      <div className="rounded-xl border border-gold/15 bg-card/40 p-4 sm:p-6">
        {/* Step 1: Opportunity */}
        <StorySection
          step={1}
          icon={Telescope}
          title="BOT Found an Opportunity"
          subtitle="BOT noticed something important in your business."
          status={{ tone: "gold", label: opportunity?.category?.replace(/_/g, " ") || "opportunity" }}
        >
          <StoryOpportunity opportunity={opportunity} lead={lead} onViewPlan={scrollToPlan} />
        </StorySection>

        {/* Step 2: BOT's Plan */}
        <div ref={planRef}>
          <StorySection
            step={2}
            icon={ClipboardList}
            title="BOT's Plan"
            subtitle="BOT decided what should happen and prepared the action."
            status={{ tone: "amber", label: mission.status?.replace(/_/g, " ") }}
          >
            <StoryPlan mission={mission} shadowActions={shadowActions} />
          </StorySection>
        </div>

        {/* Step 3: Permission */}
        <StorySection
          step={3}
          icon={Shield}
          title="BOT's Permission"
          subtitle="BOT checked whether it had permission to act."
          status={trustProfile ? { tone: trustProfile.autonomy_level === 'observe' ? 'slate' : trustProfile.autonomy_level === 'recommend' ? 'blue' : 'amber', label: trustProfile.autonomy_level?.replace(/_/g, " ") } : undefined}
        >
          <StoryPermission trustProfile={trustProfile} />
        </StorySection>

        {/* Step 4: Shadow Mode */}
        <StorySection
          step={4}
          icon={Eye}
          title="BOT Tested This Safely"
          subtitle="BOT reviewed its decision in Shadow Mode before acting."
          status={shadowActions.length > 0 ? { tone: "gold", label: "shadow" } : undefined}
        >
          <StoryShadow
            shadowActions={shadowActions}
            missionId={missionId}
            businessProfileId={mission.business_profile_id}
            onEvaluated={load}
          />
        </StorySection>

        {/* Step 5: Live Action */}
        <StorySection
          step={5}
          icon={Zap}
          title="BOT Took Action"
          subtitle="Once approved, BOT executed the action."
        >
          <StoryAction mission={mission} auditLogs={auditLogs} tasks={tasks} />
        </StorySection>

        {/* Step 6: Result */}
        <StorySection
          step={6}
          icon={Activity}
          title="What Happened"
          subtitle="BOT measured the actual result."
          status={{ tone: ["completed"].includes(mission.status) ? "green" : ["failed", "rolled_back"].includes(mission.status) ? "red" : "slate", label: mission.status?.replace(/_/g, " ") }}
        >
          <StoryResult mission={mission} proofEntries={proofEntries} />
        </StorySection>

        {/* Step 7: Proof */}
        <StorySection
          step={7}
          icon={ShieldCheck}
          title="Proof"
          subtitle="BOT proved the business value with verified evidence."
          status={proofEntries.length > 0 ? { tone: getVerificationTier(proofEntries[0]) === 'system_verified' ? 'green' : getVerificationTier(proofEntries[0]) === 'owner_verified' ? 'gold' : getVerificationTier(proofEntries[0]) === 'rejected' ? 'red' : 'amber', label: getVerificationTier(proofEntries[0])?.replace(/_/g, " ") } : undefined}
        >
          <StoryProof proofEntries={proofEntries} />
        </StorySection>

        {/* Step 8: Trust */}
        <StorySection
          step={8}
          icon={Heart}
          title="Trust Impact"
          subtitle="BOT earned or did not earn more trust from this result."
        >
          <StoryTrust trustProfile={trustProfile} missionId={missionId} />
        </StorySection>

        {/* Step 9: Autonomy Progress */}
        <StorySection
          step={9}
          icon={TrendingUp}
          title="What BOT Can Do Next"
          subtitle="BOT's progress toward earning additional authority."
        >
          <StoryAutonomyProgress trustProfile={trustProfile} />
        </StorySection>
      </div>

      {/* Value Summary — outside the timeline, full width */}
      <div className="bot-card p-5 sm:p-6 animate-fade-in">
        <div className="mb-4 flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-gold" />
          <h2 className="font-heading text-base font-semibold tracking-tight sm:text-lg">BOT's Impact</h2>
        </div>
        <StoryValueSummary allProofs={allProofs} allMissions={allMissions} />
      </div>
    </div>
  );
}