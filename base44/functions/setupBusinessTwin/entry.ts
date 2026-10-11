import { assertOwner } from '../../shared/fieldSecurity.js';
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

const TRUST_SEEDS = [
  { capability: 'lead_follow_up', display_name: 'Lead Follow-up', trust_score: 60, trust_ceiling: 100, autonomy_level: 'recommend' },
  { capability: 'email_marketing', display_name: 'Email Marketing', trust_score: 50, trust_ceiling: 100, autonomy_level: 'recommend' },
  { capability: 'seo', display_name: 'SEO', trust_score: 65, trust_ceiling: 100, autonomy_level: 'recommend' },
  { capability: 'website_changes', display_name: 'Website Changes', trust_score: 40, trust_ceiling: 100, autonomy_level: 'recommend' },
  { capability: 'reviews', display_name: 'Reviews', trust_score: 70, trust_ceiling: 100, autonomy_level: 'recommend' },
  { capability: 'customer_service', display_name: 'Customer Service', trust_score: 55, trust_ceiling: 100, autonomy_level: 'recommend' },
  { capability: 'advertising', display_name: 'Advertising', trust_score: 35, trust_ceiling: 35, autonomy_level: 'observe' },
  { capability: 'social_posting', display_name: 'Social Posting', trust_score: 45, trust_ceiling: 45, autonomy_level: 'observe' },
  { capability: 'payments', display_name: 'Payments', trust_score: 20, trust_ceiling: 20, autonomy_level: 'observe' },
  { capability: 'refunds', display_name: 'Refunds', trust_score: 20, trust_ceiling: 20, autonomy_level: 'observe' },
];

