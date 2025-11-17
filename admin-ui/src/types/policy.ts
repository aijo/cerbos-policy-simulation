export type PolicyKind = 'resource' | 'principal' | 'derived_roles' | 'schema';

export type PolicyStatus = 'draft' | 'active' | 'disabled' | 'archived';

export interface PolicySummary {
  id: string;
  kind: PolicyKind;
  name: string;
  description?: string;
  latestVersion?: string;
  latestStatus?: PolicyStatus;
}

export interface PolicyVersion {
  id: string;
  version: string;
  scope?: string;
  status: PolicyStatus;
  definition: any;
  createdAt: string;
}

export interface PolicyDetail {
  id: string;
  kind: PolicyKind;
  name: string;
  description?: string;
  versions: PolicyVersion[];
}

export const STATUS_VARIANT: Record<PolicyStatus, any> = {
  draft: 'warning',
  active: 'success',
  disabled: 'secondary',
  archived: 'destructive',
};

