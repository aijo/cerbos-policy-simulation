/*
 * One-off migration script: import existing YAML/JSON policies into the
 * application database and activate them in Cerbos via the Admin API.
 *
 * Usage (after building or with ts-node):
 *   APP_DB_DSN=... CERBOS_ADMIN_URL=... CERBOS_ADMIN_USER=... CERBOS_ADMIN_PASS=... \
 *   CERBOS_DB_DSN=... node dist/scripts/import-policies.js
 */

import fs from 'fs';
import path from 'path';
import yaml from 'js-yaml';
import 'dotenv/config';
import { createPolicyWithVersion } from '../src/services/policy.service';
import { activatePolicyVersion } from '../src/services/policy.service';
import { pgPool } from '../src/db/postgres';

const POLICIES_DIR = path.resolve(__dirname, '../cerbos/policies');

async function importResourcePolicies() {
  const dir = path.join(POLICIES_DIR, 'resource_policies');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.yaml'));

  for (const file of files) {
    const fullPath = path.join(dir, file);
    const raw = fs.readFileSync(fullPath, 'utf8');
    const def = yaml.load(raw) as any;
    const resource = def.resourcePolicy?.resource || path.basename(file, '.yaml');
    const version = def.resourcePolicy?.version || 'default';

    const policy = await createPolicyWithVersion({
      kind: 'resource',
      name: resource,
      description: `Resource policy for ${resource}`,
      version,
      scope: undefined,
      definition: def,
      createdBy: 'migration',
    });

    const latest = policy.versions[0];
    await activatePolicyVersion(latest.id);
    console.log(`Imported resource policy ${resource} (${file})`);
  }
}

async function importPrincipalPolicies() {
  const dir = path.join(POLICIES_DIR, 'principal_policies');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.yaml'));

  for (const file of files) {
    const fullPath = path.join(dir, file);
    const raw = fs.readFileSync(fullPath, 'utf8');
    const def = yaml.load(raw) as any;
    const principal = def.principalPolicy?.principal || path.basename(file, '.yaml');
    const version = def.principalPolicy?.version || 'default';

    const policy = await createPolicyWithVersion({
      kind: 'principal',
      name: principal,
      description: `Principal policy for ${principal}`,
      version,
      scope: undefined,
      definition: def,
      createdBy: 'migration',
    });

    const latest = policy.versions[0];
    await activatePolicyVersion(latest.id);
    console.log(`Imported principal policy ${principal} (${file})`);
  }
}

async function importDerivedRoles() {
  const dir = path.join(POLICIES_DIR, 'derived_roles');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.yaml'));

  for (const file of files) {
    const fullPath = path.join(dir, file);
    const raw = fs.readFileSync(fullPath, 'utf8');
    const def = yaml.load(raw) as any;
    const name = def.derivedRoles?.name || path.basename(file, '.yaml');

    const policy = await createPolicyWithVersion({
      kind: 'derived_roles',
      name,
      description: `Derived roles policy ${name}`,
      version: 'default',
      scope: undefined,
      definition: def,
      createdBy: 'migration',
    });

    const latest = policy.versions[0];
    await activatePolicyVersion(latest.id);
    console.log(`Imported derived roles ${name} (${file})`);
  }
}

async function importSchemas() {
  const dir = path.join(POLICIES_DIR, '_schemas');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));

  for (const file of files) {
    const fullPath = path.join(dir, file);
    const raw = fs.readFileSync(fullPath, 'utf8');
    const schemaDef = JSON.parse(raw);
    const id = `cerbos:///${file}`;

    const policy = await createPolicyWithVersion({
      kind: 'schema',
      name: file,
      description: `JSON schema ${file}`,
      version: 'default',
      scope: undefined,
      definition: { id, definition: schemaDef },
      createdBy: 'migration',
    });

    const latest = policy.versions[0];
    await activatePolicyVersion(latest.id);
    console.log(`Imported schema ${file}`);
  }
}

async function run() {
  try {
    await importSchemas();
    await importDerivedRoles();
    await importResourcePolicies();
    await importPrincipalPolicies();
  } finally {
    await pgPool.end();
  }
}

run().catch((err) => {
  console.error('Policy import failed:', err);
  process.exitCode = 1;
});

