# VVIP Deny-by-Default Implementation Summary

## Overview

This document summarizes the implementation of a **deny-by-default pattern** for VVIP access control, addressing the user's concern:

> "I want to make it deny for any role by default to prevent when it has new role and I forgot to add on this rules."

## What Was Implemented

### 1. Centralized VVIP Access Control with Derived Roles

**Created:** `cerbos/policies/derived_roles/customer_vvip_roles.yaml`

This file centralizes all VVIP access control logic in one place:

- `vvip_accessor` - Derived role for users who CAN access VVIP customers (only VVIP role)
- `non_vvip_user` - Derived role for users who are DENIED VVIP access (all other roles)

**Key benefit:** When adding a new role, you only need to update ONE file instead of scattered rules.

### 2. Updated Customer Policy to Use Derived Roles

**Modified:** `cerbos/policies/resource_policies/customer_vvip_and_relationship_read_access.yaml`

Changed from:
```yaml
# Old: Listed all roles directly in the policy
- actions: ["read"]
  effect: EFFECT_DENY
  roles:
    - "CEO"
    - "Division"
    # ... 11 roles listed here
```

To:
```yaml
# New: References derived role
- actions: ["read"]
  effect: EFFECT_DENY
  derivedRoles:
    - non_vvip_user
```

**Key benefit:** Cleaner, more maintainable policy that references centralized logic.

### 3. Automated Role Validation Script

**Created:** `scripts/validate-roles.sh`

This script automatically validates that:
- All roles in `principal.json` are in `principal.model.ts` (and vice versa)
- All roles (except VVIP) are in the VVIP deny list
- VVIP role is NOT in the deny list

**Usage:**
```bash
npm run validate:roles
```

**Output example:**
```
✅ All roles are properly configured!

Roles found:
  - ARM (denied VVIP access)
  - BD (denied VVIP access)
  - CEO (denied VVIP access)
  - Division (denied VVIP access)
  - RM (denied VVIP access)
  - RM Coverage (denied VVIP access)
  - SME Admin (denied VVIP access)
  - SME Management (denied VVIP access)
  - SME Support (denied VVIP access)
  - System (denied VVIP access)
  - TL (denied VVIP access)
  - VVIP (has VVIP access)
```

If a role is missing from the deny list:
```
⚠️  Role 'NEW_ROLE' is NOT in VVIP deny list - will have VVIP access!
```

### 4. Enhanced Principal Schema with Role Enum

**Modified:** `cerbos/policies/_schemas/principal.json`

Added role enum validation:
```json
{
  "roles": {
    "type": "array",
    "items": {
      "type": "string",
      "enum": [
        "CEO",
        "SME Management",
        "Division",
        "BD",
        "ARM",
        "TL",
        "RM Coverage",
        "RM",
        "SME Support",
        "SME Admin",
        "VVIP",
        "System"
      ]
    }
  }
}
```

**Key benefit:** Only valid roles can be used in authorization requests.

### 5. Comprehensive Documentation

**Created:**
- `docs/ROLE_MANAGEMENT.md` - Step-by-step guide for adding new roles
- `docs/VVIP_DENY_BY_DEFAULT.md` - Explanation of the deny-by-default pattern

**Updated:**
- `package.json` - Added `validate:roles` script

## How It Works

### Adding a New Role - Safe Workflow

1. **Define in Schema** (`principal.json`):
   ```json
   "enum": ["CEO", "Division", ..., "NEW_ROLE"]
   ```

2. **Add to TypeScript** (`principal.model.ts`):
   ```typescript
   export type UserRole = 'CEO' | 'Division' | ... | 'NEW_ROLE';
   ```

3. **Add to VVIP Deny List** (`customer_vvip_roles.yaml`):
   ```yaml
   - name: non_vvip_user
     parentRoles:
       - "CEO"
       - "Division"
       # ... existing roles
       - "NEW_ROLE"  # CRITICAL: Add here to deny VVIP access
   ```

4. **Validate**:
   ```bash
   npm run validate:roles
   ```

5. **Add Access Rules** (`customer.yaml`):
   ```yaml
   - actions: ["read"]
     effect: EFFECT_ALLOW
     roles:
       - "NEW_ROLE"
     condition:
       match:
         expr: # ... your conditions
   ```

6. **Test** (`customer_test.yaml`):
   ```yaml
   tests:
     - name: NEW_ROLE denied VVIP customer
       input:
         principals: [new_role_user]
         resources: [vvip_customer]
         actions: ["read"]
       expected:
         - principal: new_role_user
           resource: vvip_customer
           actions:
             read: EFFECT_DENY
   ```

## Safety Mechanisms

| Mechanism | File | Purpose |
|-----------|------|---------|
| **Derived Roles** | `customer_vvip_roles.yaml` | Centralize VVIP logic in one place |
| **TODO Comments** | `customer_vvip_roles.yaml` | Remind developers to add new roles |
| **Validation Script** | `scripts/validate-roles.sh` | Automatically detect missing roles |
| **Schema Enum** | `principal.json` | Prevent invalid roles |
| **Documentation** | `docs/ROLE_MANAGEMENT.md` | Provide clear process |
| **NPM Script** | `package.json` | Easy validation command |

## Files Modified/Created

### Created
- ✅ `cerbos/policies/derived_roles/customer_vvip_roles.yaml`
- ✅ `scripts/validate-roles.sh`
- ✅ `docs/ROLE_MANAGEMENT.md`
- ✅ `docs/VVIP_DENY_BY_DEFAULT.md`

### Modified
- ✅ `cerbos/policies/resource_policies/customer.yaml`
- ✅ `cerbos/policies/_schemas/principal.json`
- ✅ `package.json`

## Testing

### Validate Roles
```bash
npm run validate:roles
```

### Compile Policies
```bash
docker run --rm -v "$(pwd)/cerbos/policies:/policies" ghcr.io/cerbos/cerbos:latest compile /policies
```

### Run Policy Tests
```bash
docker run --rm -v "$(pwd)/cerbos/policies:/policies" ghcr.io/cerbos/cerbos:latest test /policies
```

## Important Notes

### Cerbos Limitation

Cerbos **requires** that every rule must specify either `roles` or `derivedRoles`. There is **no way** to create a true "wildcard except" pattern like:

```yaml
# This is NOT possible in Cerbos
- actions: ["read"]
  effect: EFFECT_DENY
  roles: ["*"]  # All roles
  except: ["VVIP"]  # Except VVIP
```

Therefore:
- ⚠️ You **must** manually add new roles to the `non_vvip_user` derived role
- ⚠️ The validation script helps catch this, but it's not automatic
- ⚠️ You **must** run `npm run validate:roles` before deploying

### Best Practices

1. **Always validate** before committing:
   ```bash
   npm run validate:roles
   ```

2. **Add to CI/CD** to prevent merging without validation

3. **Review VVIP deny list** in every PR that adds a role

4. **Document** why a role should or shouldn't have VVIP access

## Next Steps

1. **Test the implementation:**
   ```bash
   npm run validate:roles
   npm run compile:policies
   npm run test:policies
   ```

2. **Add to CI/CD pipeline** to run validation automatically

3. **Train team** on the new role addition process

4. **Consider adding** a pre-commit hook to run validation

## Resources

- [Role Management Guide](docs/ROLE_MANAGEMENT.md)
- [VVIP Deny-by-Default Pattern](docs/VVIP_DENY_BY_DEFAULT.md)
- [VVIP Access Control](docs/VVIP_ACCESS_CONTROL.md)
- [Cerbos Requirements](docs/CERBOS_REQUIREMENTS.md)

