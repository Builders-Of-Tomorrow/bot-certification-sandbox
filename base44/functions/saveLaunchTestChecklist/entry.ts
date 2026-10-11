import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role === 'sales_closer') return Response.json({ error: 'Sales Closers cannot manage client launch testing.' }, { status: 403 });

    const body = await req.json();
    const { action, business_profile_id, checklist_id, fields } = body;
    if (!business_profile_id) return Response.json({ error: 'business_profile_id is required' }, { status: 400 });

    let profile;
    try { profile = await base44.entities.BusinessProfile.get(business_profile_id); }
    catch (_e) { return Response.json({ error: 'Client workspace not found or not authorized' }, { status: 404 }); }
    if (!profile) return Response.json({ error: 'Client workspace not found or not authorized' }, { status: 404 });

    const owner_user_id = profile.created_by_id || user.id;

    const validateLaunch = async (launch_id) => {
      let launch;
      try { launch = await base44.asServiceRole.entities.ClientLaunch.get(launch_id); }
      catch (_e) { return null; }
      if (!launch || launch.business_profile_id !== business_profile_id) return null;
      return launch;
    };

    const editable = ['title', 'outcome_being_tested', 'steps', 'launch_id'];

    if (action === 'upsert') {
      if (!fields?.launch_id || !String(fields?.title || '').trim()) {
        return Response.json({ error: 'launch_id and title are required' }, { status: 400 });
      }
      const launch = await validateLaunch(fields.launch_id);
      if (!launch) return Response.json({ error: 'Launch does not belong to this workspace' }, { status: 403 });
      if (!Array.isArray(fields.steps) || !fields.steps.length ||
          fields.steps.some(s => !s.id || !String(s.label || '').trim() || (s.required && !String(s.expected_result || '').trim())) ||
          new Set(fields.steps.map(s => s.id)).size !== fields.steps.length) {
        return Response.json({ error: 'Provide unique steps and expected results for required steps' }, { status: 400 });
      }
      const clean = Object.fromEntries(
        editable.filter((k) => Object.prototype.hasOwnProperty.call(fields, k)).map((k) => [k, fields[k]])
      );
      const payload = { ...clean, business_profile_id, owner_user_id };

      if (checklist_id) {
        let existing;
        try { existing = await base44.asServiceRole.entities.LaunchTestChecklist.get(checklist_id); }
        catch (_e) { return Response.json({ error: 'Checklist not found' }, { status: 404 }); }
        if (!existing || existing.business_profile_id !== business_profile_id || existing.launch_id !== fields.launch_id) {
          return Response.json({ error: 'Checklist does not belong to this workspace' }, { status: 403 });
        }
        return Response.json(await base44.asServiceRole.entities.LaunchTestChecklist.update(checklist_id, payload));
      }

      // One checklist per launch — upsert the oldest if one already exists.
      const existingList = await base44.asServiceRole.entities.LaunchTestChecklist.filter(
        { launch_id: fields.launch_id }, 'created_date', 10
      );
      if (existingList && existingList.length >= 1) {
        return Response.json(await base44.asServiceRole.entities.LaunchTestChecklist.update(existingList[0].id, payload));
      }
      return Response.json(await base44.asServiceRole.entities.LaunchTestChecklist.create(payload));
    }

    if (action === 'delete') {
      if (!checklist_id) return Response.json({ error: 'checklist_id is required' }, { status: 400 });
      let existing;
      try { existing = await base44.asServiceRole.entities.LaunchTestChecklist.get(checklist_id); }
      catch (_e) { return Response.json({ error: 'Checklist not found' }, { status: 404 }); }
      if (!existing || existing.business_profile_id !== business_profile_id) {
        return Response.json({ error: 'Checklist does not belong to this workspace' }, { status: 403 });
      }
      await base44.asServiceRole.entities.LaunchTestChecklist.delete(checklist_id);
      return Response.json({ deleted: true });
    }

    return Response.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}