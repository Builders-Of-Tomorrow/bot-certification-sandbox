import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

async function seedTemplateLaunchTasks(base44, businessProfileId, launch, ownerUserId) {
  if (!launch?.id) return;

  const existingTemplateTasks = await base44.asServiceRole.entities.LaunchTask.filter(
    { launch_id: launch.id, is_template: true },
    'order',
    50
  ).catch(() => []);
  if (existingTemplateTasks?.length) return;

  const configs = await base44.asServiceRole.entities.ClientConfiguration.filter(
    { business_profile_id: businessProfileId },
    '-updated_date',
    5
  ).catch(() => []);
  const config = configs?.[0] || null;

  let taskTemplates = [];
  if (config?.template_id) {
    const template = await base44.asServiceRole.entities.ClientTemplate
      .get(config.template_id)
      .catch(() => null);
    if (template?.status === 'approved' && Array.isArray(template.launch_task_templates)) {
      taskTemplates = template.launch_task_templates;
    }
  }

  // A launch must always get a safe starting checklist, even when the workspace
  // has no template_id yet (common in test/pilot workspaces). This mirrors the
  // manual "Apply Starting Template" behavior and keeps first-save seeding
  // idempotent while still preferring an approved template when one exists.
  if (!taskTemplates.length) {
    const firstOutcome = launch.first_outcome || 'the first promised business outcome';
    taskTemplates = [
      {
        title: 'Confirm scope and deliverables',
        description: 'Review the sold package and confirm deliverables with the client.',
        required_access: '',
        next_action: 'Schedule kickoff call with client',
      },
      {
        title: 'Collect client access and information',
        description: 'Gather all required account access and business information from the client.',
        required_access: 'Only the accounts and business details confirmed for this outcome',
        next_action: 'Confirm which accounts the client actually uses and who can authorize each one',
      },
      {
        title: 'Connect confirmed accounts',
        description: 'Connect only accounts the client confirms are needed for the first outcome. Record unsupported services as manual requirements.',
        required_access: 'List of approved accounts and the person authorized to connect each',
        next_action: 'Review the outcome with the client and identify the required connections',
      },
      {
        title: 'Configure BOT modules for first outcome',
        description: 'Set up the Business Twin, modules, and tracking needed to deliver the first promised outcome.',
        required_access: 'Business profile details, goals, KPIs',
        next_action: 'Complete Business Twin setup',
      },
      {
        title: `Verify first outcome: ${firstOutcome}`,
        description: `Confirm tracking is in place and the first promised outcome ("${firstOutcome}") is measurable. Mark as Passed only after verification is complete — not just when an account is connected.`,
        required_access: 'Baseline metrics for the outcome',
        next_action: 'Confirm baseline and target are recorded',
      },
    ];
  }

  await base44.asServiceRole.entities.LaunchTask.bulkCreate(
    taskTemplates.map((task, index) => ({
      launch_id: launch.id,
      business_profile_id: businessProfileId,
      owner_user_id: ownerUserId,
      title: String(task?.title || `Launch task ${index + 1}`),
      description: String(task?.description || ''),
      assigned_owner: '',
      status: 'not_started',
      due_date: null,
      required_access: String(task?.required_access || ''),
      next_action: String(task?.next_action || ''),
      next_action_owner: '',
      notes: '',
      waiting_dependency: '',
      blocked_reason: '',
      order: index,
      is_template: true,
    }))
  );
}

// Explicit allowlist of fields a caller may write through this endpoint. Any
// other field in the request body is ignored, so a caller cannot mass-assign
// privileged state (stage, owner_user_id, last_updated_by, ids, timestamps).
// agreed_price is handled separately because it is validated as a number.
const EDITABLE_FIELDS = [
  'client_name',
  'business_name',
  'package_name',
  'first_outcome',
  'target_launch_date',
  'blocker',
  'blocker_owner',
  'blocker_next_action',
];

