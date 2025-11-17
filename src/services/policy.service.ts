import { pgPool } from '../db/postgres';
import { addOrUpdatePolicies, addOrUpdateSchemas } from './cerbosAdmin.client';

export type PolicyKind = 'resource' | 'principal' | 'derived_roles' | 'schema';
export type PolicyStatus = 'draft' | 'active' | 'disabled' | 'archived';

export interface PolicySummary { id: string; kind: PolicyKind; name: string; description?: string; latestVersion?: string; latestStatus?: PolicyStatus; }
export interface PolicyVersion { id: string; version: string; scope?: string; status: PolicyStatus; definition: any; createdAt: string; }
export interface PolicyDetail { id: string; kind: PolicyKind; name: string; description?: string; versions: PolicyVersion[]; }

function validateDefinition(kind: PolicyKind, def: any): void {
  if (!def || typeof def !== 'object') {
    throw new Error('Policy definition must be an object');
  }
  if (kind !== 'schema' && def.apiVersion !== 'api.cerbos.dev/v1') {
    throw new Error('apiVersion must be "api.cerbos.dev/v1"');
  }
  if (kind === 'resource' && !def.resourcePolicy) {
    throw new Error('resourcePolicy block is required');
  }
  if (kind === 'principal' && !def.principalPolicy) {
    throw new Error('principalPolicy block is required');
  }
  if (kind === 'derived_roles' && !def.derivedRoles) {
    throw new Error('derivedRoles block is required');
  }
  if (kind === 'schema' && (!def.id || !def.definition)) {
    throw new Error('schema id and definition are required');
  }
}

export async function listPolicies(kind?: PolicyKind): Promise<PolicySummary[]> {
  const res = await pgPool.query(
    'SELECT * FROM policies WHERE ($1::text IS NULL OR kind = $1::policy_kind) ORDER BY name',
    [kind ?? null]
  );

  const items: PolicySummary[] = [];
  for (const row of res.rows) {
    const vRes = await pgPool.query(
      'SELECT version, status FROM policy_versions WHERE policy_id = $1 ORDER BY created_at DESC LIMIT 1',
      [row.id]
    );
    const latest = vRes.rows[0];
    items.push({
      id: row.id,
      kind: row.kind,
      name: row.name,
      description: row.description || undefined,
      latestVersion: latest?.version,
      latestStatus: latest?.status,
    });
  }
  return items;
}

export async function getPolicy(id: string): Promise<PolicyDetail | null> {
  const res = await pgPool.query('SELECT * FROM policies WHERE id = $1', [id]);
  const row = res.rows[0];
  if (!row) return null;

  const vRes = await pgPool.query(
    'SELECT id, version, scope, status, definition, created_at FROM policy_versions WHERE policy_id = $1 ORDER BY created_at DESC',
    [id]
  );

  const versions: PolicyVersion[] = vRes.rows.map((v: any) => ({
    id: v.id,
    version: v.version,
    scope: v.scope || undefined,
    status: v.status,
    definition: v.definition,
    createdAt: v.created_at,
  }));

  return {
    id: row.id,
    kind: row.kind,
    name: row.name,
    description: row.description || undefined,
    versions,
  };
}

export async function createPolicyWithVersion(args: { kind: PolicyKind; name: string; description?: string; version: string; scope?: string; definition: any; createdBy?: string; }): Promise<PolicyDetail> {
  validateDefinition(args.kind, args.definition);

  const pRes = await pgPool.query(
    'INSERT INTO policies (kind, name, description, created_by) VALUES ($1,$2,$3,$4) RETURNING *',
    [args.kind, args.name, args.description ?? null, args.createdBy ?? null]
  );
  const policy = pRes.rows[0];

  await pgPool.query(
    'INSERT INTO policy_versions (policy_id, version, scope, definition, created_by) VALUES ($1,$2,$3,$4,$5)',
    [policy.id, args.version, args.scope ?? null, args.definition, args.createdBy ?? null]
  );

  return (await getPolicy(policy.id))!;
}

export async function createPolicyVersion(args: { policyId: string; kind: PolicyKind; version: string; scope?: string; definition: any; createdBy?: string; }): Promise<PolicyDetail> {
  validateDefinition(args.kind, args.definition);

  await pgPool.query(
    'INSERT INTO policy_versions (policy_id, version, scope, definition, created_by) VALUES ($1,$2,$3,$4,$5)',
    [args.policyId, args.version, args.scope ?? null, args.definition, args.createdBy ?? null]
  );

  return (await getPolicy(args.policyId))!;
}

export async function activatePolicyVersion(versionId: string): Promise<void> {
  const res = await pgPool.query(
    'SELECT pv.*, p.kind FROM policy_versions pv JOIN policies p ON pv.policy_id = p.id WHERE pv.id = $1',
    [versionId]
  );
  const row = res.rows[0];
  if (!row) {
    throw new Error('Policy version not found');
  }

  validateDefinition(row.kind, row.definition);

  if (row.kind === 'schema') {
    await addOrUpdateSchemas([row.definition]);
  } else {
    await addOrUpdatePolicies([row.definition]);
  }

  await pgPool.query('UPDATE policy_versions SET status = $1 WHERE policy_id = $2', [
    'disabled',
    row.policy_id,
  ]);
  await pgPool.query('UPDATE policy_versions SET status = $1 WHERE id = $2', ['active', versionId]);
}

