/**
 * Integration tests for Authorization Service using customer policies
 * Note: Requires Cerbos PDP to be running locally
 */

import { authorizationService } from '../../src/services/authz.service';
import { cerbosClient } from '../../src/services/cerbos.client';
import { createPrincipal } from '../../src/models/principal.model';
import { CustomerResourceBuilder } from '../../src/models/resource.model';

function buildCustomer(id: string, owner: any, ocCode = '2000') {
  return new CustomerResourceBuilder(id).withOwner(owner).withOcCode(ocCode).build();
}

describe('AuthorizationService Integration Tests - Customer Policies', () => {
  beforeAll(async () => {
    await cerbosClient.connect();
  });

  afterAll(async () => {
    await cerbosClient.disconnect();
  });

  describe('Single permission checks', () => {
    it('allows RM to read their own customer', async () => {
      const principal = createPrincipal('user:U02', ['RM'], {
        bu: 'SME',
        division: 'Business Banking L1',
        team_group: 'TG1',
        team: 'Northest 1',
        sub_team: 'TL 1',
        coverage_area: 'Area 1',
      });

      const customer = buildCustomer('customer:001', {
        id: 'user:U02',
        role: 'RM',
        bu: 'SME',
        division: 'Business Banking L1',
        team_group: 'TG1',
        team: 'Northest 1',
        sub_team: 'TL 1',
        coverage_area: 'Area 1',
        manager_id: 'user:U08',
      });

      const result = await authorizationService.checkPermission(principal, customer, 'read');
      expect(result.allowed).toBe(true);
    });

    it('denies RM from reading a customer owned by another RM', async () => {
      const principal = createPrincipal('user:U02', ['RM'], {
        bu: 'SME',
        division: 'Business Banking L1',
      });

      const customer = buildCustomer('customer:002', {
        id: 'user:U03',
        role: 'RM',
        bu: 'SME',
        division: 'Business Banking L1',
        team_group: 'TG2',
        team: 'Northest 1',
        sub_team: 'TL 1',
        coverage_area: 'Area 2',
        manager_id: 'user:U08',
      });

      const result = await authorizationService.checkPermission(principal, customer, 'read');
      expect(result.allowed).toBe(false);
    });

    it('allows division head to read customers in their division only', async () => {
      const principal = createPrincipal('user:U10', ['Division'], {
        bu: 'SME',
        division: 'Business Banking L1',
      });

      const sameDivisionCustomer = buildCustomer('customer:003', {
        id: 'user:U04',
        role: 'RM',
        bu: 'SME',
        division: 'Business Banking L1',
        team_group: 'TG1',
        team: 'Northest 1',
        sub_team: 'ARM 1',
        coverage_area: 'Area 1',
        manager_id: 'user:U06',
      });

      const otherDivisionCustomer = buildCustomer('customer:004', {
        id: 'user:U14',
        role: 'BD',
        bu: 'SME',
        division: 'Business Banking L2',
        team_group: 'TG2',
        team: 'Northest 2',
        sub_team: 'TL 1',
        coverage_area: 'Area 2',
        manager_id: 'user:U07',
      });

      const allowed = await authorizationService.checkPermission(principal, sameDivisionCustomer, 'read');
      const denied = await authorizationService.checkPermission(principal, otherDivisionCustomer, 'read');

      expect(allowed.allowed).toBe(true);
      expect(denied.allowed).toBe(false);
    });

    it('allows BD manager to view customers for RMs they manage', async () => {
      const principal = createPrincipal('user:U08', ['BD'], {
        bu: 'SME',
        team: 'Northest 1',
      });

      const managedCustomer = buildCustomer('customer:005', {
        id: 'user:U03',
        role: 'RM',
        bu: 'SME',
        division: 'Business Banking L1',
        team_group: 'TG2',
        team: 'Northest 1',
        sub_team: 'TL 1',
        coverage_area: 'Area 2',
        manager_id: 'user:U08',
      });

      const unmanagedCustomer = buildCustomer('customer:006', {
        id: 'user:U05',
        role: 'RM Coverage',
        bu: 'SME',
        division: 'Business Banking L2',
        team_group: 'TG3',
        team: 'Northest 3',
        sub_team: 'TL 2',
        coverage_area: 'Area 3',
        manager_id: 'user:U09',
      });

      const allowed = await authorizationService.checkPermission(principal, managedCustomer, 'read');
      const denied = await authorizationService.checkPermission(principal, unmanagedCustomer, 'read');

      expect(allowed.allowed).toBe(true);
      expect(denied.allowed).toBe(false);
    });

    it('allows SME support roles to view OC codes starting with 2 or equal 3965', async () => {
      const principal = createPrincipal('user:U12', ['SME Support'], {
        bu: 'SME',
      });

      const qualifyingCustomer = buildCustomer('customer:007', {
        id: 'user:U30',
        role: 'RM',
        bu: 'SME',
      }, '2001');

      const otherCustomer = buildCustomer('customer:008', {
        id: 'user:U31',
        role: 'RM',
        bu: 'SME',
      }, '1500');

      const allowed = await authorizationService.checkPermission(principal, qualifyingCustomer, 'read');
      const denied = await authorizationService.checkPermission(principal, otherCustomer, 'read');

      expect(allowed.allowed).toBe(true);
      expect(denied.allowed).toBe(false);
    });
  });

  describe('Batch and filtering operations', () => {
    it('evaluates batch read checks for division head', async () => {
      const principal = createPrincipal('user:U10', ['Division'], {
        bu: 'SME',
        division: 'Business Banking L1',
      });

      const c1 = buildCustomer('customer:101', {
        id: 'user:U02',
        role: 'RM',
        bu: 'SME',
        division: 'Business Banking L1',
        team: 'Northest 1',
      });
      const c2 = buildCustomer('customer:102', {
        id: 'user:U14',
        role: 'BD',
        bu: 'SME',
        division: 'Business Banking L2',
        team: 'Northest 2',
      });

      const results = await authorizationService.checkBatch(principal, [c1, c2], 'read');
      expect(results['customer:101'].allowed).toBe(true);
      expect(results['customer:102'].allowed).toBe(false);
    });

    it('filters customers for SME Admin based on OC code rules', async () => {
      const principal = createPrincipal('user:U13', ['SME Admin'], {
        bu: 'SME',
      });

      const customers = [
        buildCustomer('customer:201', { id: 'user:X1', role: 'RM', bu: 'SME' }, '2000'),
        buildCustomer('customer:202', { id: 'user:X2', role: 'RM', bu: 'SME' }, '3965'),
        buildCustomer('customer:203', { id: 'user:X3', role: 'RM', bu: 'SME' }, '1500'),
      ];

      const allowedResources = await authorizationService.filterResources(principal, customers, 'read');
      expect(allowedResources.map((r) => r.id)).toEqual(['customer:201', 'customer:202']);
    });
  });
});
