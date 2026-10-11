import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role === 'sales_closer') return Response.json({ error: 'Sales Closers cannot manage client launches.' }, { status: 403 });

    const body = await req.json();
    const { business_profile_id, launch_id } = body;

    if (!business_profile_id || !launch_id) {
      return Response.json({ error: 'business_profile_id and launch_id are required' }, { status: 400 });
    }

    // Validate workspace ownership.
    let profile;
    try {
      profile = await base44.entities.BusinessProfile.get(business_profile_id);
    } catch (_e) {
      return Response.json({ error: 'Client workspace not found or not authorized' }, { status: 404 });
    }
    if (!profile) {
      return Response.json({ error: 'Client workspace not found or not authorized' }, { status: 404 });
    }

    // Validate launch belongs to this workspace.
    let launch;
    try {
      launch = await base44.asServiceRole.entities.ClientLaunch.get(launch_id);
    } catch (_e) {
      return Response.json({ error: 'Launch not found' }, { status: 404 });
    }
    if (!launch || launch.business_profile_id !== business_profile_id) {
      return Response.json({ error: 'Launch does not belong to this workspace' }, { status: 403 });
    }

    const owner_user_id = profile.created_by_id || user.id;

    // Idempotency: if any template tasks already exist for this launch, do nothing.
    const existing = await base44.asServiceRole.entities.LaunchTask.filter(
      { launch_id, is_template: true },
      'order',
      50
    );
    if (existing && existing.length > 0) {
      return Response.json({ created: 0, message: 'Template already applied', tasks: existing });
    }

    // Build a small starting template tailored to the first promised outcome.
    const firstOutcome = launch.first_outcome || 'the first promised business outcome';
    const templateTasks = [
      {
        title: 'Confirm scope and deliverables',
        description: 'Review the sold package and confirm deliverables with the client.',
        status: 'not_started',
        required_access: '',
        next_action: 'Schedule kickoff call with client',
      },
      {
        title: 'Collect client access and information',
        description: 'Gather all required account access and business information from the client.',
        status: 'not_started',
        required_access: 'Only the accounts and business details confirmed for this outcome',
        next_action: 'Confirm which accounts the client actually uses and who can authorize each one',
      },
      {
        title: 'Connect confirmed accounts',
        description: 'Connect only accounts the client confirms are needed for the first outcome. Record unsupported services as manual requirements.',
        status: 'not_started',
        required_access: 'List of approved accounts and the person authorized to connect each',
        next_action: 'Review the outcome with the client and identify the required connections',
      },
      {
        title: 'Configure BOT modules for first outcome',
        description: 'Set up the Business Twin, modules, and tracking needed to deliver the first promised outcome.',
        status: 'not_started',
        required_access: 'Business profile details, goals, KPIs',
        next_action: 'Complete Business Twin setup',
      },
      {
        title: `Verify first outcome: ${firstOutcome}`,
        description: `Confirm tracking is in place and the first promised outcome ("${firstOutcome}") is measurable. Mark as Passed only after verification is complete — not just when an account is connected.`,
        status: 'not_started',
        required_access: 'Baseline metrics for the outcome',
        next_action: 'Confirm baseline and target are recorded',
      },
    ];

    const created = await base44.asServiceRole.entities.LaunchTask.bulkCreate(
      templateTasks.map((t, i) => ({
        ...t,
        launch_id,
        business_profile_id,
        owner_user_id,
        order: i,
        is_template: true,
      }))
    );

    return Response.json({ created: created.length, tasks: created });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}