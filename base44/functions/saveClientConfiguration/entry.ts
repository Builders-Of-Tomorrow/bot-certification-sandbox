import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { assertOwner } from '../../shared/fieldSecurity.js';
import { adoptLegacyTemplateBaseline } from '../../shared/templateBaselineMigration.js';

// Authoritative module rules — mirrored from src/lib/clientFactory.js.
// Keep in sync. Recovery/audit/approvals are BOT's permanent safety layer and
// are never removed by configuration; they stay reachable via the Safety Center.
const MODULE_IDS = [
  "executive", "dashboard", "pipeline", "money_desk", "opportunity_radar", "missions",
  "tasks", "trust", "proof", "weekly_report", "business_twin", "approvals",
];
const REQUIRED_CORE_MODULE_IDS = ["executive", "dashboard", "business_twin"];
const MODULE_DEPENDENCIES: Record<string, string[]> = {
  missions: ["approvals", "trust", "proof"],
};

function validateGraph(enabled: string[]): string[] {
  const errors: string[] = [];
  const set = new Set(enabled);
  for (const core of REQUIRED_CORE_MODULE_IDS) {
    if (!set.has(core)) errors.push(`Core module "${core}" must be enabled.`);
  }
  for (const [parent, deps] of Object.entries(MODULE_DEPENDENCIES)) {
    if (set.has(parent)) {
      for (const dep of deps) if (!set.has(dep)) errors.push(`Module "${parent}" requires "${dep}".`);
    }
  }
  return errors;
}

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    // Sales Closers cannot create or modify client configurations.
    if (user.role === 'sales_closer') return Response.json({ error: 'Sales Closers cannot manage client configurations.' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    if (body.intent === 'adopt_template_baseline') {
      return Response.json(await adoptLegacyTemplateBaseline(base44, user, body));
    }
    const configurationId = String(body.configuration_id || '').trim();
    const idempotencyKey = String(body.idempotency_key || '').trim().slice(0, 100);
    // Reject unknown module IDs explicitly — dropping them silently would
    // let a malformed payload pass through without feedback.
    if (Array.isArray(body.enabled_modules)) {
      const unknown = body.enabled_modules.filter((id: string) => !MODULE_IDS.includes(id));
      if (unknown.length) {
        return Response.json(
          { error: `Unknown module ID(s): ${unknown.join(', ')}` },
          { status: 400 }
        );
      }
    }
    const enabledModules = Array.isArray(body.enabled_modules)
      ? body.enabled_modules.filter((id: string) => MODULE_IDS.includes(id))
      : [];

    // Server-side dependency enforcement — rejects invalid graphs even if a
    // UI bug submitted one (e.g. missions=true, approvals=false).
    const graphErrors = validateGraph(enabledModules);
    if (graphErrors.length) {
      return Response.json(
        { error: 'Invalid module configuration: ' + graphErrors.join(' '), graphErrors },
        { status: 400 }
      );
    }

    const businessName = String(body.business_name || '').trim();
    if (!businessName) return Response.json({ error: 'Business name is required.' }, { status: 400 });

    const payload = {
      owner_user_id: user.id,
      business_name: businessName.slice(0, 200),
      industry: String(body.industry || '').slice(0, 200),
      vertical_pack: String(body.vertical_pack || 'general'),
      primary_bottleneck: String(body.primary_bottleneck || '').slice(0, 500),
      primary_goal: String(body.primary_goal || '').slice(0, 200),
      website_required: body.website_required === true,
      enabled_modules: enabledModules,
      brand_name: String(body.brand_name || '').slice(0, 200) || businessName,
      brand_logo_url: String(body.brand_logo_url || '').slice(0, 1000),
      brand_primary_color: String(body.brand_primary_color || '').slice(0, 50),
      brand_secondary_color: String(body.brand_secondary_color || '').slice(0, 50),
      brand_accent_color: String(body.brand_accent_color || '').slice(0, 50),
      brand_voice: String(body.brand_voice || '').slice(0, 500),
      setup_status: String(body.setup_status || 'configuring'),
      onboarding_step: Number.isFinite(Number(body.onboarding_step)) ? Number(body.onboarding_step) : 1,
      launch_status: String(body.launch_status || 'not_started'),
      configuration_version: String(body.configuration_version || '1.1'),
      created_from_template: body.created_from_template !== false,
      template_id: String(body.template_id || ''),
      template_version: String(body.template_version || ''),
      template_content_hash: String(body.template_content_hash || ''),
      business_profile_id: body.business_profile_id ? String(body.business_profile_id) : '',
    };

    let configuration = null;
    if (configurationId) {
      // Re-check ownership + existence before reusing a stored configuration ID.
      try {
        configuration = await base44.entities.ClientConfiguration.get(configurationId);
      } catch (e) {
        const status = e?.status || e?.response?.status;
        if (status === 404) {
          return Response.json({ error: 'Configuration not found or not authorized.' }, { status: 404 });
        } else {
          return Response.json({ error: 'Could not verify existing configuration.' }, { status: 502 });
        }
      }
      if (configuration && configuration.owner_user_id !== user.id && user.role !== 'admin') {
        return Response.json({ error: 'Configuration ownership mismatch.' }, { status: 403 });
      }
    }

    // Idempotency: if no explicit configuration ID was reused, look up an
    // existing configuration by the wizard's stable idempotency key + owner.
    // A retry/refresh after a lost response reuses the same record instead of
    // creating a duplicate client configuration.
    if (!configuration && idempotencyKey) {
      try {
        const matches = await base44.entities.ClientConfiguration.filter(
          { wizard_idempotency_key: idempotencyKey, owner_user_id: user.id },
          'created_date',
          1
        );
        if (matches?.length) {
          configuration = matches[0];
          if (configuration.owner_user_id !== user.id || configuration.wizard_idempotency_key !== idempotencyKey) {
            return Response.json({ error: 'Configuration ownership or retry key mismatch.' }, { status: 403 });
          }
        }
      } catch (e) {
        return Response.json({ error: 'Temporary error, please retry' }, { status: 503 });
      }
    }

    // A completed wizard clears its browser retry key. A later visit must not
    // create a second foundation for the same owner and exact business name.
    // Refuse rather than silently overwriting or merging an existing business.
    if (!configuration) {
      let matches;
      try {
        matches = await base44.entities.ClientConfiguration.filter(
          { owner_user_id: user.id, business_name: payload.business_name },
          'created_date',
          1
        );
      } catch {
        return Response.json({ error: 'Could not verify existing businesses. Please retry.' }, { status: 503 });
      }
      if (matches?.length) {
        return Response.json({
          error: 'A configuration for this business already exists. Open your existing workspace or resume its setup instead of creating another.',
          code: 'BUSINESS_ALREADY_EXISTS',
        }, { status: 409 });
      }
    }

    // Saving an existing configuration must not silently transfer its owner
    // to the account making an administrative change.
    if (configuration && !configuration.owner_user_id) {
      return Response.json({ error: 'Configuration owner could not be verified.' }, { status: 409 });
    }
    if (configuration) payload.owner_user_id = configuration.owner_user_id;

    // Entity writes are now server-mediated. Validate every protected value
    // before using service role; submitted ownership is never authoritative.
    const statuses = ['draft', 'configuring', 'ready_for_review', 'complete'];
    const launchStatuses = ['not_started', 'testing', 'blocked', 'ready', 'launched'];
    const priorStatus = configuration?.setup_status || 'draft';
    const requestedStatus = body.setup_status === undefined ? (configuration?.setup_status || 'configuring') : String(body.setup_status);
    if (!statuses.includes(priorStatus) || !statuses.includes(requestedStatus)) {
      return Response.json({ error: 'Invalid setup status.' }, { status: 400 });
    }
    const requestedLaunch = body.launch_status === undefined ? (configuration?.launch_status || 'not_started') : String(body.launch_status);
    if (!launchStatuses.includes(requestedLaunch)) return Response.json({ error: 'Invalid launch status.' }, { status: 400 });
    const requestedStep = body.onboarding_step === undefined ? (configuration?.onboarding_step || 1) : Number(body.onboarding_step);
    if (!Number.isInteger(requestedStep) || requestedStep < 1 || requestedStep > 7) {
      return Response.json({ error: 'Invalid onboarding step.' }, { status: 400 });
    }
    if (user.role !== 'admin') {
      if (requestedLaunch !== (configuration?.launch_status || 'not_started')) {
        return Response.json({ error: 'Launch state is administrator-controlled.' }, { status: 403 });
      }
      if (requestedStatus === 'complete' && priorStatus !== 'complete') {
        return Response.json({ error: 'Final completion requires administrator review.' }, { status: 403 });
      }
      for (const key of ['template_id', 'template_version', 'template_content_hash']) {
        if (body[key] !== undefined && String(body[key]) !== String(configuration?.[key] || '')) {
          return Response.json({ error: 'Template provenance is administrator-controlled.' }, { status: 403 });
        }
        payload[key] = configuration?.[key] || '';
      }
      // The ordinary wizard's default template flag/version are not evidence
      // that an approved template was used. Preserve verified stored values.
      payload.created_from_template = configuration?.created_from_template === true;
      payload.configuration_version = configuration?.configuration_version || '1.1';
      payload.setup_status = statuses.indexOf(requestedStatus) < statuses.indexOf(priorStatus) ? priorStatus : requestedStatus;
    } else {
      payload.setup_status = requestedStatus;
    }
    payload.launch_status = requestedLaunch;
    payload.onboarding_step = ['ready_for_review', 'complete'].includes(payload.setup_status) ? 7 : requestedStep;

    // A caller-controlled Business Twin ID is NOT evidence of access. Always
    // read as the logged-in user and verify ownership before linking it to a
    // configuration, even if a future RLS change exposes a foreign profile.
    const requestedProfileId = String(body.business_profile_id || configuration?.business_profile_id || '').trim();
    if (requestedProfileId) {
      if (!configuration) {
        return Response.json({ error: 'Save the client configuration before linking a Business Twin.' }, { status: 409 });
      }
      let linkedProfile;
      try {
        linkedProfile = await base44.entities.BusinessProfile.get(requestedProfileId);
      } catch (e) {
        const status = e?.status || e?.response?.status;
        return Response.json({ error: 'Linked Business Twin could not be verified.' }, { status: status === 404 ? 404 : 503 });
      }
      assertOwner(user, linkedProfile, 'BusinessProfile');
      if (linkedProfile.created_by_id !== configuration.owner_user_id || linkedProfile.client_configuration_id !== configuration.id) {
        return Response.json({ error: 'Business Twin belongs to a different configuration.' }, { status: 403 });
      }
      if (configuration.business_profile_id && configuration.business_profile_id !== requestedProfileId) {
        return Response.json({ error: 'Configuration is already linked to another Business Twin.' }, { status: 409 });
      }
    }

    if (requestedProfileId) payload.business_profile_id = requestedProfileId;

    // Preserve an existing business_profile_id when the caller (e.g. the
    // wizard's first save) does not send one, so a retry never unlinks an
    // already-created Business Twin — which would cause setupBusinessTwin to
    // create a duplicate profile.
    if (configuration && !body.business_profile_id && configuration.business_profile_id) {
      payload.business_profile_id = configuration.business_profile_id;
    }

    if (['ready_for_review', 'complete'].includes(payload.setup_status) && !requestedProfileId) {
      return Response.json({ error: 'A verified Business Twin is required before review or completion.' }, { status: 409 });
    }

    if (configuration) {
      configuration = await base44.asServiceRole.entities.ClientConfiguration.update(configuration.id, payload);
    } else {
      if (idempotencyKey) payload.wizard_idempotency_key = idempotencyKey;
      configuration = await base44.asServiceRole.entities.ClientConfiguration.create(payload);
      // Race guard: two simultaneous requests sharing the same idempotency key +
      // owner can both reach the create branch. After creating, re-query oldest
      // first; if ours is not the winner, delete ours (admin-only delete) and
      // return the winner as-is. On re-query error, return 503 and delete nothing.
      if (idempotencyKey) {
        let raceMatches;
        try {
          raceMatches = await base44.entities.ClientConfiguration.filter(
            { wizard_idempotency_key: idempotencyKey, owner_user_id: user.id },
            'created_date',
            100
          );
        } catch (e) {
          return Response.json({ error: 'Temporary error, please retry' }, { status: 503 });
        }
        if (raceMatches?.length > 1) {
          // SDK sorts by created_date ascending only; apply id as a deterministic
          // client-side tiebreaker so the winner is fully ordered.
          raceMatches.sort((a, b) => {
            const ca = new Date(a.created_date).getTime();
            const cb = new Date(b.created_date).getTime();
            if (ca !== cb) return ca - cb;
            return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
          });
          const winner = raceMatches[0];
          if (winner.id !== configuration.id) {
            await base44.asServiceRole.entities.ClientConfiguration.delete(configuration.id);
            configuration = winner;
          }
        }
      }
    }

    return Response.json({ ok: true, configuration });
  } catch (error) {
    console.error('saveClientConfiguration error', error);
    return Response.json({ error: error.message || 'Could not save client configuration.' }, { status: error?.status || 500 });
  }
}
