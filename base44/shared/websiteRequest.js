// Public intake accepts only a new quote request. It never changes leads or payments.
export async function receiveRequest(req, records, now = Date.now()) {
  if (req.method !== 'POST') return Response.json({ error: 'Method not allowed.' }, { status: 405 });
  const raw = await req.text();
  if (raw.length > 14000) return Response.json({ error: 'Request is too long.' }, { status: 413 });
  let body;
  try { body = JSON.parse(raw); } catch { return Response.json({ error: 'Invalid request.' }, { status: 400 }); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return Response.json({ error: 'Invalid request.' }, { status: 400 });
  if (body.company_url) return Response.json({ ok: true });
  const limits = { submission_id: 80, contact_name: 160, business_name: 200, email: 254, phone: 40, industry: 120, location: 200, website: 400, package_interest: 200, needs: 4000, goals: 2000 };
  const data = {};
  for (const [key, limit] of Object.entries(limits)) {
    if (body[key] != null && typeof body[key] !== 'string') return Response.json({ error: 'Please check your form fields.' }, { status: 400 });
    data[key] = (body[key] || '').trim();
    if (data[key].length > limit) return Response.json({ error: 'Please shorten your form responses.' }, { status: 400 });
  }
  data.email = data.email.toLowerCase();
  if (!/^[a-zA-Z0-9-]{16,80}$/.test(data.submission_id) || !data.contact_name || !data.business_name || !data.needs || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(data.email) || body.contact_consent !== true) {
    return Response.json({ error: 'Add your name, business, valid email, business needs, and permission to contact you.' }, { status: 400 });
  }
  const previous = await records.filter({ submission_id: data.submission_id }, '-created_date', 1);
  if (previous.length) return Response.json({ ok: true });
  // Sequential burst protection; filter/create are not an atomic distributed quota.
  const aggregate = await records.filter({}, '-created_date', 100);
  if (aggregate.length >= 100 && aggregate.every(item => Date.parse(item.created_date) > now - 3600000)) return Response.json({ error: 'Please try again later.' }, { status: 429 });
  const recent = await records.filter({ email: data.email }, '-created_date', 5);
  if (recent.length >= 5 && recent.every(item => Date.parse(item.created_date) > now - 3600000)) {
    return Response.json({ error: 'Several requests have already been received. Please try again later.' }, { status: 429 });
  }
  await records.create({ ...data, status: 'new', source: 'website_request', review_notes: '' });
  return Response.json({ ok: true });
}
