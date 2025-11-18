/*
 * One-off script: ensure Cerbos has all JSON schemas from cerbos/policies/_schemas
 * registered under IDs that match the filenames.
 *
 * This bypasses the application DB and talks directly to the Cerbos Admin API,
 * so even if the policy management DB got out of sync, Cerbos will still have
 * the correct schemas (e.g. cerbos:///principal_attributes_schema.json).
 *
 * Usage (from repo root, with CERBOS_ADMIN_URL / CERBOS_ADMIN_USER / CERBOS_ADMIN_PASS set):
 *   npx ts-node scripts/seed-schemas-from-files.ts
 */

import fs from 'fs';
import path from 'path';
import 'dotenv/config';
import { addOrUpdateSchemas } from '../src/services/cerbosAdmin.client';

async function main() {
  const schemasDir = path.resolve(__dirname, '../cerbos/policies/_schemas');
  const files = fs.readdirSync(schemasDir).filter((f) => f.endsWith('.json'));

  if (!files.length) {
    console.log('[seed-schemas] No .json schema files found in', schemasDir);
    return;
  }

  console.log('[seed-schemas] Seeding schemas from:', schemasDir);

  const payload = files.map((file) => {
    const fullPath = path.join(schemasDir, file);
    const raw = fs.readFileSync(fullPath, 'utf8');
    const def = JSON.parse(raw);
    const id = `cerbos:///${file}`;

    console.log(`  - Preparing schema ${file} with id=${id}`);
    return { id, definition: def };
  });

  await addOrUpdateSchemas(payload);
  console.log('[seed-schemas] Done. Cerbos should now have all schemas registered.');
}

main().catch((err) => {
  console.error('[seed-schemas] Error:', err);
  process.exitCode = 1;
});

