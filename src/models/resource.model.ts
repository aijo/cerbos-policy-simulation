/**
 * Resource Model - Represents a resource being accessed
 */

export type ResourceKind = 'document' | 'project' | 'user' | string;
export type ConfidentialityLevel = 'public' | 'internal' | 'confidential' | 'secret';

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

/**
 * Document-specific attributes
 */
export interface DocumentAttributes extends ResourceAttributes {
  owner: string;
  status: 'draft' | 'published' | 'archived';
  confidentiality: ConfidentialityLevel;
  department: string;
  createdAt?: string;
  tags?: string[];
}

/**
 * Project-specific attributes
 */
export interface ProjectAttributes extends ResourceAttributes {
  owner: string;
  status: 'planning' | 'active' | 'on_hold' | 'completed' | 'cancelled';
  department: string;
  team_members: string[];
  budget?: number;
  confidentiality: ConfidentialityLevel;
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
 * Document resource builder
 */
export class DocumentResourceBuilder extends ResourceBuilder {
  constructor(id: string) {
    super(id, 'document');
  }

  withOwner(owner: string): this {
    return this.withAttribute('owner', owner);
  }

  withStatus(status: DocumentAttributes['status']): this {
    return this.withAttribute('status', status);
  }

  withConfidentiality(level: ConfidentialityLevel): this {
    return this.withAttribute('confidentiality', level);
  }

  withDepartment(department: string): this {
    return this.withAttribute('department', department);
  }

  withTags(tags: string[]): this {
    return this.withAttribute('tags', tags);
    return this;
  }
}

/**
 * Project resource builder
 */
export class ProjectResourceBuilder extends ResourceBuilder {
  constructor(id: string) {
    super(id, 'project');
  }

  withOwner(owner: string): this {
    return this.withAttribute('owner', owner);
  }

  withStatus(status: ProjectAttributes['status']): this {
    return this.withAttribute('status', status);
  }

  withDepartment(department: string): this {
    return this.withAttribute('department', department);
  }

  withTeamMembers(members: string[]): this {
    return this.withAttribute('team_members', members);
  }

  withBudget(budget: number): this {
    return this.withAttribute('budget', budget);
  }

  withConfidentiality(level: ConfidentialityLevel): this {
    return this.withAttribute('confidentiality', level);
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
