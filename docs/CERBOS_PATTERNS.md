# Cerbos Policy Patterns

This document provides common patterns and best practices for writing Cerbos policies.

## Wildcard Role Patterns

### Pattern 1: Deny All Except Specific Role

**Important:** Cerbos requires that every rule must specify either `roles` or `derivedRoles`. You cannot have a rule with only a condition.

**Approach:** List all roles that should be denied:

```yaml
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
```

**Advantages:**
- ✅ Explicit and clear which roles are affected
- ✅ Complies with Cerbos requirements
- ✅ Easy to audit

**Disadvantages:**
- ⚠️ Must update when adding new roles
- ⚠️ More verbose

**Use Cases:**
- Restricting access to sensitive data
- Implementing priority deny rules
- Creating exception-based access control

### Pattern 2: Using Derived Roles (Alternative)

Create a derived role for users who should have access, then deny everyone else:

```yaml
# In derived_roles file
derivedRoles:
  name: "vvip_roles"
  definitions:
    - name: "vvip_accessor"
      parentRoles: ["VVIP"]

# In resource policy
- actions: ["read"]
  effect: EFFECT_DENY
  roles:
    - "CEO"
    - "Division"
    - "BD"
    # ... other roles
  condition:
    match:
      expr: has(R.attr.vvip) && R.attr.vvip == true

- actions: ["read"]
  effect: EFFECT_ALLOW
  derivedRoles: ["vvip_accessor"]
```

**Advantages:**
- ✅ More flexible for complex scenarios
- ✅ Can combine multiple conditions

**Disadvantages:**
- ⚠️ More complex setup
- ⚠️ Still requires listing roles in deny rule

**Use Cases:**
- Complex access patterns
- When you need conditional role assignment

## Role Checking Patterns

### Check if Principal Has a Specific Role

```yaml
condition:
  match:
    expr: "VVIP" in P.roles
```

### Check if Principal Has Any of Multiple Roles

```yaml
condition:
  match:
    expr: P.roles.exists(r, r in ["CEO", "Division", "BD"])
```

### Check if Principal Has All Required Roles

```yaml
condition:
  match:
    expr: "CEO" in P.roles && "VVIP" in P.roles
```

### Check if Principal Does NOT Have a Role

```yaml
condition:
  match:
    expr: !("VVIP" in P.roles)
```

## Priority Rule Patterns

### Pattern: Deny First, Then Allow

Place deny rules before allow rules to create exceptions:

```yaml
rules:
  # 1. Deny rule (evaluated first)
  - actions: ["read"]
    effect: EFFECT_DENY
    condition:
      match:
        expr: R.attr.sensitive == true && !("ADMIN" in P.roles)

  # 2. Allow rule for admins
  - actions: ["read"]
    effect: EFFECT_ALLOW
    roles: ["ADMIN"]

  # 3. Other allow rules
  - actions: ["read"]
    effect: EFFECT_ALLOW
    roles: ["USER"]
    condition:
      match:
        expr: R.attr.public == true
```

**Evaluation Order:**
1. If resource is sensitive AND user is not ADMIN → DENY (stops here)
2. If user is ADMIN → ALLOW
3. If user is USER and resource is public → ALLOW

## Attribute-Based Patterns

### Pattern: Multiple Conditions with AND

```yaml
condition:
  match:
    expr: |
      R.attr.status == "published" &&
      R.attr.department == P.attr.department &&
      P.attr.clearance_level >= R.attr.required_clearance
```

### Pattern: Multiple Conditions with OR

```yaml
condition:
  match:
    expr: |
      R.attr.owner == P.id ||
      R.attr.department == P.attr.department ||
      "ADMIN" in P.roles
```

### Pattern: Complex Nested Conditions

```yaml
condition:
  match:
    expr: |
      (R.attr.status == "published" && R.attr.public == true) ||
      (R.attr.owner == P.id) ||
      (R.attr.department == P.attr.department && P.attr.level >= 5)
```

## Array and List Patterns

### Check if Value is in Array

```yaml
condition:
  match:
    expr: R.attr.owner.role in ["TL", "RM"]
```

### Check if Array Contains Element

```yaml
condition:
  match:
    expr: P.attr.departments.exists(d, d == R.attr.department)
```

### Check if Any Element Matches Condition

```yaml
condition:
  match:
    expr: |
      R.attr.related_companies.exists(rel,
        rel.relationship_type in ["business_owner", "shareholder"]
      )
```

## Field Existence Patterns

### Check if Field Exists

```yaml
condition:
  match:
    expr: has(R.attr.vvip)
```

### Check if Field Exists and Has Value

```yaml
condition:
  match:
    expr: has(R.attr.vvip) && R.attr.vvip == true
```

### Safe Navigation with Existence Check

```yaml
condition:
  match:
    expr: has(R.attr.owner.division) && R.attr.owner.division == P.attr.division
```

## Best Practices

### 1. Always Specify Roles or Derived Roles
✅ **Do:**
```yaml
- actions: ["read"]
  effect: EFFECT_DENY
  roles: ["USER", "MANAGER", "SUPERVISOR"]
  condition:
    match:
      expr: R.attr.sensitive == true
```

❌ **Don't:**
```yaml
- actions: ["read"]
  effect: EFFECT_DENY
  condition:
    match:
      expr: R.attr.sensitive == true && !("ADMIN" in P.roles)
# This will fail - Cerbos requires roles or derivedRoles
```

### 2. Place Deny Rules First
Deny rules should come before allow rules to ensure they take precedence.

### 3. Use Descriptive Comments
```yaml
# PRIORITY RULE: Deny access to VVIP customers for all users without VVIP role
# This rule takes precedence over all other rules including CEO access
```

### 4. Keep Conditions Simple
Break complex conditions into multiple rules when possible.

### 5. Use has() for Optional Fields
Always check field existence before accessing nested properties.

### 6. Test Edge Cases
Write tests for:
- Users with multiple roles
- Missing attributes
- Boundary conditions
- Negative cases (denials)

## Common Mistakes to Avoid

❌ **Mistake 1: Not checking field existence**
```yaml
expr: R.attr.owner.division == P.attr.division  # May fail if division doesn't exist
```

✅ **Correct:**
```yaml
expr: has(R.attr.owner.division) && R.attr.owner.division == P.attr.division
```

❌ **Mistake 2: Not specifying roles in a rule**
```yaml
# This will fail to compile
- actions: ["read"]
  effect: EFFECT_DENY
  condition:
    match:
      expr: R.attr.vvip == true && !("VVIP" in P.roles)
```

✅ **Correct:**
```yaml
# Must specify roles
- actions: ["read"]
  effect: EFFECT_DENY
  roles: ["CEO", "Division", "BD", "ARM", "TL", "RM"]
  condition:
    match:
      expr: R.attr.vvip == true
```

❌ **Mistake 3: Allow rules before deny rules**
```yaml
# Wrong order - allow might match before deny
- effect: EFFECT_ALLOW
  roles: ["USER"]
- effect: EFFECT_DENY
  condition: { ... }
```

✅ **Correct:**
```yaml
# Deny rules first
- effect: EFFECT_DENY
  condition: { ... }
- effect: EFFECT_ALLOW
  roles: ["USER"]
```

## Resources

- [Cerbos Policy Documentation](https://docs.cerbos.dev/cerbos/latest/policies/)
- [CEL Language Specification](https://github.com/google/cel-spec)
- [Cerbos Conditions Guide](https://docs.cerbos.dev/cerbos/latest/policies/conditions.html)

