/**
 * Resource Model - Represents a resource being accessed
 */

export type ResourceKind = 'customer' | 'user' | string;

export interface ResourceAttributes {
  [key: string]: any;
}

export interface Resource {
  id: string;
  kind: ResourceKind;
  attr: ResourceAttributes;
  policyVersion?: string;
  scope?: string;
}

export interface CustomerOwnerAttributes {
  id: string;
  role: UserOwnedRole;
  bu: string;
  division?: string;
  team_group?: string;
  team?: string;
  sub_team?: string;
  coverage_area?: string;
  manager_id?: string;
}

export type UserOwnedRole =
  | 'CEO'
  | 'SME Management'
  | 'Division'
  | 'BD'
  | 'ARM'
  | 'TL'
  | 'RM Coverage'
  | 'RM';

export interface CustomerAttributes extends ResourceAttributes {
  owner: CustomerOwnerAttributes;
  oc_code: string | number;
  segment?: string;
}

/**
 * Helper class to build Resource objects
 */
export class ResourceBuilder {
  private resource: Resource;

  constructor(id: string, kind: ResourceKind) {
    this.resource = {
      id,
      kind,
      attr: {},
    };
  }

  withAttribute(key: string, value: any): this {
    this.resource.attr[key] = value;
    return this;
  }

  withAttributes(attributes: ResourceAttributes): this {
    this.resource.attr = { ...this.resource.attr, ...attributes };
    return this;
  }

  withPolicyVersion(version: string): this {
    this.resource.policyVersion = version;
    return this;
  }

  withScope(scope: string): this {
    this.resource.scope = scope;
    return this;
  }

  build(): Resource {
    return this.resource;
  }
}

/**
 * Customer resource builder
 */
export class CustomerResourceBuilder extends ResourceBuilder {
  constructor(id: string) {
    super(id, 'customer');
  }

  withOwner(owner: CustomerOwnerAttributes): this {
    return this.withAttribute('owner', owner);
  }

  withOcCode(ocCode: string | number): this {
    return this.withAttribute('oc_code', ocCode);
  }

  withSegment(segment: string): this {
    return this.withAttribute('segment', segment);
  }

  withAttributes(attributes: Partial<CustomerAttributes>): this {
    return super.withAttributes(attributes);
  }
}

/**
 * Factory function to create Resource
 */
export function createResource(
  id: string,
  kind: ResourceKind,
  attributes: ResourceAttributes
): Resource {
  return {
    id,
    kind,
    attr: attributes,
  };
}
