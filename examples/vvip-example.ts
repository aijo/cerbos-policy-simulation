/**
 * VVIP Access Control Example
 * 
 * This example demonstrates how the VVIP access control works:
 * - VVIP customers are denied to all users without VVIP role
 * - Only users with VVIP role can access VVIP customers
 * - Even CEOs and relationship managers are denied without VVIP role
 */

import { CustomerResourceBuilder } from '../src/models/resource.model';
import { PrincipalBuilder } from '../src/models/principal.model';
import { AuthorizationService } from '../src/services/authz.service';

async function demonstrateVvipAccess() {
  const authzService = new AuthorizationService();

  // Create a VVIP customer
  const vvipCustomer = new CustomerResourceBuilder('customer:vip001')
    .withOcCode('9999')
    .withVvip(true)  // Mark as VVIP
    .withOwner({
      id: 'user:rm001',
      role: 'RM',
      bu: 'SME',
      division: 'Business Banking L1',
      team_group: 'TG1',
      team: 'Northest 1',
      sub_team: 'TL 1',
      coverage_area: 'Area 1',
      manager_id: 'user:bd001',
    })
    .build();

  // Create a regular customer (non-VVIP)
  const regularCustomer = new CustomerResourceBuilder('customer:reg001')
    .withOcCode('2001')
    .withVvip(false)  // Not VVIP
    .withOwner({
      id: 'user:rm001',
      role: 'RM',
      bu: 'SME',
      division: 'Business Banking L1',
      team_group: 'TG1',
      team: 'Northest 1',
      sub_team: 'TL 1',
      coverage_area: 'Area 1',
      manager_id: 'user:bd001',
    })
    .build();

  // Scenario 1: CEO without VVIP role tries to access VVIP customer
  console.log('\n=== Scenario 1: CEO without VVIP role ===');
  const ceo = new PrincipalBuilder('user:ceo001')
    .withRoles(['CEO'])
    .withBusinessUnit('SME')
    .build();

  const ceoVvipAccess = await authzService.checkPermission(ceo, vvipCustomer, 'read');
  console.log(`CEO can access VVIP customer: ${ceoVvipAccess.allowed}`); // false

  const ceoRegularAccess = await authzService.checkPermission(ceo, regularCustomer, 'read');
  console.log(`CEO can access regular customer: ${ceoRegularAccess.allowed}`); // true

  // Scenario 2: RM (owner) without VVIP role tries to access their own VVIP customer
  console.log('\n=== Scenario 2: RM (owner) without VVIP role ===');
  const rm = new PrincipalBuilder('user:rm001')
    .withRoles(['RM'])
    .withBusinessUnit('SME')
    .withDivision('Business Banking L1')
    .withTeamGroup('TG1')
    .withTeam('Northest 1')
    .withSubTeam('TL 1')
    .withCoverageArea('Area 1')
    .build();

  const rmVvipAccess = await authzService.checkPermission(rm, vvipCustomer, 'read');
  console.log(`RM can access their own VVIP customer: ${rmVvipAccess.allowed}`); // false

  const rmRegularAccess = await authzService.checkPermission(rm, regularCustomer, 'read');
  console.log(`RM can access their own regular customer: ${rmRegularAccess.allowed}`); // true

  // Scenario 3: User with VVIP role can access VVIP customer
  console.log('\n=== Scenario 3: User with VVIP role ===');
  const vvipUser = new PrincipalBuilder('user:vvip001')
    .withRoles(['VVIP'])
    .withBusinessUnit('SME')
    .build();

  const vvipUserVvipAccess = await authzService.checkPermission(vvipUser, vvipCustomer, 'read');
  console.log(`VVIP user can access VVIP customer: ${vvipUserVvipAccess.allowed}`); // true

  const vvipUserRegularAccess = await authzService.checkPermission(vvipUser, regularCustomer, 'read');
  console.log(`VVIP user can access regular customer: ${vvipUserRegularAccess.allowed}`); // true

  // Scenario 4: CEO with VVIP role can access VVIP customer
  console.log('\n=== Scenario 4: CEO with VVIP role ===');
  const ceoWithVvip = new PrincipalBuilder('user:ceo_vvip001')
    .withRoles(['CEO', 'VVIP'])
    .withBusinessUnit('SME')
    .build();

  const ceoVvipBothAccess = await authzService.checkPermission(ceoWithVvip, vvipCustomer, 'read');
  console.log(`CEO with VVIP role can access VVIP customer: ${ceoVvipBothAccess.allowed}`); // true

  // Scenario 5: Division head cannot access VVIP customer even if in same division
  console.log('\n=== Scenario 5: Division head without VVIP role ===');
  const divisionHead = new PrincipalBuilder('user:div001')
    .withRoles(['Division'])
    .withBusinessUnit('SME')
    .withDivision('Business Banking L1')
    .build();

  const divVvipAccess = await authzService.checkPermission(divisionHead, vvipCustomer, 'read');
  console.log(`Division head can access VVIP customer in their division: ${divVvipAccess.allowed}`); // false

  const divRegularAccess = await authzService.checkPermission(divisionHead, regularCustomer, 'read');
  console.log(`Division head can access regular customer in their division: ${divRegularAccess.allowed}`); // true

  console.log('\n=== Summary ===');
  console.log('✓ VVIP customers are protected from all users without VVIP role');
  console.log('✓ Only users with VVIP role can access VVIP customers');
  console.log('✓ VVIP restriction overrides all other permissions (CEO, ownership, division, etc.)');
  console.log('✓ Users with VVIP role can access both VVIP and regular customers');
}

// Run the demonstration
if (require.main === module) {
  demonstrateVvipAccess()
    .then(() => {
      console.log('\nVVIP demonstration completed successfully!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Error during VVIP demonstration:', error);
      process.exit(1);
    });
}

export { demonstrateVvipAccess };

