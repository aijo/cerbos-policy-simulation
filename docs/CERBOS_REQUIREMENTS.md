# Cerbos Policy Requirements

## Critical Requirement: Roles or Derived Roles Must Be Specified

### The Rule

**Every Cerbos policy rule MUST specify either `roles` or `derivedRoles`.**

You cannot create a rule with only a `condition` - Cerbos will reject it with this error:

```
rule #X does not specify any roles or derived roles to match
```

### ❌ Invalid Example

This will **NOT** work:

```yaml
- actions: ["read"]
  effect: EFFECT_DENY
  condition:
    match:
      expr: has(R.attr.vvip) && R.attr.vvip == true && !("VVIP" in P.roles)
```

**Error:**
```
rule #1 does not specify any roles or derived roles to match
```

### ✅ Valid Examples

#### Option 1: Specify Roles Explicitly

```yaml
- actions: ["read"]
  effect: EFFECT_DENY
  roles:
    - "CEO"
    - "Division"
    - "BD"
    - "ARM"
    - "TL"
    - "RM"
  condition:
    match:
      expr: has(R.attr.vvip) && R.attr.vvip == true
```

#### Option 2: Use Derived Roles

```yaml
# In derived_roles file
derivedRoles:
  name: "customer_roles"
  definitions:
    - name: "non_vvip_user"
      parentRoles: ["CEO", "Division", "BD", "ARM", "TL", "RM"]

# In resource policy
- actions: ["read"]
  effect: EFFECT_DENY
  derivedRoles: ["non_vvip_user"]
  condition:
    match:
      expr: has(R.attr.vvip) && R.attr.vvip == true
```

## Why This Requirement Exists

Cerbos enforces this requirement for several reasons:

1. **Performance**: Cerbos can optimize rule evaluation when roles are specified
2. **Clarity**: Explicit role specification makes policies easier to understand
3. **Safety**: Prevents accidental "catch-all" rules that might have unintended consequences
4. **Indexing**: Cerbos builds an index of policies by role for efficient lookup

## Common Patterns

### Pattern 1: Deny All Except One Role

**Goal:** Deny access to everyone except users with a specific role.

**Solution:** List all roles that should be denied:

```yaml
# Deny all non-VVIP users from accessing VVIP customers
- actions: ["read"]
  effect: EFFECT_DENY
  roles:
    - "CEO"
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

# Allow VVIP role
- actions: ["read"]
  effect: EFFECT_ALLOW
  roles:
    - "VVIP"
```

### Pattern 2: Allow Specific Roles with Conditions

**Goal:** Allow only certain roles to perform an action, with additional conditions.

**Solution:**

```yaml
- actions: ["approve"]
  effect: EFFECT_ALLOW
  roles:
    - "Manager"
    - "Director"
  condition:
    match:
      expr: R.attr.amount < 10000 && R.attr.department == P.attr.department
```

### Pattern 3: Deny Specific Roles

**Goal:** Deny specific roles from performing an action.

**Solution:**

```yaml
- actions: ["delete"]
  effect: EFFECT_DENY
  roles:
    - "Contractor"
    - "Intern"
  condition:
    match:
      expr: R.attr.critical == true
```

## Best Practices

### 1. Always Specify Roles First

When writing a new rule, start by determining which roles it applies to:

```yaml
- actions: ["read"]
  roles: ["Employee", "Manager"]  # Start here
  effect: EFFECT_ALLOW
  condition:                       # Then add conditions
    match:
      expr: ...
```

### 2. Use Derived Roles for Complex Logic

If you have complex role logic, use derived roles:

```yaml
# derived_roles/document_roles.yaml
derivedRoles:
  name: "document_roles"
  definitions:
    - name: "document_approver"
      parentRoles: ["Manager", "Director"]
      condition:
        match:
          expr: P.attr.department == R.attr.department

# resource_policies/document.yaml
- actions: ["approve"]
  effect: EFFECT_ALLOW
  derivedRoles: ["document_approver"]
```

### 3. Document Why Roles Are Listed

Add comments explaining the role list:

```yaml
# VVIP customers are denied to all non-VVIP roles
# Note: Cerbos requires roles to be specified, so we list all non-VVIP roles
- actions: ["read"]
  effect: EFFECT_DENY
  roles:
    - "CEO"
    - "Division"
    # ... etc
```

### 4. Keep Role Lists Updated

When adding new roles to your system, remember to update deny rules:

```yaml
# TODO: Update this list when adding new roles
- actions: ["read"]
  effect: EFFECT_DENY
  roles:
    - "CEO"
    - "Division"
    - "BD"
    # Add new roles here
```

## Troubleshooting

### Error: "rule does not specify any roles or derived roles to match"

**Cause:** You have a rule with only a condition, no roles.

**Fix:** Add `roles` or `derivedRoles` to the rule:

```yaml
# Before (broken)
- actions: ["read"]
  effect: EFFECT_DENY
  condition:
    match:
      expr: R.attr.sensitive == true

# After (fixed)
- actions: ["read"]
  effect: EFFECT_DENY
  roles: ["User", "Guest"]  # Added roles
  condition:
    match:
      expr: R.attr.sensitive == true
```

### Error: "unknown role"

**Cause:** You specified a role that doesn't exist in your principal schema.

**Fix:** Check your principal schema and ensure all roles are defined:

```json
// principal.json
{
  "roles": {
    "type": "array",
    "items": {
      "type": "string",
      "enum": ["CEO", "Division", "BD", "ARM", "TL", "RM", "VVIP"]
    }
  }
}
```

## Resources

- [Cerbos Policy Documentation](https://docs.cerbos.dev/cerbos/latest/policies/)
- [Cerbos Derived Roles](https://docs.cerbos.dev/cerbos/latest/policies/derived_roles.html)
- [Cerbos Conditions](https://docs.cerbos.dev/cerbos/latest/policies/conditions.html)

