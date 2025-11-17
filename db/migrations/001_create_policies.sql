-- Policy management tables for Cerbos UI and Admin API integration

CREATE TYPE policy_kind AS ENUM ('resource', 'principal', 'derived_roles', 'schema');

CREATE TYPE policy_status AS ENUM ('draft', 'active', 'disabled', 'archived');

CREATE TABLE policies (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind         policy_kind NOT NULL,
  name         TEXT        NOT NULL,
  description  TEXT,
  created_by   TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE policy_versions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_id    UUID NOT NULL REFERENCES policies(id) ON DELETE CASCADE,
  version      TEXT NOT NULL,
  scope        TEXT,
  status       policy_status NOT NULL DEFAULT 'draft',
  definition   JSONB NOT NULL,
  created_by   TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (policy_id, version, scope)
);

CREATE INDEX idx_policy_versions_policy_id ON policy_versions(policy_id);