function verifyConfigurationProfile(configuration, profile) {
  if (!configuration?.owner_user_id || profile?.created_by_id !== configuration.owner_user_id || profile?.client_configuration_id !== configuration.id) {
    const error = Object.assign(new Error('Business Twin owner or configuration link mismatch.'), { status: 403 });
    throw error;
  }
}

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    // Sales Closers are staff, not business owners — they cannot create a
    // Business Twin, which would grant them a workspace and escalate access.
    if (user.role === 'sales_closer') return Response.json({ error: 'Sales Closers cannot create a Business Twin.' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const businessName = String(body.business_name || '').trim();
    const configurationId = String(body.client_configuration_id || '').trim();
    if (!businessName) return Response.json({ error: 'Business name is required.' }, { status: 400 });
    // Configuration first → Business Twin second. Reject config-less creation
    // so no orphan BusinessProfiles or bypassed Phase 2C validation can occur.
    if (!configurationId) return Response.json({ error: 'Client configuration is required.' }, { status: 400 });

    let configuration = null;
    let profile = null;
    let reused = false;

    if (configurationId) {
      try {
        configuration = await base44.entities.ClientConfiguration.get(configurationId);
      } catch (e) {
        return Response.json({ error: 'Client configuration could not be verified.' }, { status: (e?.status || e?.response?.status) === 404 ? 404 : 503 });
      }
      if (!configuration) return Response.json({ error: 'Client configuration not found.' }, { status: 404 });
      // Never trust a configuration read alone to prove ownership. A future
      // permissive RLS change must not let one client create or reuse another
      // client's Business Twin, Trust Profiles, or onboarding mission.
      if (user.role !== 'admin' && configuration.owner_user_id !== user.id) {
        return Response.json({ error: 'Client configuration not owned by caller.' }, { status: 403 });
      }

      if (configuration.business_profile_id) {
        try {
          profile = await base44.entities.BusinessProfile.get(configuration.business_profile_id);
        } catch (e) {
          const status = e?.status || e?.response?.status;
          if (status === 404) {
            return Response.json({ error: 'Linked Business Twin not found or not authorized.' }, { status: 404 });
          } else {
            return Response.json({ error: 'Temporary error, please retry' }, { status: 503 });
          }
        }
        if (profile) { assertOwner(user, profile, 'BusinessProfile'); verifyConfigurationProfile(configuration, profile); }
        reused = !!profile;
      }
    }

    // A new client must never inherit another client's records. Config-less
    // creation is rejected above; every valid call has a linked configuration.
    if (!profile) {
      // Race guard: a concurrent request, or a retry after a failed link, may
      // have already created a Twin for this configuration. Look it up by
      // client_configuration_id before creating; reuse the oldest if found.
      if (configuration?.id) {
        let existing;
        try {
          existing = await base44.entities.BusinessProfile.filter(
            { client_configuration_id: configuration.id },
            'created_date',
            100
          );
        } catch (e) {
          return Response.json({ error: 'Temporary error, please retry' }, { status: 503 });
        }
        if (existing?.length) {
          existing.sort((a, b) => {
            const ca = new Date(a.created_date).getTime();
            const cb = new Date(b.created_date).getTime();
            if (ca !== cb) return ca - cb;
            return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
          });
          profile = existing[0];
          assertOwner(user, profile, 'BusinessProfile');
          verifyConfigurationProfile(configuration, profile);
          reused = true;
        }
      }

      if (!profile) {
        // BusinessProfile ownership uses its built-in creator. Do not create
        // an admin-owned profile on behalf of a different configuration owner.
        if (configuration.owner_user_id !== user.id) {
          return Response.json({ error: 'The client owner must create the initial Business Twin.' }, { status: 409 });
        }
        profile = await base44.entities.BusinessProfile.create({
          business_name: businessName.slice(0, 200),
          industry: String(body.industry || '').slice(0, 200),
          service_area: String(body.service_area || '').slice(0, 300),
          services: Array.isArray(body.services) ? body.services.map(String).slice(0, 30) : [],
          ideal_customers: String(body.ideal_customers || '').slice(0, 1500),
          goals: String(body.goals || '').slice(0, 2000),
          automation_level: ['observe','recommend','guarded_autopilot','managed_autopilot'].includes(body.automation_level) ? body.automation_level : 'recommend',
          automation_paused: false,
          client_configuration_id: configuration?.id || '',
        });

        // Race guard: two concurrent creates for the same configuration can
        // both succeed. Re-query oldest first (id tiebreaker in code); if ours
        // is not the winner, delete ours (admin-only) and use the oldest.
        if (configuration?.id) {
          let raceMatches;
          try {
            raceMatches = await base44.entities.BusinessProfile.filter(
              { client_configuration_id: configuration.id },
              'created_date',
              100
            );
          } catch (e) {
            return Response.json({ error: 'Temporary error, please retry' }, { status: 503 });
          }
          if (raceMatches?.length > 1) {
            raceMatches.sort((a, b) => {
              const ca = new Date(a.created_date).getTime();
              const cb = new Date(b.created_date).getTime();
              if (ca !== cb) return ca - cb;
              return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
            });
            const winner = raceMatches[0];
            if (winner.id !== profile.id) {
              // A corrupt or cross-tenant link may not be adopted via an
              // elevated read/delete path, even during concurrent retries.
              assertOwner(user, winner, 'BusinessProfile');
              verifyConfigurationProfile(configuration, winner);
              await base44.asServiceRole.entities.BusinessProfile.delete(profile.id);
              profile = winner;
            }
          }
        }
      }

      if (configuration?.id) {
        verifyConfigurationProfile(configuration, profile);
        configuration = await base44.asServiceRole.entities.ClientConfiguration.update(configuration.id, {
          business_profile_id: profile.id,
          setup_status: ['ready_for_review', 'complete'].includes(configuration.setup_status) ? configuration.setup_status : 'configuring',
        });
      }
    }

    // Authorize the final profile BEFORE any service-role TrustProfile seed.
    // A user must not be able to modify someone else's workspace through
    // setup, even if data permissions accidentally expose a foreign record.
    assertOwner(user, profile, 'BusinessProfile');
    verifyConfigurationProfile(configuration, profile);

    // Configuration-based setup is retry-safe: create only missing Trust Profiles.
    let trustProfilesCreated = 0;
    let existingTrust = [];
    if (configurationId) {
      try {
        existingTrust = await base44.asServiceRole.entities.TrustProfile.filter({ business_profile_id: profile.id }, '-created_date', 100);
      } catch (e) {
        return Response.json({ error: 'Temporary error, please retry' }, { status: 503 });
      }
    }
    const existingCapabilities = new Set((existingTrust || []).map((item) => item.capability));
    const missingSeeds = configurationId
      ? TRUST_SEEDS.filter((seed) => !existingCapabilities.has(seed.capability))
      : TRUST_SEEDS;

    if (missingSeeds.length) {
      const seeded = missingSeeds.map((seed) => ({
        ...seed,
        business_profile_id: profile.id,
        owner_user_id: configuration.owner_user_id,
        successful_actions: 0,
        failed_actions: 0,
        rollback_count: 0,
        rollback_rate: 0,
        owner_overrides: 0,
        estimate_accuracy: 100,
        cost_accuracy: 100,
        policy_compliance: 100,
        owner_feedback_score: 100,
        trust_change_log: [],
        last_change_explanation: seed.trust_ceiling < 100 ? 'Seeded at setup — sensitive, capped' : 'Seeded at setup',
      }));
      await base44.asServiceRole.entities.TrustProfile.bulkCreate(seeded);
      trustProfilesCreated = seeded.length;
    }

    // Race guard: a concurrent request for the same Twin can seed the same
    // capabilities. Only dedupe when this call actually created profiles.
    if (trustProfilesCreated > 0) {
      let trustAll;
      try {
        trustAll = await base44.asServiceRole.entities.TrustProfile.filter(
          { business_profile_id: profile.id },
          'created_date',
          100
        );
      } catch (e) {
        return Response.json({ error: 'Temporary error, please retry' }, { status: 503 });
      }
      const byCapability = new Map();
      for (const tp of trustAll || []) {
        const key = tp.capability;
        if (!byCapability.has(key)) byCapability.set(key, []);
        byCapability.get(key).push(tp);
      }
      for (const group of byCapability.values()) {
        if (group.length > 1) {
          group.sort((a, b) => {
            const ca = new Date(a.created_date).getTime();
            const cb = new Date(b.created_date).getTime();
            if (ca !== cb) return ca - cb;
            return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
          });
          for (const dup of group.slice(1)) {
            try {
              await base44.asServiceRole.entities.TrustProfile.delete(dup.id);
            } catch (e) {
              const status = e?.status || e?.response?.status;
              if (status !== 404) throw e;
            }
          }
        }
      }
    }

    let onboardingMission = null;
    if (configurationId) {
      let matches = [];
      try {
        matches = await base44.entities.Mission.filter({
          business_profile_id: profile.id,
          name: 'Complete onboarding',
        }, '-created_date', 1);
      } catch (e) {
        return Response.json({ error: 'Temporary error, please retry' }, { status: 503 });
      }
      onboardingMission = matches?.[0] || null;
    }

    if (!onboardingMission) {
      onboardingMission = await base44.asServiceRole.entities.Mission.create({
        business_profile_id: profile.id,
        owner_user_id: profile.created_by_id || user.id,
        name: 'Complete onboarding',
        goal: 'Finish the core Business Twin so BOT can make evidence-based recommendations.',
        description: 'Add the remaining customer, sales, operating, goal and approval context BOT needs to understand this business.',
        expected_value: 0,
        expected_cost: 0,
        budget: 0,
        actual_cost: 0,
        risk_level: 'low',
        confidence: 100,
        status: 'approved',
        progress: 0,
        progress_percent: 0,
        assigned_agents: ['executive'],
        approval_required: false,
        approval_requirements: '',
        success_condition: 'Core business profile, goals, pipeline context and approval preferences are confirmed by the owner.',
        rollback_strategy: 'No external action is performed; onboarding information can be corrected through the Business Twin.',
        is_sample: true
      });

      // Race guard: a concurrent request can create the same onboarding
      // mission. Re-query oldest first; keep the winner, delete the rest.
      let missionMatches;
      try {
        missionMatches = await base44.entities.Mission.filter({
          business_profile_id: profile.id,
          name: 'Complete onboarding',
        }, 'created_date', 100);
      } catch (e) {
        return Response.json({ error: 'Temporary error, please retry' }, { status: 503 });
      }
      if (missionMatches?.length > 1) {
        missionMatches.sort((a, b) => {
          const ca = new Date(a.created_date).getTime();
          const cb = new Date(b.created_date).getTime();
          if (ca !== cb) return ca - cb;
          return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
        });
        const winner = missionMatches[0];
        for (const dup of missionMatches.slice(1)) {
          try {
            await base44.asServiceRole.entities.Mission.delete(dup.id);
          } catch (e) {
            const status = e?.status || e?.response?.status;
            if (status !== 404) throw e;
          }
        }
        onboardingMission = winner;
      }
    }

    if (!reused) {
      await base44.asServiceRole.entities.AuditLog.create({
        business_profile_id: profile.id,
        mission_id: onboardingMission.id,
        actor: user.email || user.id,
        action: 'business_twin_created',
        tool: 'setup_business_twin',
        input_summary: `Business Twin created for ${businessName} with onboarding mission`,
        result: 'completed',
        external_id: profile.id,
      }).catch(() => {});
    }

    return Response.json({
      ok: true,
      profile,
      reused,
      trust_profiles_created: trustProfilesCreated,
      onboarding_mission: onboardingMission,
    });
  } catch (error) {
    console.error('setupBusinessTwin error', error);
    return Response.json({ error: error.message || 'Could not create Business Twin.' }, { status: error?.status || 500 });
  }
}
