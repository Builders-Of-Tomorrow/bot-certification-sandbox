import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role === 'sales_closer') return Response.json({ error: 'Sales Closers cannot manage client launch testing.' }, { status: 403 });

    const body = await req.json();
    const { action, business_profile_id, result_id, fields } = body;
    if (!business_profile_id) return Response.json({ error: 'business_profile_id is required' }, { status: 400 });

    let profile;
    try { profile = await base44.entities.BusinessProfile.get(business_profile_id); }
    catch (_e) { return Response.json({ error: 'Client workspace not found or not authorized' }, { status: 404 }); }
    if (!profile) return Response.json({ error: 'Client workspace not found or not authorized' }, { status: 404 });

    const owner_user_id = profile.created_by_id || user.id;
    const actor = user.full_name || user.email || 'Unknown';

    const validateLaunch = async (launch_id) => {
      let launch;
      try { launch = await base44.asServiceRole.entities.ClientLaunch.get(launch_id); }
      catch (_e) { return null; }
      if (!launch || launch.business_profile_id !== business_profile_id) return null;
      return launch;
    };
    const validateTask = async (id) => {
      let t;
      try { t = await base44.asServiceRole.entities.LaunchTask.get(id); } catch (_e) { return null; }
      if (!t || t.business_profile_id !== business_profile_id) return null;
      return t;
    };
    const validateConnection = async (id) => {
      let c;
      try { c = await base44.asServiceRole.entities.LaunchConnection.get(id); } catch (_e) { return null; }
      if (!c || c.business_profile_id !== business_profile_id) return null;
      return c;
    };
    const validateResult = async (id) => {
      let r;
      try { r = await base44.asServiceRole.entities.LaunchTestResult.get(id); } catch (_e) { return null; }
      if (!r || r.business_profile_id !== business_profile_id) return null;
      return r;
    };

    const audit = async (actionLabel, resultRecord) => {
      try {
        await base44.asServiceRole.entities.AuditLog.create({
          action: actionLabel,
          business_profile_id,
          task_id: resultRecord.task_id || null,
          description: `Launch test "${resultRecord.what_was_tested}" — ${resultRecord.result} (seq ${resultRecord.sequence}).`,
          actor,
          event_at: new Date().toISOString(),
        });
      } catch (_e) { /* audit best-effort */ }
    };

    if (action === 'record') {
      const f = fields || {};
      if (!f.launch_id) return Response.json({ error: 'launch_id is required' }, { status: 400 });
      if (!String(f.what_was_tested || '').trim()) return Response.json({ error: 'what_was_tested is required' }, { status: 400 });
      const launch = await validateLaunch(f.launch_id);
      if (!launch) return Response.json({ error: 'Launch does not belong to this workspace' }, { status: 403 });
      let linkedTask = null;
      if (f.task_id) { linkedTask = await validateTask(f.task_id); if (!linkedTask || linkedTask.launch_id !== f.launch_id) return Response.json({ error: 'Task does not belong to this launch' }, { status: 403 }); }
      if (f.connection_id) { const c = await validateConnection(f.connection_id); if (!c || c.launch_id !== f.launch_id) return Response.json({ error: 'Connection does not belong to this launch' }, { status: 403 }); }
      if (f.checklist_id || f.step_id) {
        let checklist;
        try { checklist = await base44.asServiceRole.entities.LaunchTestChecklist.get(f.checklist_id); } catch (_e) { /* missing */ }
        if (!checklist || checklist.launch_id !== f.launch_id || checklist.business_profile_id !== business_profile_id ||
            !checklist.steps?.some(s => s.id === f.step_id)) {
          return Response.json({ error: 'Test step does not belong to this launch checklist' }, { status: 403 });
        }
      }
      let supersedes = null;
      if (f.supersedes_id) { supersedes = await validateResult(f.supersedes_id); if (!supersedes || supersedes.launch_id !== f.launch_id || supersedes.step_id !== (f.step_id || null)) return Response.json({ error: 'Retest must refer to this launch and step' }, { status: 403 }); }
      if (!['passed', 'failed', 'not_completed'].includes(f.result)) return Response.json({ error: 'Invalid result' }, { status: 400 });
      if (!String(f.expected_result || '').trim()) return Response.json({ error: 'Expected result is required' }, { status: 400 });
      if (f.result !== 'not_completed' && !String(f.actual_result || '').trim()) return Response.json({ error: 'Observed result is required' }, { status: 400 });
      if (f.result === 'passed' && !f.evidence_link && !f.evidence_file_uri) return Response.json({ error: 'Passed requires evidence' }, { status: 400 });

      // Sequence is a per-launch increment so the retest chain stays ordered.
      const existing = await base44.asServiceRole.entities.LaunchTestResult.filter(
        { launch_id: f.launch_id }, '-sequence', 100
      );
      const maxSeq = existing.reduce((m, r) => Math.max(m, r.sequence || 0), 0);

      const payload = {
        launch_id: f.launch_id,
        business_profile_id,
        owner_user_id,
        checklist_id: f.checklist_id || null,
        step_id: f.step_id || null,
        task_id: f.task_id || null,
        connection_id: f.connection_id || null,
        what_was_tested: f.what_was_tested,
        expected_result: f.expected_result || '',
        tested_at: new Date().toISOString(),
        tested_by: actor,
        result: f.result,
        actual_result: f.actual_result || '',
        evidence_file_uri: f.evidence_file_uri || null,
        evidence_file_name: f.evidence_file_name || null,
        evidence_link: f.evidence_link || null,
        issue_discovered: f.issue_discovered || '',
        next_action: f.next_action || '',
        supersedes_id: supersedes ? supersedes.id : null,
        sequence: maxSeq + 1,
      };
      const created = await base44.asServiceRole.entities.LaunchTestResult.create(payload);
      if (linkedTask && f.result === 'failed' && linkedTask.status === 'passed') {
        await base44.asServiceRole.entities.LaunchTask.update(linkedTask.id, { status: 'ready_to_test' });
      }
      await audit('launch_test_recorded', created);
      return Response.json(created);
    }

    if (action === 'review') {
      if (user.role !== 'admin') return Response.json({ error: 'Admin review required' }, { status: 403 });
      if (!result_id) return Response.json({ error: 'result_id is required' }, { status: 400 });
      const r = await validateResult(result_id);
      if (!r) return Response.json({ error: 'Result does not belong to this workspace' }, { status: 403 });
      if (r.result !== 'passed' || !(r.evidence_link || r.evidence_file_uri)) return Response.json({ error: 'Only passed results with evidence may be approved' }, { status: 400 });
      if (r.reviewed_at) return Response.json({ error: 'Result already reviewed' }, { status: 409 });
      const updated = await base44.asServiceRole.entities.LaunchTestResult.update(result_id, {
        reviewed_by: actor,
        reviewed_at: new Date().toISOString(),
      });
      await audit('launch_test_reviewed', updated);
      return Response.json(updated);
    }

    return Response.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}