// Pre-launch stages an owner may move between. 'live' is deliberately absent:
// it is set only by activateClientLaunch, after the launch gate passes, the
// configuration fingerprint matches, and live revalidation succeeds.
const OWNER_SETTABLE_STAGES = ['sale_won', 'client_launch', 'weekly_improvement'];

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role === 'sales_closer') return Response.json({ error: 'Sales Closers cannot manage client launches.' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const { business_profile_id, ...fields } = body;

    if (!business_profile_id) {
      return Response.json({ error: 'business_profile_id is required' }, { status: 400 });
    }

    // Validate that the caller owns this workspace (or is admin).
    // RLS on BusinessProfile filters out profiles the user doesn't own,
    // so a denied read returns null (or throws "not found") here → 404.
    let profile;
    try {
      profile = await base44.entities.BusinessProfile.get(business_profile_id);
    } catch (_e) {
      return Response.json({ error: 'Client workspace not found or not authorized' }, { status: 404 });
    }
    if (!profile) {
      return Response.json({ error: 'Client workspace not found or not authorized' }, { status: 404 });
    }

    // Use service role for the duplicate check and upsert so we find any
    // existing launch for this workspace regardless of who created it,
    // and so we can set owner_user_id to the workspace owner (not the caller).
    // Sort oldest-first so we always keep the earliest record and dedup any
    // duplicates created by a concurrent first-save race.
    const existing = await base44.asServiceRole.entities.ClientLaunch.filter(
      { business_profile_id },
      'created_date',
      10
    );

    // Launch stage is not a general editable field: this endpoint can only move a
    // launch between pre-launch stages. 'live' is reachable exclusively through
    // activateClientLaunch, which requires a passing launch gate.
    const requestedStage = fields.stage === undefined || fields.stage === null
      ? ''
      : String(fields.stage).trim();
    // Echoing the record's current stage is a no-op and is always allowed, so an
    // edit form that round-trips an already-live launch keeps working. Changing
    // the stage TO 'live' is refused: that transition belongs to activateClientLaunch.
    const currentStage = existing && existing.length > 0 ? String(existing[0].stage || '') : '';
    const stageChange = requestedStage && requestedStage !== currentStage ? requestedStage : '';
    if (stageChange && !OWNER_SETTABLE_STAGES.includes(stageChange)) {
      return Response.json({
        error: stageChange === 'live'
          ? "Launch stage 'live' is set only by activateClientLaunch after the launch gate passes."
          : `Launch stage must be one of: ${OWNER_SETTABLE_STAGES.join(', ')}.`,
      }, { status: 403 });
    }

    // Build the payload from the allowlist only — never from the raw body.
    const payload: any = {
      business_profile_id,
      owner_user_id: profile.created_by_id || user.id,
      last_updated_by: user.full_name || user.email || 'Unknown',
    };
    for (const key of EDITABLE_FIELDS) {
      if (fields[key] !== undefined) payload[key] = fields[key];
    }
    if (fields.agreed_price !== undefined) {
      const rawPrice = fields.agreed_price;
      if (rawPrice === '' || rawPrice === null) {
        payload.agreed_price = null;
      } else {
        const price = Number(rawPrice);
        if (!Number.isFinite(price)) {
          return Response.json({ error: 'agreed_price must be a number' }, { status: 400 });
        }
        payload.agreed_price = price;
      }
    }
    if (stageChange) payload.stage = stageChange;

    if (existing && existing.length >= 1) {
      // Update the oldest record; delete any race-created duplicates.
      const updated = await base44.asServiceRole.entities.ClientLaunch.update(existing[0].id, payload);
      for (let i = 1; i < existing.length; i++) {
        try { await base44.asServiceRole.entities.ClientLaunch.delete(existing[i].id); } catch (_e) { /* concurrent dedup may have already deleted */ }
      }
      await seedTemplateLaunchTasks(base44, business_profile_id, updated, profile.created_by_id || user.id);
      return Response.json(updated);
    }

    // No existing record — create one. stage is required by the schema and is
    // never caller-supplied as 'live', so a new launch starts pre-launch.
    const created = await base44.asServiceRole.entities.ClientLaunch.create({
      ...payload,
      stage: payload.stage || 'sale_won',
    });

    // Race safeguard: a concurrent first-save may have also created a record.
    // Re-check and dedup if so, keeping the oldest and applying this payload to it.
    const recheck = await base44.asServiceRole.entities.ClientLaunch.filter(
      { business_profile_id },
      'created_date',
      10
    );
    if (recheck && recheck.length > 1) {
      const kept = await base44.asServiceRole.entities.ClientLaunch.update(recheck[0].id, payload);
      for (let i = 1; i < recheck.length; i++) {
        try { await base44.asServiceRole.entities.ClientLaunch.delete(recheck[i].id); } catch (_e) { /* concurrent dedup may have already deleted */ }
      }
      await seedTemplateLaunchTasks(base44, business_profile_id, kept, profile.created_by_id || user.id);
      return Response.json(kept);
    }

    await seedTemplateLaunchTasks(base44, business_profile_id, created, profile.created_by_id || user.id);
    return Response.json(created);
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}