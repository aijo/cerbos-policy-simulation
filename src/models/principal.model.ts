/**
 * Principal Model - Represents a user or entity requesting access
 */

export type ClearanceLevel = 'public' | 'internal' | 'confidential' | 'secret';
export type EmploymentType = 'full_time' | 'part_time' | 'contractor' | 'intern';
export type UserRole = 'employee' | 'manager' | 'admin' | 'system';

export interface PrincipalAttributes {
  department: string;
  clearance_level: ClearanceLevel;
  employment_type: EmploymentType;
  title?: string;
  managed_departments?: string[];
  ip_address?: string;
  location?: string;
  [key: string]: any; // Allow additional custom attributes
}

export interface Principal {
  id: string;
  roles: UserRole[];
  attr: PrincipalAttributes;
}

/**
 * Helper class to build Principal objects
 */
export class PrincipalBuilder {
  private principal: Principal;

  constructor(id: string) {
    this.principal = {
      id,
      roles: [],
      attr: {
        department: '',
        clearance_level: 'public',
        employment_type: 'full_time',
      },
    };
  }

  withRoles(roles: UserRole[]): this {
    this.principal.roles = roles;
    return this;
  }

  withDepartment(department: string): this {
    this.principal.attr.department = department;
    return this;
  }

  withClearanceLevel(level: ClearanceLevel): this {
    this.principal.attr.clearance_level = level;
    return this;
  }

  withEmploymentType(type: EmploymentType): this {
    this.principal.attr.employment_type = type;
    return this;
  }

  withTitle(title: string): this {
    this.principal.attr.title = title;
    return this;
  }

  withManagedDepartments(departments: string[]): this {
    this.principal.attr.managed_departments = departments;
    return this;
  }

  withIpAddress(ip: string): this {
    this.principal.attr.ip_address = ip;
    return this;
  }

  withLocation(location: string): this {
    this.principal.attr.location = location;
    return this;
  }

  withAttribute(key: string, value: any): this {
    this.principal.attr[key] = value;
    return this;
  }

  build(): Principal {
    return this.principal;
  }
}

/**
 * Factory function to create Principal from user object
 */
export function createPrincipal(
  userId: string,
  roles: UserRole[],
  attributes: Partial<PrincipalAttributes>
): Principal {
  return {
    id: userId,
    roles,
    attr: {
      department: attributes.department || '',
      clearance_level: attributes.clearance_level || 'public',
      employment_type: attributes.employment_type || 'full_time',
      ...attributes,
    },
  };
}
