# VVIP Access Control

## Overview

The VVIP (Very Very Important Person) access control feature implements a priority-based deny rule that restricts access to sensitive customer data marked with the `vvip` flag. This ensures that only users with the explicit `VVIP` role can access these customers, regardless of any other permissions they might have.

## Key Features

- **Priority Deny Rule**: VVIP customers are denied to all users by default, even if they would normally have access through other rules
- **Explicit VVIP Role Required**: Only users with the `VVIP` role can access VVIP customers
- **Overrides All Permissions**: Even CEOs and relationship managers cannot access VVIP customers unless they have the VVIP role
- **Blocks Cascading Access**: VVIP customers are denied even if accessed through company relationships

## Implementation Details

### 1. Customer Schema Enhancement

Added `vvip` boolean flag to the customer schema:

```json
{
  "vvip": {
    "type": "boolean",
    "description": "VVIP flag - restricts access to users with VVIP role only"
  }
}
```

### 2. New VVIP Role

Added `VVIP` to the list of available user roles in `src/models/principal.model.ts`:

```typescript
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
```

### 3. Priority Policy Rules

The customer policy (`cerbos/policies/resource_policies/customer_vvip_and_relationship_read_access.yaml`) now includes:

**Priority Deny Rule (First Rule):**
```yaml
# PRIORITY RULE: Deny access to VVIP customers for all users without VVIP role
# Note: Cerbos requires roles to be specified, so we list all non-VVIP roles
- actions: ["read"]
  effect: EFFECT_DENY
  roles:
    - "CEO"
    - "SME Management"
    - "Division"
    - "BD"
    - "ARM"
    - "TL"
    - "RM Coverage"
    - "RM"
    - "SME Support"
    - "SME Admin"
    - "System"
  condition:
    match:
      expr: has(R.attr.vvip) && R.attr.vvip == true
```

**Important:** Cerbos requires that every rule must specify either `roles` or `derivedRoles`. We list all non-VVIP roles explicitly to deny them access to VVIP customers.

**VVIP Allow Rule (Second Rule):**
```yaml
# VVIP role can access VVIP customers
- actions: ["read"]
  effect: EFFECT_ALLOW
  roles:
    - "VVIP"
```

### 4. Resource Model Update

Added `vvip` field to `CustomerAttributes` interface and `withVvip()` method to `CustomerResourceBuilder`:

```typescript
export interface CustomerAttributes extends ResourceAttributes {
  owner: CustomerOwnerAttributes;
  oc_code: string | number;
  segment?: string;
  vvip?: boolean;
  related_companies?: UserCompanyRelationship[];
}

// In CustomerResourceBuilder
withVvip(vvip: boolean): this {
  return this.withAttribute('vvip', vvip);
}
```

## Usage Examples

### Creating a VVIP Customer

```typescript
import { CustomerResourceBuilder } from './models/resource.model';

const vvipCustomer = new CustomerResourceBuilder('customer:vip001')
  .withOcCode('9999')
  .withVvip(true)  // Mark as VVIP
  .withOwner({
    id: 'user:U01',
    role: 'CEO',
    bu: 'SME',
    division: 'Business Banking L1',
  })
  .build();
```

### Creating a User with VVIP Role

```typescript
import { PrincipalBuilder } from './models/principal.model';

const vvipUser = new PrincipalBuilder('user:vip_manager')
  .withRoles(['VVIP'])
  .withBusinessUnit('SME')
  .build();

// User with multiple roles including VVIP
const ceoWithVvip = new PrincipalBuilder('user:ceo_vip')
  .withRoles(['CEO', 'VVIP'])
  .withBusinessUnit('SME')
  .build();
```

### Checking VVIP Access

```typescript
// Regular CEO cannot access VVIP customer
const ceoPrincipal = new PrincipalBuilder('user:ceo')
  .withRoles(['CEO'])
  .withBusinessUnit('SME')
  .build();

const result1 = await authorizationService.checkPermission(
  ceoPrincipal,
  vvipCustomer,
  'read'
);
// result1.allowed = false (DENIED)

// VVIP user can access VVIP customer
const result2 = await authorizationService.checkPermission(
  vvipUser,
  vvipCustomer,
  'read'
);
// result2.allowed = true (ALLOWED)
```

## Test Coverage

Comprehensive tests have been added to `cerbos/tests/customer_test.yaml`:

1. **VVIP customer denied to CEO without VVIP role**
2. **VVIP customer denied to Division head**
3. **VVIP customer denied to RM owner**
4. **VVIP customer denied even with company relationship**
5. **VVIP role can access VVIP customer**
6. **CEO with VVIP role can access VVIP customer**
7. **VVIP role can access regular customers**

## Security Considerations

1. **Explicit Assignment**: The VVIP role must be explicitly assigned to users who need access to VVIP customers
2. **No Bypass**: There is no way to bypass the VVIP restriction through other permissions or relationships
3. **Audit Trail**: All access attempts to VVIP customers should be logged for compliance
4. **Role Management**: VVIP role assignment should be tightly controlled and audited

## Best Practices

1. **Minimal Assignment**: Only assign VVIP role to users who absolutely need access to VVIP customers
2. **Regular Review**: Periodically review users with VVIP role to ensure they still require access
3. **Clear Marking**: Clearly mark customers as VVIP only when necessary
4. **Documentation**: Document the reason for marking a customer as VVIP
5. **Monitoring**: Monitor and alert on VVIP customer access patterns

