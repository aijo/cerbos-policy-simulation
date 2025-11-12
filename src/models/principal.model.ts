/**
 * Principal Model - Represents a user or entity requesting access
 */

export type UserRole =
  | 'CEO'
  | 'SME Management'
  | 'Division'
  | 'BD'
  | 'ARM'
  | 'TL'
  | 'RM Coverage'
  | 'RM'
  | 'SME Support'
  | 'SME Admin'
  | 'VVIP'
  | 'System';

export interface PrincipalAttributes {
  bu: string;
  division?: string;
  team_group?: string;
  team?: string;
  sub_team?: string;
  coverage_area?: string;
  oc_code?: string;
  manager_id?: string;
  title?: string;
  location?: string;
  ip_address?: string;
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
        bu: '',
      },
    };
  }

  withRoles(roles: UserRole[]): this {
    this.principal.roles = roles;
    return this;
  }

  withBusinessUnit(bu: string): this {
    this.principal.attr.bu = bu;
    return this;
  }

  withDivision(division: string): this {
    this.principal.attr.division = division;
    return this;
  }

  withTeamGroup(teamGroup: string): this {
    this.principal.attr.team_group = teamGroup;
    return this;
  }

  withTeam(team: string): this {
    this.principal.attr.team = team;
    return this;
  }

  withSubTeam(subTeam: string): this {
    this.principal.attr.sub_team = subTeam;
    return this;
  }

  withCoverageArea(coverageArea: string): this {
    this.principal.attr.coverage_area = coverageArea;
    return this;
  }

  withManagerId(managerId: string): this {
    this.principal.attr.manager_id = managerId;
    return this;
  }

  withTitle(title: string): this {
    this.principal.attr.title = title;
    return this;
  }

  withLocation(location: string): this {
    this.principal.attr.location = location;
    return this;
  }

  withIpAddress(ip: string): this {
    this.principal.attr.ip_address = ip;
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
      bu: attributes.bu || '',
      division: attributes.division,
      team_group: attributes.team_group,
      team: attributes.team,
      sub_team: attributes.sub_team,
      coverage_area: attributes.coverage_area,
      oc_code: attributes.oc_code,
      manager_id: attributes.manager_id,
      title: attributes.title,
      location: attributes.location,
      ip_address: attributes.ip_address,
      ...attributes,
    },
  };
}
