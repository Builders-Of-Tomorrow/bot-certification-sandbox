// Test DB CRUD helper — uses fetchWithAuth with X-Data-Env: dev header.
// The SDK's entity methods don't accept per-request headers, so we bypass
// them and call the REST API directly via fetchWithAuth for Test DB access.
import { base44 } from '@/api/base44Client';
import { appParams } from '@/lib/app-params';

const { appId } = appParams;
const BASE = `/api/apps/${appId}/entities`;

async function dbFetch(path, options = {}) {
  const { method = 'GET', body, headers = {} } = options;
  const init = {
    method,
    headers: {
      'X-Data-Env': 'dev',
      ...headers,
    },
  };
  if (body !== undefined) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  const response = await base44.fetchWithAuth(`${BASE}/${path}`, init);
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`Test DB ${method} ${path}: ${response.status} ${text}`);
  }
  if (method === 'DELETE') return null;
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

export const testDb = {
  get: (entity, id) => dbFetch(`${entity}/${id}`),
  filter: (entity, query, sort = '-created_date', limit = 100) => {
    const q = encodeURIComponent(JSON.stringify(query));
    return dbFetch(`${entity}?q=${q}&sort=${sort}&limit=${limit}`);
  },
  create: (entity, data) => dbFetch(entity, { method: 'POST', body: data }),
  bulkCreate: (entity, data) => dbFetch(`${entity}/bulk`, { method: 'POST', body: data }),
  update: (entity, id, data) => dbFetch(`${entity}/${id}`, { method: 'PUT', body: data }),
  delete: (entity, id) => dbFetch(`${entity}/${id}`, { method: 'DELETE' }),
  deleteMany: (entity, query) => dbFetch(entity, { method: 'DELETE', body: query }),
};