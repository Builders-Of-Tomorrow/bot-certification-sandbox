import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role === 'sales_closer') return Response.json({ error: 'Sales Closers cannot manage client launch tasks.' }, { status: 403 });

    const body = await req.json();
    const { action, business_profile_id, task_id, fields, order_updates } = body;

    if (!business_profile_id) {
      return Response.json({ error: 'business_profile_id is required' }, { status: 400 });
    }

    // Validate workspace ownership (RLS on BusinessProfile filters out
    // profiles the user doesn't own, so a denied read returns null → 404).
    let profile;
    try {
      profile = await base44.entities.BusinessProfile.get(business_profile_id);
    } catch (_e) {
      return Response.json({ error: 'Client workspace not found or not authorized' }, { status: 404 });
    }
    if (!profile) {
      return Response.json({ error: 'Client workspace not found or not authorized' }, { status: 404 });
    }

    const owner_user_id = profile.created_by_id || user.id;
    const editable = [
      'title', 'description', 'assigned_owner', 'status', 'due_date',
      'required_access', 'next_action', 'next_action_owner', 'notes',
      'waiting_dependency', 'blocked_reason'
    ];
    const cleanFields = (input) => Object.fromEntries(
      editable.filter((key) => Object.prototype.hasOwnProperty.call(input || {}, key))
        .map((key) => [key, input[key]])
    );
    const statuses = new Set([
      'not_started', 'waiting_on_client', 'in_progress',
      'ready_to_test', 'passed', 'blocked'
    ]);
    const validateFields = (input, previousStatus = null) => {
      if (!input.title || !String(input.title).trim()) return 'Title is required';
      if (!statuses.has(input.status)) return 'Invalid status';
      if (input.status === 'waiting_on_client' && !String(input.waiting_dependency || '').trim()) {
        return 'Waiting on Client requires a dependency';
      }
      if (input.status === 'blocked' && !String(input.blocked_reason || '').trim()) {
        return 'Blocked requires a reason';
      }
      // Passed transitions are checked against reviewed test records below.
      if (input.status === 'passed' && previousStatus !== 'passed' && !previousStatus) {
        return 'Create the task before marking it Passed';
      }
      return null;
    };

    // Helper: confirm a launch belongs to this workspace.
    const validateLaunch = async (launch_id) => {
      let launch;
      try {
        launch = await base44.asServiceRole.entities.ClientLaunch.get(launch_id);
      } catch (_e) {
        return null;
      }
      if (!launch || launch.business_profile_id !== business_profile_id) return null;
      return launch;
    };

    // Helper: confirm a task belongs to this workspace.
    const validateTask = async (id) => {
      let task;
      try {
        task = await base44.asServiceRole.entities.LaunchTask.get(id);
      } catch (_e) {
        return null;
      }
      if (!task || task.business_profile_id !== business_profile_id) return null;
      return task;
    };

    if (action === 'create') {
      if (!fields?.title || !fields?.launch_id) {
        return Response.json({ error: 'title and launch_id are required' }, { status: 400 });
      }
      const launch = await validateLaunch(fields.launch_id);
      if (!launch) {
        return Response.json({ error: 'Launch does not belong to this workspace' }, { status: 403 });
      }
      const details = { ...cleanFields(fields), status: fields.status || 'not_started' };
      const validation = validateFields(details);
      if (validation) return Response.json({ error: validation }, { status: 400 });
      // Auto-assign order to append to the end of the list.
      const existing = await base44.asServiceRole.entities.LaunchTask.filter(
        { launch_id: fields.launch_id },
        'order',
        100
      );
      const maxOrder = existing.reduce((max, t) => Math.max(max, t.order || 0), -1);
      const payload = {
        ...details,
        business_profile_id,
        owner_user_id,
        launch_id: fields.launch_id,
        order: maxOrder + 1,
      };
      const created = await base44.asServiceRole.entities.LaunchTask.create(payload);
      return Response.json(created);
    }

    if (action === 'update') {
      if (!task_id) return Response.json({ error: 'task_id is required' }, { status: 400 });
      const task = await validateTask(task_id);
      if (!task) {
        return Response.json({ error: 'Task does not belong to this workspace' }, { status: 403 });
      }
      const details = cleanFields(fields);
      const validation = validateFields({ ...task, ...details }, task.status);
      if (validation) return Response.json({ error: validation }, { status: 400 });
      if (details.status === 'passed' && task.status !== 'passed') {
        const attempts = await base44.asServiceRole.entities.LaunchTestResult.filter(
          { task_id, launch_id: task.launch_id, business_profile_id }, '-sequence', 1
        );
        const latest = attempts?.[0];
        if (!latest || latest.result !== 'passed' || !latest.reviewed_at || !(latest.evidence_link || latest.evidence_file_uri)) {
          return Response.json({ error: 'Latest task test must pass with evidence and admin review' }, { status: 400 });
        }
      }
      const updated = await base44.asServiceRole.entities.LaunchTask.update(task_id, details);
      return Response.json(updated);
    }

    if (action === 'delete') {
      if (!task_id) return Response.json({ error: 'task_id is required' }, { status: 400 });
      const task = await validateTask(task_id);
      if (!task) {
        return Response.json({ error: 'Task does not belong to this workspace' }, { status: 403 });
      }
      await base44.asServiceRole.entities.LaunchTask.delete(task_id);
      return Response.json({ deleted: true });
    }

    if (action === 'reorder') {
      if (!order_updates || !Array.isArray(order_updates)) {
        return Response.json({ error: 'order_updates array is required' }, { status: 400 });
      }
      for (const { id } of order_updates) {
        const task = await validateTask(id);
        if (!task) {
          return Response.json({ error: 'Task does not belong to this workspace' }, { status: 403 });
        }
      }
      await Promise.all(
        order_updates.map(({ id, order }) =>
          base44.asServiceRole.entities.LaunchTask.update(id, { order })
        )
      );
      return Response.json({ reordered: true });
    }

    return Response.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}