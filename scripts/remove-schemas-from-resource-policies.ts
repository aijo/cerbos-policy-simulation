/*
 * One-off script: remove `schemas` blocks from resource policies in the APP DB
 * and re-activate the current versions so Cerbos stops trying to load
 * attribute schemas (which are currently misbehaving in the PDP).
 */

import 'dotenv/config';
import { pgPool } from '../src/db/postgres';
import { activatePolicyVersion } from '../src/services/policy.service';

const RESOURCE_NAMES = ['company', 'customer', 'user'];

async function stripSchemasFromResourcePolicies() {
  for (const resource of RESOURCE_NAMES) {
    console.log(`\n[strip-schemas] Processing resource policy: ${resource}`);

    // 1) Load all versions for this resource policy
    const versionsRes = await pgPool.query(
      `SELECT pv.id, pv.definition
       FROM policy_versions pv
       JOIN policies p ON p.id = pv.policy_id
       WHERE p.kind = 'resource' AND p.name = $1`,
      [resource]
    );

    if (versionsRes.rowCount === 0) {
      console.log(`  - No policy versions found for resource=${resource}`);
      continue;
    }

    for (const row of versionsRes.rows) {
      const def = typeof row.definition === 'string' ? JSON.parse(row.definition) : row.definition;

      if (def && def.resourcePolicy && def.resourcePolicy.schemas) {
        console.log(`  - Stripping schemas from version ${row.id}`);
        delete def.resourcePolicy.schemas;

        await pgPool.query('UPDATE policy_versions SET definition = $1 WHERE id = $2', [
          def,
          row.id,
        ]);
      }
    }

    // 2) Find the currently active version and re-activate it to push to Cerbos
    const activeRes = await pgPool.query(
      `SELECT pv.id
       FROM policy_versions pv
       JOIN policies p ON p.id = pv.policy_id
       WHERE p.kind = 'resource' AND p.name = $1 AND pv.status = 'active'
       LIMIT 1`,
      [resource]
    );

    const active = activeRes.rows[0];
    if (!active) {
      console.log(`  - No active version found for resource=${resource}`);
      continue;
    }

    console.log(`  - Re-activating version ${active.id} to sync to Cerbos`);
    await activatePolicyVersion(active.id);
  }
}

async function run() {
  try {
    await stripSchemasFromResourcePolicies();
  } finally {
    await pgPool.end();
  }
}

run().catch((err) => {
  console.error('[strip-schemas] Failed:', err);
  process.exitCode = 1;
});

