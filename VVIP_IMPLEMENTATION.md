# VVIP Access Control Implementation Summary

## Overview

This document summarizes the implementation of the VVIP (Very Very Important Person) access control feature, which provides priority-based deny rules to restrict access to sensitive customer data.

## Implementation Date

2025-11-12

## Changes Made

### 1. Schema Updates

#### Customer Schema (`cerbos/policies/_schemas/customer.json`)
- **Added**: `vvip` boolean field to customer schema
- **Purpose**: Flag to mark customers as VVIP, restricting access to users with VVIP role only
- **Location**: Lines 13-16

```json
"vvip": {
  "type": "boolean",
  "description": "VVIP flag - restricts access to users with VVIP role only"
}
```

### 2. Role Updates

#### Principal Model (`src/models/principal.model.ts`)
- **Added**: `VVIP` role to the `UserRole` type
- **Location**: Line 16
- **Purpose**: New role that grants access to VVIP customers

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
  | 'VVIP'  // NEW
  | 'System';
```

### 3. Policy Updates

#### Customer Resource Policy (`cerbos/policies/resource_policies/customer.yaml`)
- **Added**: Two new priority rules at the top of the rules section (lines 13-38)

**Rule 1: Priority Deny Rule**
- Denies access to VVIP customers for all non-VVIP users
- Lists all non-VVIP roles explicitly (required by Cerbos)
- Condition: `has(R.attr.vvip) && R.attr.vvip == true`
- **Important**: Cerbos requires that every rule must specify either `roles` or `derivedRoles`

**Rule 2: VVIP Allow Rule**
- Allows users with VVIP role to access VVIP customers
- No conditions - VVIP role grants full access

### 4. Resource Model Updates

#### Resource Model (`src/models/resource.model.ts`)
- **Added**: `vvip` field to `CustomerAttributes` interface (line 45)
- **Added**: `withVvip()` method to `CustomerResourceBuilder` class (lines 152-154)

```typescript
export interface CustomerAttributes extends ResourceAttributes {
  owner: CustomerOwnerAttributes;
  oc_code: string | number;
  segment?: string;
  vvip?: boolean;  // NEW
  related_companies?: UserCompanyRelationship[];
}

// In CustomerResourceBuilder
withVvip(vvip: boolean): this {
  return this.withAttribute('vvip', vvip);
}
```

### 5. Test Updates

#### Customer Policy Tests (`cerbos/tests/customer_test.yaml`)
- **Added**: 2 new test principals (lines 74-84)
  - `vvip_user`: User with only VVIP role
  - `ceo_with_vvip`: User with both CEO and VVIP roles

- **Added**: 2 new test resources (lines 216-251)
  - `vvip_customer`: VVIP customer owned by CEO
  - `vvip_customer_with_company`: VVIP customer with company relationship

- **Added**: 7 new test cases (lines 383-466)
  1. VVIP customer denied to CEO without VVIP role
  2. VVIP customer denied to Division head
  3. VVIP customer denied to RM owner
  4. VVIP customer denied even with company relationship
  5. VVIP role can access VVIP customer
  6. CEO with VVIP role can access VVIP customer
  7. VVIP role can access regular customers

### 6. Documentation

#### New Documentation Files
1. **`docs/VVIP_ACCESS_CONTROL.md`**
   - Comprehensive guide to VVIP access control
   - Implementation details
   - Usage examples
   - Security considerations
   - Best practices

2. **`examples/vvip-example.ts`**
   - Runnable example demonstrating VVIP access control
   - 5 scenarios covering different use cases
   - Can be executed with `ts-node examples/vvip-example.ts`

#### Updated Documentation
1. **`README.md`**
   - Added VVIP Access Control section under Common Patterns
   - Includes quick examples and policy rules
   - Links to detailed documentation

## How It Works

### Priority Rule Evaluation

Cerbos evaluates rules in order. The VVIP rules are placed at the top to ensure they take precedence:

1. **First Rule (DENY)**: If customer has `vvip: true` AND user doesn't have VVIP role → DENY
2. **Second Rule (ALLOW)**: If user has VVIP role → ALLOW
3. **Remaining Rules**: Standard access rules (CEO, Division, RM, etc.)

### Access Matrix

| User Role | VVIP Customer | Regular Customer |
|-----------|---------------|------------------|
| CEO (no VVIP) | ❌ DENIED | ✅ ALLOWED |
| Division (no VVIP) | ❌ DENIED | ✅ ALLOWED (if in division) |
| RM (no VVIP) | ❌ DENIED | ✅ ALLOWED (if owner) |
| VVIP | ✅ ALLOWED | ✅ ALLOWED |
| CEO + VVIP | ✅ ALLOWED | ✅ ALLOWED |

## Testing

Run the policy tests to verify VVIP implementation:

```bash
# Compile policies
npm run compile:policies

# Run policy tests
npm run test:policies

# Run example
ts-node examples/vvip-example.ts
```

## Security Implications

1. **No Bypass**: There is no way to bypass VVIP restriction without the VVIP role
2. **Explicit Assignment**: VVIP role must be explicitly assigned
3. **Audit Trail**: All VVIP access should be logged and monitored
4. **Role Management**: VVIP role assignment should be tightly controlled

## Future Enhancements

Potential improvements for consideration:

1. **Time-based VVIP Access**: Temporary VVIP role assignments
2. **VVIP Levels**: Multiple levels of VVIP access (VVIP1, VVIP2, etc.)
3. **Audit Alerts**: Real-time alerts for VVIP customer access
4. **Access Requests**: Workflow for requesting temporary VVIP access
5. **VVIP Metadata**: Additional attributes for VVIP customers (reason, expiry, etc.)

## Rollback Plan

If issues arise, rollback by:

1. Remove VVIP rules from `cerbos/policies/resource_policies/customer.yaml` (lines 13-38)
2. Remove `vvip` field from `cerbos/policies/_schemas/customer.json` (lines 13-16)
3. Remove `VVIP` role from `src/models/principal.model.ts` (line 16)
4. Restart Cerbos: `npm run docker:down && npm run docker:up`

## Contact

For questions or issues related to VVIP access control, please refer to:
- Documentation: `docs/VVIP_ACCESS_CONTROL.md`
- Example: `examples/vvip-example.ts`
- Tests: `cerbos/tests/customer_test.yaml`

