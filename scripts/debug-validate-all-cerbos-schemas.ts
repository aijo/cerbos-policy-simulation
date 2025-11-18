import 'dotenv/config';
import { appConfig } from '../config/app.config';

async function main() {
  const { cerbosAdmin } = appConfig;
  const baseUrl = cerbosAdmin.baseUrl?.replace(/\/$/, '');
  if (!baseUrl) {
    console.error('cerbosAdmin.baseUrl is not configured');
    process.exit(1);
  }

  const user = cerbosAdmin.username;
  const pass = cerbosAdmin.password;
  if (!user || !pass) {
    console.error('cerbosAdmin credentials are not configured');
    process.exit(1);
  }

  const auth = Buffer.from(`${user}:${pass}`).toString('base64');

  // 1) List all schema IDs
  const listRes = await fetch(`${baseUrl}/admin/schemas`, {
    method: 'GET',
    headers: { Authorization: `Basic ${auth}` },
  } as any);

  if (!listRes.ok) {
    const text = await listRes.text();
    console.error('GET /admin/schemas failed:', listRes.status, text);
    process.exit(1);
  }

  const listJson = (await listRes.json()) as { schemaIds?: string[] };
  const ids = listJson.schemaIds ?? [];

  console.log('Found schema IDs:', ids);

  // 2) Try to fetch each schema definition
  for (const id of ids) {
    const url = `${baseUrl}/admin/schema?id=${encodeURIComponent(id)}`;
    const res = await fetch(url, {
      method: 'GET',
      headers: { Authorization: `Basic ${auth}` },
    } as any);

    if (!res.ok) {
      const text = await res.text();
      console.error(`GET /admin/schema?id=${id} FAILED:`, res.status, text);
      continue;
    }

    const json: any = await res.json();
    console.log(`Schema ${id} loaded OK. Raw response:`, JSON.stringify(json));
  }
}

main().catch((err) => {
  console.error('Error validating schemas via Admin API:', err);
  process.exit(1);
});

