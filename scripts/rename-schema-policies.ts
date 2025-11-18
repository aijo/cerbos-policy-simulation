/*
 * One-off script: rename existing schema policies in the application DB
 * to match the new descriptive schema filenames and IDs.
 *
 * This updates:
 *   - policies.name (for kind = 'schema')
 *   - policy_versions.definition.id (schema id, e.g. cerbos:///company.json)
 * and re-activates the currently active version so Cerbos picks up the new ID.
 *
 * Usage (from repo root, with APP_DB_DSN configured or .env present):
 *   npx ts-node scripts/rename-schema-policies.ts
 */

import 'dotenv/config';
import { pgPool } from '../src/db/postgres';
import { activatePolicyVersion } from '../src/services/policy.service';

interface SchemaRename {
  oldName: string;
  newName: string;
  oldId: string;
  newId: string;
}

const RENAMES: SchemaRename[] = [
  {
    oldName: 'company.json',
    newName: 'company_resource_schema.json',
    oldId: 'cerbos:///company.json',
    newId: 'cerbos:///company_resource_schema.json',
  },
  {
    oldName: 'customer.json',
    newName: 'customer_resource_schema.json',
    oldId: 'cerbos:///customer.json',
    newId: 'cerbos:///customer_resource_schema.json',
  },
  {
    oldName: 'principal.json',
    newName: 'principal_attributes_schema.json',
    oldId: 'cerbos:///principal.json',
    newId: 'cerbos:///principal_attributes_schema.json',
  },
  {
    oldName: 'user.json',
    newName: 'user_resource_schema.json',
    oldId: 'cerbos:///user.json',
    newId: 'cerbos:///user_resource_schema.json',
  },
];

async function main() {
  console.log('[rename-schema-policies] Starting schema policy rename');

  for (const mapping of RENAMES) {
    console.log(`\n[rename-schema-policies] Processing ${mapping.oldName} -> ${mapping.newName}`);

    // Find schema policy by old name
    const policyRes = await pgPool.query(
      "SELECT id, name FROM policies WHERE kind = 'schema' AND name = $1",
      [mapping.oldName]
    );

    if (policyRes.rowCount === 0) {
      console.log(`  No schema policy found with name=${mapping.oldName}, skipping.`);
      continue;
    }

    const policy = policyRes.rows[0];
    console.log(`  Found policy ${policy.id} with name=${policy.name}`);

    // Update policy name
    await pgPool.query('UPDATE policies SET name = $1, updated_at = now() WHERE id = $2', [
      mapping.newName,
      policy.id,
    ]);
    console.log(`  Updated policies.name to ${mapping.newName}`);

    // Update all versions' definition.id
    const versionsRes = await pgPool.query(
      'SELECT id, definition FROM policy_versions WHERE policy_id = $1',
      [policy.id]
    );

    for (const v of versionsRes.rows) {
      const def = v.definition as any;
      if (def && def.id === mapping.oldId) {
        def.id = mapping.newId;
        await pgPool.query('UPDATE policy_versions SET definition = $1 WHERE id = $2', [
          def,
          v.id,
        ]);
        console.log(`  Updated definition.id for version ${v.id} -> ${mapping.newId}`);
      }
    }

    // Re-activate the currently active version (if any) so Cerbos Admin API
    // updates the schema store with the new ID.
    const activeRes = await pgPool.query(
      "SELECT id FROM policy_versions WHERE policy_id = $1 AND status = 'active' LIMIT 1",
      [policy.id]
    );

    const rowCount = (activeRes as any).rowCount ?? 0;
    if (rowCount > 0) {
      const activeId = activeRes.rows[0].id as string;
      console.log(`  Re-activating policy version ${activeId}`);
      await activatePolicyVersion(activeId);
    } else {
      console.log('  No active version found to re-activate.');
    }
  }

  console.log('\n[rename-schema-policies] Done');
}

main()
  .catch((err) => {
    console.error('[rename-schema-policies] Error:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pgPool.end();
  });

