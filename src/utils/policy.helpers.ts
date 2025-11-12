/**
 * Policy Helpers - Utility functions for working with policies
 */

import { Principal } from '../models/principal.model';
import { Resource } from '../models/resource.model';

/**
 * Check if principal is the owner of the customer
 */
export function isCustomerOwner(principal: Principal, resource: Resource): boolean {
  return resource.attr.owner?.id === principal.id;
}

/**
 * Check if principal shares a division with the customer owner
 */
export function matchesDivision(principal: Principal, resource: Resource): boolean {
  return (
    !!principal.attr.division &&
    principal.attr.division === resource.attr.owner?.division
  );
}

/**
 * Check if principal shares a team group with the customer owner
 */
export function matchesTeamGroup(principal: Principal, resource: Resource): boolean {
  const owner = resource.attr.owner || {};
  return (
    !!principal.attr.team_group &&
    principal.attr.team_group === owner.team_group &&
    owner.role &&
    ['TL', 'RM'].includes(owner.role)
  );
}

/**
 * Check if principal is the direct manager on the same team (BD rule)
 */
export function matchesTeamAndManager(principal: Principal, resource: Resource): boolean {
  const owner = resource.attr.owner || {};
  return (
    principal.attr.team === owner.team &&
    owner.manager_id === principal.id &&
    !!owner.manager_id
  );
}

/**
 * Check if principal is on the same team and sub team (TL rule)
 */
export function matchesTeamAndSubTeam(principal: Principal, resource: Resource): boolean {
  const owner = resource.attr.owner || {};
  return (
    principal.attr.team === owner.team &&
    principal.attr.sub_team === owner.sub_team &&
    owner.role &&
    ['TL', 'RM'].includes(owner.role)
  );
}

/**
 * Check if principal covers the same coverage area
 */
export function matchesCoverageArea(principal: Principal, resource: Resource): boolean {
  return (
    !!principal.attr.coverage_area &&
    principal.attr.coverage_area === resource.attr.owner?.coverage_area
  );
}

/**
 * Check if principal and customer owner share the same BU
 */
export function matchesBusinessUnit(principal: Principal, resource: Resource): boolean {
  return principal.attr.bu === resource.attr.owner?.bu;
}

/**
 * Check OC code rule for SME support/admin/management
 */
export function matchesOcCodeRule(resource: Resource): boolean {
  const ocCode = String(resource.attr.oc_code || '');
  return ocCode.startsWith('2') || ocCode === '3965';
}

/**
 * Get common actions for resource type
 */
export function getCommonActions(resourceKind: string): string[] {
  const commonActionsMap: Record<string, string[]> = {
    customer: ['read', 'filter'],
    company: ['read', 'view', 'update'],
    user: ['read', 'view', 'create', 'update', 'delete'],
  };

  return commonActionsMap[resourceKind] || ['read'];
}

/**
 * Validate resource attributes based on kind
 */
export function validateResourceAttributes(resource: Resource): string[] {
  const errors: string[] = [];

  if (resource.kind === 'customer') {
    if (!resource.attr.owner) {
      errors.push('Customer must include owner metadata');
    }
    if (!resource.attr.oc_code) {
      errors.push('Customer must include oc_code attribute');
    }
  }

  if (resource.kind === 'company') {
    if (!resource.attr.company_id) {
      errors.push('Company must include company_id');
    }
    if (!resource.attr.company_name) {
      errors.push('Company must include company_name');
    }
    if (!resource.attr.owner) {
      errors.push('Company must include owner metadata');
    }
    if (!resource.attr.relationships) {
      errors.push('Company must include relationships array');
    }
  }

  if (resource.kind === 'user') {
    if (!resource.attr.user_id) {
      errors.push('User must include user_id');
    }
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

  if (!principal.attr.bu) {
    errors.push('Principal must have a business unit (bu)');
  }

  return errors;
}

/**
 * Create test principal for development/testing
 */
export function createTestPrincipal(
  id: string,
  role: string = 'RM',
  bu: string = 'SME'
): Principal {
  return {
    id,
    roles: [role as any],
    attr: {
      bu,
      division: 'Business Banking L1',
      team: 'Northest 1',
      team_group: 'TG1',
      sub_team: 'TL 1',
      coverage_area: 'Area 1',
    },
  };
}

/**
 * Create test customer resource for development/testing
 */
export function createTestResource(id: string, ownerId: string): Resource {
  return {
    id,
    kind: 'customer',
    attr: {
      oc_code: '2000',
      owner: {
        id: ownerId,
        role: 'RM',
        bu: 'SME',
        division: 'Business Banking L1',
        team_group: 'TG1',
        team: 'Northest 1',
        sub_team: 'TL 1',
        coverage_area: 'Area 1',
        manager_id: 'user:U06',
      },
    },
  };
}
