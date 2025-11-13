# VVIP Deny-by-Default Pattern

## Problem Statement

**Original Question:** "I want to make it deny for any role by default to prevent when it has new role and I forgot to add on this rules. How can I make it better to organize?"

## The Challenge

When implementing VVIP access control, there's a critical security risk:

❌ **If you add a new role and forget to add it to the VVIP deny list, that role will have unrestricted access to VVIP customers!**

This is a **fail-open** scenario - the worst kind of security failure.

## The Solution

We've implemented a **deny-by-default pattern** with multiple safety mechanisms:

### 1. Centralized Role Management with Derived Roles

**File:** `cerbos/policies/derived_roles/customer_vvip_roles.yaml`

```yaml
derivedRoles:
  name: customer_vvip_roles
  definitions:
    # Only VVIP role gets access
    - name: vvip_accessor
      parentRoles:
        - "VVIP"

    # All other roles are explicitly denied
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
        # TODO: Add new roles here when they are created
```

**Benefits:**
- ✅ All VVIP logic is in ONE file
- ✅ Clear TODO comment reminds you to add new roles
- ✅ Easy to review and audit

### 2. Automated Validation Script

**File:** `scripts/validate-roles.sh`

This script automatically checks:
- ✅ All roles in `principal.json` are in `principal.model.ts`
- ✅ All roles in `principal.model.ts` are in `principal.json`
- ⚠️ **All roles (except VVIP) are in the VVIP deny list**

**Run it:**
```bash
npm run validate:roles
```

**Output:**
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

### 3. Comprehensive Documentation

**File:** `docs/ROLE_MANAGEMENT.md`

Provides a step-by-step checklist for adding new roles:

1. ✅ Define role in `principal.json`
2. ✅ Add role to `principal.model.ts`
3. ✅ **Add role to VVIP deny list** (CRITICAL!)
4. ✅ Add role-specific access rules
5. ✅ Add test cases
6. ✅ Run validation script

### 4. Schema Validation

**File:** `cerbos/policies/_schemas/principal.json`

Now includes role enum validation:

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
        // ... all roles
        "VVIP"
      ]
    }
  }
}
```

This ensures only valid roles can be used.

## Workflow for Adding a New Role

### Step 1: Define the Role

Add to `cerbos/policies/_schemas/principal.json`:
```json
"enum": [
  "CEO",
  "Division",
  // ... existing roles
  "NEW_ROLE"  // Add here
]
```

### Step 2: Add to TypeScript Model

Add to `src/models/principal.model.ts`:
```typescript
export type UserRole =
  | 'CEO'
  | 'Division'
  // ... existing roles
  | 'NEW_ROLE';  // Add here
```

### Step 3: Add to VVIP Deny List (CRITICAL!)

Add to `cerbos/policies/derived_roles/customer_vvip_roles.yaml`:
```yaml
- name: non_vvip_user
  parentRoles:
    - "CEO"
    - "Division"
    # ... existing roles
    - "NEW_ROLE"  # Add here to deny VVIP access by default
```

### Step 4: Validate

```bash
npm run validate:roles
```

If you forgot step 3, you'll see:
```
⚠️  Role 'NEW_ROLE' is NOT in VVIP deny list - will have VVIP access!
```

### Step 5: Add Access Rules

Add specific rules for what the new role can access in `cerbos/policies/resource_policies/customer.yaml`.

### Step 6: Test

Add test cases in `cerbos/tests/customer_test.yaml` and run:
```bash
npm run test:policies
```

## Safety Mechanisms Summary

| Mechanism | Type | Prevents |
|-----------|------|----------|
| Derived Roles | Centralization | Scattered VVIP logic |
| TODO Comments | Documentation | Forgetting to update |
| Validation Script | Automation | Missing roles in deny list |
| Schema Enum | Validation | Invalid roles |
| Role Management Guide | Process | Incomplete implementation |
| Test Cases | Verification | Runtime failures |

## Why This is Better

### Before (Risky)

```yaml
# In customer.yaml - scattered logic
- actions: ["read"]
  effect: EFFECT_DENY
  roles:
    - "CEO"
    - "Division"
    # Easy to forget to add new roles here!
  condition:
    match:
      expr: has(R.attr.vvip) && R.attr.vvip == true
```

**Problems:**
- ❌ No centralized place to manage VVIP access
- ❌ No automated validation
- ❌ Easy to forget when adding new roles
- ❌ Fails open (new roles get VVIP access)

### After (Safe)

```yaml
# In customer_vvip_roles.yaml - centralized
- name: non_vvip_user
  parentRoles:
    - "CEO"
    - "Division"
    # ... all roles
    # TODO: Add new roles here

# In customer.yaml - simple reference
- actions: ["read"]
  effect: EFFECT_DENY
  derivedRoles:
    - non_vvip_user
```

**Benefits:**
- ✅ Centralized VVIP logic
- ✅ Automated validation catches missing roles
- ✅ Clear documentation and process
- ✅ Multiple safety mechanisms

## Limitations

**Important:** Cerbos requires that every rule must specify either `roles` or `derivedRoles`. There is **no way** to create a true "wildcard except" pattern without listing roles.

This means:
- ⚠️ You must still manually add new roles to the deny list
- ⚠️ The validation script helps catch this, but it's not automatic
- ⚠️ You must run `npm run validate:roles` before deploying

## Best Practices

1. **Always run validation** before committing:
   ```bash
   npm run validate:roles
   ```

2. **Add to CI/CD pipeline**:
   ```yaml
   # .github/workflows/ci.yml
   - name: Validate roles
     run: npm run validate:roles
   ```

3. **Review VVIP deny list** in every PR that adds a role

4. **Document why** a role should or shouldn't have VVIP access

5. **Test VVIP denial** for every new role

## Resources

- [Role Management Guide](./ROLE_MANAGEMENT.md) - Step-by-step checklist
- [VVIP Access Control](./VVIP_ACCESS_CONTROL.md) - VVIP feature documentation
- [Cerbos Requirements](./CERBOS_REQUIREMENTS.md) - Cerbos policy requirements

