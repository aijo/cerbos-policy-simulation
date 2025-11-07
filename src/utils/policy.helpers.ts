/**
 * Policy Helpers - Utility functions for working with policies
 */

import { Principal, ClearanceLevel } from '../models/principal.model';
import { Resource, ConfidentialityLevel } from '../models/resource.model';

/**
 * Check if principal has sufficient clearance for resource
 */
export function hasSufficientClearance(
  principal: Principal,
  resource: Resource
): boolean {
  const clearanceLevels: ClearanceLevel[] = ['public', 'internal', 'confidential', 'secret'];

  const principalLevel = principal.attr.clearance_level;
  const resourceLevel = resource.attr.confidentiality as ConfidentialityLevel;

  const principalIndex = clearanceLevels.indexOf(principalLevel);
  const resourceIndex = clearanceLevels.indexOf(resourceLevel);

  return principalIndex >= resourceIndex;
}

/**
 * Check if principal is owner of resource
 */
export function isOwner(principal: Principal, resource: Resource): boolean {
  return resource.attr.owner === principal.id;
}

/**
 * Check if principal is in same department as resource
 */
export function isSameDepartment(principal: Principal, resource: Resource): boolean {
  return principal.attr.department === resource.attr.department;
}

/**
 * Check if principal manages the department
 */
export function managesDepartment(principal: Principal, department: string): boolean {
  const managedDepartments = principal.attr.managed_departments || [];
  return managedDepartments.includes(department);
}

/**
 * Check if principal is a team member of project
 */
export function isTeamMember(principal: Principal, resource: Resource): boolean {
  const teamMembers = resource.attr.team_members || [];
  return teamMembers.includes(principal.id) || isOwner(principal, resource);
}

/**
 * Get common actions for resource type
 */
export function getCommonActions(resourceKind: string): string[] {
  const commonActionsMap: Record<string, string[]> = {
    document: [
      'read',
      'view',
      'create',
      'update',
      'edit',
      'delete',
      'approve',
      'publish',
      'archive',
      'share_external',
      'delete_permanently',
    ],
    project: [
      'read',
      'view',
      'create',
      'update',
      'delete',
      'manage_members',
      'change_status',
      'update_budget',
      'close',
      'cancel',
    ],
    user: ['read', 'view', 'create', 'update', 'delete', 'manage_roles', 'reset_password'],
  };

  return commonActionsMap[resourceKind] || ['read', 'create', 'update', 'delete'];
}

/**
 * Validate resource attributes based on kind
 */
export function validateResourceAttributes(resource: Resource): string[] {
  const errors: string[] = [];

  switch (resource.kind) {
    case 'document':
      if (!resource.attr.owner) {
        errors.push('Document must have an owner');
      }
      if (!resource.attr.status) {
        errors.push('Document must have a status');
      }
      if (!resource.attr.department) {
        errors.push('Document must have a department');
      }
      break;

    case 'project':
      if (!resource.attr.owner) {
        errors.push('Project must have an owner');
      }
      if (!resource.attr.status) {
        errors.push('Project must have a status');
      }
      if (!resource.attr.department) {
        errors.push('Project must have a department');
      }
      if (!resource.attr.team_members) {
        errors.push('Project must have team_members array');
      }
      break;
  }

  return errors;
}

/**
 * Validate principal attributes
 */
export function validatePrincipalAttributes(principal: Principal): string[] {
  const errors: string[] = [];

  if (!principal.id) {
    errors.push('Principal must have an id');
  }

  if (!principal.roles || principal.roles.length === 0) {
    errors.push('Principal must have at least one role');
  }

  if (!principal.attr.department) {
    errors.push('Principal must have a department');
  }

  if (!principal.attr.clearance_level) {
    errors.push('Principal must have a clearance_level');
  }

  if (!principal.attr.employment_type) {
    errors.push('Principal must have an employment_type');
  }

  return errors;
}

/**
 * Create test principal for development/testing
 */
export function createTestPrincipal(
  id: string,
  role: string = 'employee',
  department: string = 'engineering'
): Principal {
  return {
    id,
    roles: [role as any],
    attr: {
      department,
      clearance_level: 'internal',
      employment_type: 'full_time',
      title: 'Software Engineer',
    },
  };
}

/**
 * Create test resource for development/testing
 */
export function createTestResource(
  id: string,
  kind: string,
  owner: string,
  department: string = 'engineering'
): Resource {
  return {
    id,
    kind,
    attr: {
      owner,
      status: 'draft',
      department,
      confidentiality: 'internal',
    },
  };
}
