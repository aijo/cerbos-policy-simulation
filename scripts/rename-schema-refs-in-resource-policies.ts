/*
 * One-off script: update schema refs inside resource policies to use
 * the new descriptive schema filenames/IDs.
 *
 * This fixes cases where policies in the DB still reference
 * cerbos:///principal.json or cerbos:///company.json, etc., even though
 * the schemas have been renamed to principal_attributes_schema.json,
 * company_resource_schema.json, etc.
 *
 * Usage (from repo root, with APP_DB_DSN configured or .env present):
 *   npx ts-node scripts/rename-schema-refs-in-resource-policies.ts
 */

import 'dotenv/config';
import { pgPool } from '../src/db/postgres';
import { activatePolicyVersion } from '../src/services/policy.service';

interface ResourceMapping {
  name: string; // policy name (resource type)
  principalSchemaRef: string;
  resourceSchemaRef: string;
}

const RESOURCE_MAPPINGS: ResourceMapping[] = [
  {
    name: 'company',
    principalSchemaRef: 'cerbos:///principal_attributes_schema.json',
    resourceSchemaRef: 'cerbos:///company_resource_schema.json',
  },
  {
    name: 'customer',
    principalSchemaRef: 'cerbos:///principal_attributes_schema.json',
    resourceSchemaRef: 'cerbos:///customer_resource_schema.json',
  },
  {
    name: 'user',
    principalSchemaRef: 'cerbos:///principal_attributes_schema.json',
    resourceSchemaRef: 'cerbos:///user_resource_schema.json',
  },
];

async function main() {
  console.log('[rename-schema-refs] Starting update of resource policy schema refs');

  for (const mapping of RESOURCE_MAPPINGS) {
    console.log(`\n[rename-schema-refs] Processing resource policy name="${mapping.name}"`);

    const policyRes: any = await pgPool.query(
      "SELECT id, name FROM policies WHERE kind = 'resource' AND name = $1",
      [mapping.name]
    );

    if (!policyRes.rowCount || policyRes.rowCount === 0) {
      console.log(`  No resource policy found with name=${mapping.name}, skipping.`);
      continue;
    }

    const policy = policyRes.rows[0];
    console.log(`  Found policy ${policy.id} with name=${policy.name}`);

    const versionsRes: any = await pgPool.query(
      'SELECT id, definition FROM policy_versions WHERE policy_id = $1',
      [policy.id]
    );

    for (const v of versionsRes.rows) {
      const def = v.definition as any;
      if (!def || !def.resourcePolicy) {
        console.log(`  Version ${v.id} has no resourcePolicy block, skipping.`);
        continue;
      }

      const rp = def.resourcePolicy;
      rp.schemas = rp.schemas || {};

      const beforePrincipal = rp.schemas.principalSchema?.ref;
      const beforeResource = rp.schemas.resourceSchema?.ref;

      rp.schemas.principalSchema = rp.schemas.principalSchema || {};
      rp.schemas.principalSchema.ref = mapping.principalSchemaRef;

      rp.schemas.resourceSchema = rp.schemas.resourceSchema || {};
      rp.schemas.resourceSchema.ref = mapping.resourceSchemaRef;

      await pgPool.query('UPDATE policy_versions SET definition = $1 WHERE id = $2', [
        def,
        v.id,
      ]);

      console.log(
        `  Updated version ${v.id} schema refs: principalSchema ${beforePrincipal} -> ${mapping.principalSchemaRef}, resourceSchema ${beforeResource} -> ${mapping.resourceSchemaRef}`
      );
    }

    const activeRes: any = await pgPool.query(
      "SELECT id FROM policy_versions WHERE policy_id = $1 AND status = 'active' LIMIT 1",
      [policy.id]
    );

    const rowCount = activeRes.rowCount ?? 0;
    if (rowCount > 0) {
      const activeId = activeRes.rows[0].id as string;
      console.log(`  Re-activating active policy version ${activeId}`);
      await activatePolicyVersion(activeId);
    } else {
      console.log('  No active version found to re-activate.');
    }
  }

  console.log('\n[rename-schema-refs] Done');
}

main()
  .catch((err) => {
    console.error('[rename-schema-refs] Error:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pgPool.end();
  });

