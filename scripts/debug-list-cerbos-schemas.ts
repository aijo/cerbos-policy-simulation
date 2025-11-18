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

  const res = await fetch(`${baseUrl}/admin/schemas`, {
    method: 'GET',
    headers: {
      Authorization: `Basic ${auth}`,
    },
  } as any);

  if (!res.ok) {
    const text = await res.text();
    console.error('GET /admin/schemas failed:', res.status, text);
    process.exit(1);
  }

  const json = await res.json();
  console.log('Schemas in Cerbos store:');
  console.log(JSON.stringify(json, null, 2));
}

main().catch((err) => {
  console.error('Error calling /admin/schemas:', err);
  process.exit(1);
});

