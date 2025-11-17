import { appConfig } from '../../config/app.config';

const { cerbosAdmin } = appConfig;

function getBaseUrl(): string {
  if (!cerbosAdmin.baseUrl) {
    throw new Error('Cerbos Admin API baseUrl is not configured');
  }
  return cerbosAdmin.baseUrl.replace(/\/$/, '');
}

function getAuthHeader(): string {
  const user = cerbosAdmin.username;
  const pass = cerbosAdmin.password;
  if (!user || !pass) {
    throw new Error('Cerbos Admin API credentials are not configured');
  }
  const token = Buffer.from(`${user}:${pass}`).toString('base64');
  return `Basic ${token}`;
}

async function adminRequest(path: string, body: any): Promise<void> {
  const res = await fetch(`${getBaseUrl()}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: getAuthHeader(),
    },
    body: JSON.stringify(body),
  } as any);

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Cerbos Admin API ${res.status}: ${text}`);
  }
}

// Add or update policies in the Cerbos store
export async function addOrUpdatePolicies(policies: any[]): Promise<void> {
  if (!policies.length) return;
  await adminRequest('/admin/policy', { policies });
}

// Add or update JSON schemas in the Cerbos store
// Cerbos Admin API expects `definition` as base64-encoded JSON (bytes field).
// We store `definition` as a JSON object in our DB and encode it here.
export async function addOrUpdateSchemas(schemas: any[]): Promise<void> {
  if (!schemas.length) return;

  const payload = schemas.map((s) => {
    if (!s || typeof s !== 'object') {
      return s;
    }

    // If definition is already a string, assume caller pre-encoded it.
    if (typeof (s as any).definition === 'string') {
      return s;
    }

    const jsonDef = JSON.stringify((s as any).definition ?? {});
    return {
      ...s,
      definition: Buffer.from(jsonDef).toString('base64'),
    };
  });

  await adminRequest('/admin/schema', { schemas: payload });
}

