/**
 * Resource Model - Represents a resource being accessed
 */

export type ResourceKind = 'customer' | 'company' | 'user' | string;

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
  vvip?: boolean; // VVIP flag - restricts access to users with VVIP role only
  related_companies?: UserCompanyRelationship[]; // Companies where this customer is a business owner/shareholder
}

/**
 * Relationship types for company-customer connections
 */
export type CompanyRelationshipType = 'business_owner' | 'shareholder' | 'director' | 'authorized_signatory';

export interface CompanyRelationship {
  customer_id: string;
  relationship_type: CompanyRelationshipType;
  ownership_percentage?: number; // For shareholders
}

export interface CompanyAttributes extends ResourceAttributes {
  company_id: string;
  company_name: string;
  owner: CustomerOwnerAttributes; // Company owner/relationship manager
  registration_number?: string;
  industry?: string;
  relationships: CompanyRelationship[]; // Customers related to this company
  oc_code?: string | number;
  segment?: string;
}

/**
 * User company relationship for cascading permissions
 */
export interface UserCompanyRelationship {
  company_id: string;
  relationship_type: CompanyRelationshipType;
}

export interface UserAttributes extends ResourceAttributes {
  user_id: string;
  name?: string;
  email?: string;
  department?: string;
  role?: string;
  bu?: string;
  division?: string;
  team_group?: string;
  team?: string;
  sub_team?: string;
  coverage_area?: string;
  related_companies?: UserCompanyRelationship[]; // Companies where this user is a business owner/shareholder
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

  withVvip(vvip: boolean): this {
    return this.withAttribute('vvip', vvip);
  }

  withRelatedCompanies(companies: UserCompanyRelationship[]): this {
    return this.withAttribute('related_companies', companies);
  }

  addRelatedCompany(company: UserCompanyRelationship): this {
    const currentCompanies = (this['resource'].attr.related_companies || []) as UserCompanyRelationship[];
    return this.withAttribute('related_companies', [...currentCompanies, company]);
  }

  withAttributes(attributes: Partial<CustomerAttributes>): this {
    return super.withAttributes(attributes);
  }
}

/**
 * Company resource builder
 */
export class CompanyResourceBuilder extends ResourceBuilder {
  constructor(id: string) {
    super(id, 'company');
  }

  withCompanyId(companyId: string): this {
    return this.withAttribute('company_id', companyId);
  }

  withCompanyName(name: string): this {
    return this.withAttribute('company_name', name);
  }

  withOwner(owner: CustomerOwnerAttributes): this {
    return this.withAttribute('owner', owner);
  }

  withRegistrationNumber(regNumber: string): this {
    return this.withAttribute('registration_number', regNumber);
  }

  withIndustry(industry: string): this {
    return this.withAttribute('industry', industry);
  }

  withRelationships(relationships: CompanyRelationship[]): this {
    return this.withAttribute('relationships', relationships);
  }

  addRelationship(relationship: CompanyRelationship): this {
    const currentRelationships = (this['resource'].attr.relationships || []) as CompanyRelationship[];
    return this.withAttribute('relationships', [...currentRelationships, relationship]);
  }

  withOcCode(ocCode: string | number): this {
    return this.withAttribute('oc_code', ocCode);
  }

  withSegment(segment: string): this {
    return this.withAttribute('segment', segment);
  }

  withAttributes(attributes: Partial<CompanyAttributes>): this {
    return super.withAttributes(attributes);
  }
}

/**
 * User resource builder
 */
export class UserResourceBuilder extends ResourceBuilder {
  constructor(id: string) {
    super(id, 'user');
  }

  withUserId(userId: string): this {
    return this.withAttribute('user_id', userId);
  }

  withName(name: string): this {
    return this.withAttribute('name', name);
  }

  withEmail(email: string): this {
    return this.withAttribute('email', email);
  }

  withDepartment(department: string): this {
    return this.withAttribute('department', department);
  }

  withRole(role: string): this {
    return this.withAttribute('role', role);
  }

  withBusinessUnit(bu: string): this {
    return this.withAttribute('bu', bu);
  }

  withDivision(division: string): this {
    return this.withAttribute('division', division);
  }

  withTeamGroup(teamGroup: string): this {
    return this.withAttribute('team_group', teamGroup);
  }

  withTeam(team: string): this {
    return this.withAttribute('team', team);
  }

  withSubTeam(subTeam: string): this {
    return this.withAttribute('sub_team', subTeam);
  }

  withCoverageArea(coverageArea: string): this {
    return this.withAttribute('coverage_area', coverageArea);
  }

  withRelatedCompanies(companies: UserCompanyRelationship[]): this {
    return this.withAttribute('related_companies', companies);
  }

  addRelatedCompany(company: UserCompanyRelationship): this {
    const currentCompanies = (this['resource'].attr.related_companies || []) as UserCompanyRelationship[];
    return this.withAttribute('related_companies', [...currentCompanies, company]);
  }

  withAttributes(attributes: Partial<UserAttributes>): this {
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
