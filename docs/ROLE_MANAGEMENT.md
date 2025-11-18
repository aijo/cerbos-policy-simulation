# Role Management Guide

## Overview

This guide explains how to safely add new roles to the system while maintaining VVIP access control and other security policies.

## The Challenge

When you add a new role to your system, you need to ensure that:
1. The role is properly defined in the principal schema
2. The role is added to appropriate policy rules
3. **CRITICAL**: The role is denied VVIP access by default (unless explicitly granted)

**Problem:** If you forget to add a new role to the VVIP deny list, that role will have unrestricted access to VVIP customers!

## Solution: Centralized Role Management

We use **derived roles** to centralize the VVIP access control logic in one place.

### File Structure

```
cerbos/policies/
├── derived_roles/
│   └── customer_vvip_roles.yaml    # VVIP access control logic
├── resource_policies/
│   └── customer_vvip_and_relationship_read_access.yaml                # References derived roles
└── _schemas/
    └── principal_attributes_schema.json               # Role definitions
```

## Adding a New Role - Checklist

When adding a new role to your system, follow this checklist:

### ✅ Step 1: Define the Role in Principal Schema

**File:** `cerbos/policies/_schemas/principal_attributes_schema.json`

```json
{
  "roles": {
    "type": "array",
    "items": {
      "type": "string",
      "enum": [
        "CEO",
        "Division",
        "BD",
        "ARM",
        "TL",
        "RM Coverage",
        "RM",
        "SME Support",
        "SME Admin",
        "SME Management",
        "VVIP",
        "System",
        "NEW_ROLE"  // Add your new role here
      ]
    }
  }
}
```

### ✅ Step 2: Add Role to TypeScript Model

**File:** `src/models/principal.model.ts`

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
  | 'System'
  | 'NEW_ROLE';  // Add your new role here
```

### ✅ Step 3: Add Role to VVIP Deny List (CRITICAL!)

**File:** `cerbos/policies/derived_roles/customer_vvip_roles.yaml`

```yaml
- name: non_vvip_user
  parentRoles:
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
    - "NEW_ROLE"  # Add your new role here to deny VVIP access by default
```

**⚠️ IMPORTANT:** If you skip this step, the new role will have unrestricted access to VVIP customers!

### ✅ Step 4: Add Role-Specific Access Rules

**File:** `cerbos/policies/resource_policies/customer_vvip_and_relationship_read_access.yaml`

Add specific rules for what the new role can access:

```yaml
# Example: New role can read customers in their division
- actions: ["read"]
  effect: EFFECT_ALLOW
  roles:
    - "NEW_ROLE"
  condition:
    match:
      expr: R.attr.owner.division == P.attr.division
```

### ✅ Step 5: Update Tests

**File:** `cerbos/tests/customer_test.yaml`

Add test cases for the new role:

```yaml
principals:
  new_role_user:
    id: user:NR01
    roles: ["NEW_ROLE"]
    attr:
      bu: SME
      division: "Business Banking L1"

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

### ✅ Step 6: Compile and Test

```bash
# Compile policies
docker run --rm -v "$(pwd)/cerbos/policies:/policies" ghcr.io/cerbos/cerbos:latest compile /policies

# Run tests
docker run --rm -v "$(pwd)/cerbos/policies:/policies" ghcr.io/cerbos/cerbos:latest test /policies
```

## Quick Reference: Files to Update

| File | Purpose | Required? |
|------|---------|-----------|
| `cerbos/policies/_schemas/principal_attributes_schema.json` | Define role in schema | ✅ Yes |
| `src/models/principal.model.ts` | TypeScript type definition | ✅ Yes |
| `cerbos/policies/derived_roles/customer_vvip_roles.yaml` | **VVIP deny list** | ✅ **CRITICAL** |
| `cerbos/policies/resource_policies/customer_vvip_and_relationship_read_access.yaml` | Role-specific access rules | ✅ Yes |
| `cerbos/tests/customer_test.yaml` | Test cases | ✅ Recommended |

## Granting VVIP Access to a Role

If you want a new role to have VVIP access:

### Option 1: Add to VVIP Accessor (Recommended)

**File:** `cerbos/policies/derived_roles/customer_vvip_roles.yaml`

```yaml
- name: vvip_accessor
  parentRoles:
    - "VVIP"
    - "NEW_ROLE_WITH_VVIP_ACCESS"  # Add here
```

### Option 2: Users Can Have Multiple Roles

Users can have both their primary role and the VVIP role:

```typescript
const user = new PrincipalBuilder('user:123')
  .withRoles(['NEW_ROLE', 'VVIP'])  // Multiple roles
  .build();
```

## Automation Ideas

### Pre-commit Hook

Create a script to check if new roles are added to all required files:

```bash
#!/bin/bash
# .git/hooks/pre-commit

# Check if principal_attributes_schema.json was modified
if git diff --cached --name-only | grep -q "principal_attributes_schema.json"; then
  echo "⚠️  Principal schema modified!"
  echo "📋 Checklist:"
  echo "  [ ] Added role to principal_attributes_schema.json enum"
  echo "  [ ] Added role to principal.model.ts"
  echo "  [ ] Added role to customer_vvip_roles.yaml (non_vvip_user)"
  echo "  [ ] Added role-specific rules to customer_vvip_and_relationship_read_access.yaml"
  echo "  [ ] Added test cases"
  echo ""
  read -p "Have you completed the checklist? (y/n) " -n 1 -r
  echo
  if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    exit 1
  fi
fi
```

### Documentation Template

When adding a new role, create a document:

```markdown
# New Role: [ROLE_NAME]

## Purpose
[Why this role exists]

## Permissions
- Can read: [...]
- Can write: [...]
- VVIP access: [Yes/No]

## Files Updated
- [x] principal_attributes_schema.json
- [x] principal.model.ts
- [x] customer_vvip_roles.yaml
- [x] customer_vvip_and_relationship_read_access.yaml
- [x] customer_test.yaml

## Test Results
[Paste test results]
```

## Common Mistakes

### ❌ Mistake 1: Forgetting VVIP Deny List

**Problem:** New role has unrestricted VVIP access

**Solution:** Always add new roles to `non_vvip_user` in `customer_vvip_roles.yaml`

### ❌ Mistake 2: Not Testing

**Problem:** Role doesn't work as expected in production

**Solution:** Always add test cases and run them before deploying

### ❌ Mistake 3: Inconsistent Role Names

**Problem:** Role name differs between schema and code

**Solution:** Use exact same string in all files (case-sensitive!)

## Best Practices

1. **Document the role** before implementing it
2. **Follow the checklist** every time
3. **Write tests first** (TDD approach)
4. **Review with team** before merging
5. **Test in staging** before production
6. **Monitor access logs** after deployment

## Resources

- [Cerbos Derived Roles Documentation](https://docs.cerbos.dev/cerbos/latest/policies/derived_roles.html)
- [VVIP Access Control Guide](./VVIP_ACCESS_CONTROL.md)
- [Cerbos Requirements](./CERBOS_REQUIREMENTS.md)

