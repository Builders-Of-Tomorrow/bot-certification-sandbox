import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

/**
 * requestAccountDeletion — records an authenticated user's request to delete
 * their account and emails them a confirmation.
 *
 * This is a REQUEST flow, not an irreversible deletion. The Base44 SDK exposes
 * no self-service account deletion/deactivation method, so this function does
 * NOT remove the user, their auth identity, or any data. It:
 *   1. Authenticates the caller (base44.auth.me()).
 *   2. Verifies the supplied email matches the authenticated session user.
 *   3. Sends a confirmation email to the user's registered address.
 *
 * The email is the durable record of the request. An admin processes the
 * actual removal from the dashboard (Users -> Remove User).
 */
// Clone-only certification quarantine. Request fields cannot enable external writes.
const QUARANTINE_EXTERNAL_WRITES = true;

export default async function(req: Request): Promise<Response> {
  if (QUARANTINE_EXTERNAL_WRITES) {
    return Response.json({ error: "External actions are disabled in the certification sandbox.", code: "SANDBOX_EXTERNAL_ACTION_BLOCKED" }, { status: 423 });
  }
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const email = body?.email;
    if (!email || email !== user.email) {
      return Response.json({ error: 'Email does not match the authenticated session.' }, { status: 400 });
    }

    await base44.asServiceRole.integrations.Core.SendEmail({
      to: user.email,
      subject: 'Account deletion request received',
      body:
        'We received your request to delete your BOT account.\n\n' +
        'Email: ' + user.email + '\n\n' +
        'No data has been removed yet. Your request has been recorded and will be ' +
        'processed by our team. You will be signed out of this session.\n\n' +
        'If you did not make this request, please contact support.\n\n' +
        '— Builder of Tomorrow',
    });

    return Response.json({ success: true, message: 'Account deletion request submitted.' });
  } catch (error: any) {
    return Response.json(
      { error: error?.message || 'Failed to submit account deletion request.' },
      { status: 500 }
    );
  }
}