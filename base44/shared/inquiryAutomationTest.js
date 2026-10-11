export async function runInquiryAutomationTest(client, body) {
  const user = await client.auth.me();
  if (!user || user.role !== 'admin') return { status: 403, body: { error: 'Administrator access is required.' } };
  const profileId = body?.business_profile_id;
  if (typeof profileId !== 'string' || !profileId) return { status: 400, body: { error: 'Choose a business workspace.' } };
  const profile = await client.entities.BusinessProfile.get(profileId);
  if (!profile || profile.id !== profileId) return { status: 404, body: { error: 'Workspace not found.' } };
  if (profile.automation_paused) return { status: 409, body: { error: 'Automation is paused for this workspace.' } };
  const runs = client.entities.AutomationTestRun;
  const tasks = client.entities.Task;
  const run = await runs.create({ business_profile_id: profileId, status: 'running', test_name: 'Sample inquiry → follow-up task', message: 'Creating a sample follow-up task.' });
  let taskId = '';
  try {
    const task = await tasks.create({
      business_profile_id: profileId,
      title: '[BOT TEST] Follow up on sample service inquiry',
      description: 'Internal test only. Sample inquiry: Please contact me about a service appointment. Automation test run: ' + run.id,
      status: 'todo', priority: 'medium', category: 'sales', source: 'bot', is_sample: true,
      due_date: new Date(Date.now() + 86400000).toISOString().slice(0, 10)
    });
    taskId = task.id;
    const saved = await tasks.get(taskId);
    if (!saved || saved.id !== taskId || saved.business_profile_id !== profileId || saved.is_sample !== true || saved.status !== 'todo') throw new Error('Saved task could not be verified.');
    const result = await runs.update(run.id, { status: 'passed', task_id: taskId, message: 'Sample follow-up task saved and read back successfully. No email or SMS sent.', finished_at: new Date().toISOString() });
    return { status: 200, body: { ok: true, run: { ...run, ...result, task_id: taskId, status: 'passed' } } };
  } catch {
    const message = taskId ? 'Task may exist, but verification did not finish. Inspect the task before starting another test.' : 'Task creation was not confirmed. Inspect run history before starting another test.';
    await runs.update(run.id, { status: 'failed', task_id: taskId, message, finished_at: new Date().toISOString() }).catch(() => {});
    return { status: 503, body: { error: message, run_id: run.id, task_id: taskId } };
  }
}
