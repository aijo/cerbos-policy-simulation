# Roles in Cerbos - Complete Guide

## Understanding Roles in Cerbos

In Cerbos, roles **don't need to be explicitly defined** in a separate configuration file. Instead, roles are:
- **String identifiers** (like "employee", "manager", "admin")
- **Assigned to principals** (users) when they authenticate
- **Referenced in policies** to grant permissions

Think of roles as **labels** you attach to users, and then use those labels in your authorization rules.

## Current Roles in This Project

### 1. Available Roles

Defined in `src/models/principal.model.ts:7`:

```typescript
export type UserRole = 'employee' | 'manager' | 'admin' | 'system';
```

| Role | Description |
|------|-------------|
| `employee` | Standard employee with basic access |
| `manager` | Manager with elevated permissions (can approve, manage department) |
| `admin` | Administrator with full access to all resources |
| `system` | System/service account for automated processes |

### 2. Where Roles Are Used

#### In Policies (cerbos/policies/resource_policies/document.yaml)

```yaml
# Read access rules
- actions: ["read", "view"]
  effect: EFFECT_ALLOW
  roles:
    - "employee"    # Any employee can read
    - "manager"     # Managers can read
    - "admin"       # Admins can read
  condition:
    match:
      expr: |
        R.attr.status == "published" ||
        R.attr.owner == P.id ||
        P.attr.department == R.attr.department
```

#### In Your Application Code

When a user logs in, you assign roles to them:

```typescript
import { createPrincipal } from './models/principal.model';

// After authentication, create principal with roles
const principal = createPrincipal('user:alice', ['employee'], {
  department: 'engineering',
  clearance_level: 'internal',
  employment_type: 'full_time',
});

// Manager example
const manager = createPrincipal('user:bob', ['manager'], {
  department: 'engineering',
  clearance_level: 'confidential',
  employment_type: 'full_time',
  managed_departments: ['engineering'],
});

// Admin example
const admin = createPrincipal('user:charlie', ['admin'], {
  department: 'it',
  clearance_level: 'secret',
  employment_type: 'full_time',
});
```

## How Role Assignment Works

### Step 1: User Authentication
When a user logs in to your application:

```typescript
// Example authentication middleware (src/index.ts)
app.use((req: any, res, next) => {
  // After JWT/session verification
  const user = verifyToken(req.headers.authorization);

  // Attach user info with roles
  req.user = {
    id: user.id,
    roles: user.roles,  // From your database: ['employee', 'manager']
    department: user.department,
    clearanceLevel: user.clearanceLevel,
    // ... other attributes
  };

  next();
});
```

### Step 2: Role to Principal Conversion
The middleware converts the authenticated user to a Cerbos Principal:

```typescript
// src/middleware/authz.middleware.ts
function defaultPrincipalExtractor(req: Request): Principal {
  const user = (req as any).user;

  return {
    id: user.id,
    roles: user.roles,  // Roles from authentication
    attr: {
      department: user.department,
      clearance_level: user.clearanceLevel,
      employment_type: user.employmentType,
      // ... other attributes
    },
  };
}
```

### Step 3: Cerbos Evaluates Policies
Cerbos checks if the principal's roles match the policy rules:

```yaml
# Policy checks: Does principal have "employee" role?
roles:
  - "employee"
  - "manager"

# If user has either role, policy rule applies
```

## Adding New Roles

To add a new role (e.g., "contractor"):

### 1. Update TypeScript Type
**File:** `src/models/principal.model.ts`

```typescript
export type UserRole = 'employee' | 'manager' | 'admin' | 'system' | 'contractor';
```

### 2. Create Policy Rules for the New Role
**File:** `cerbos/policies/resource_policies/document.yaml`

```yaml
# Contractors can only read public documents
- actions: ["read"]
  effect: EFFECT_ALLOW
  roles:
    - "contractor"
  condition:
    match:
      expr: R.attr.confidentiality == "public"
```

### 3. Assign Role to Users
In your application code:

```typescript
const contractor = createPrincipal('user:dave', ['contractor'], {
  department: 'external',
  clearance_level: 'public',
  employment_type: 'contractor',
});
```

### 4. Test the New Role
**File:** `cerbos/tests/document_test.yaml`

```yaml
principals:
  contractor:
    id: user:dave
    roles:
      - contractor
    attr:
      department: external
      clearance_level: public
      employment_type: contractor

tests:
  - name: Contractor can only read public documents
    input:
      principals:
        - contractor
      resources:
        - document_public
      actions:
        - read
    expected:
      - principal: contractor
        resource: document_public
        actions:
          read: EFFECT_ALLOW
```

## Role Hierarchy

Roles in Cerbos are **flat** by default. However, you can create hierarchy using:

### 1. Parent Roles in Derived Roles

```yaml
# cerbos/policies/derived_roles/document_roles.yaml
derivedRoles:
  name: "document_roles"
  definitions:
    - name: "document_owner"
      parentRoles: ["employee", "manager"]  # Both can be owners
      condition:
        match:
          expr: R.attr.owner == P.id
```

### 2. Multiple Roles per User

Users can have multiple roles:

```typescript
const seniorManager = createPrincipal('user:eve', ['employee', 'manager'], {
  department: 'engineering',
  // ...
});
```

This user will match policy rules for **both** "employee" AND "manager".

## Where Roles Come From in Production

In a real application, roles typically come from:

### 1. Database
```sql
-- Users table
CREATE TABLE users (
  id UUID PRIMARY KEY,
  email VARCHAR(255),
  roles TEXT[]  -- Array: ['employee', 'manager']
);

-- Or separate roles table
CREATE TABLE user_roles (
  user_id UUID,
  role VARCHAR(50)
);
```

### 2. Identity Provider (IdP)
When using OAuth/SAML:

```typescript
// JWT token claims
{
  "sub": "user:123",
  "email": "alice@company.com",
  "roles": ["employee", "manager"],  // From IdP
  "department": "engineering"
}
```

### 3. LDAP/Active Directory
```typescript
// Extract from LDAP groups
const ldapGroups = ['CN=Employees', 'CN=Engineering-Managers'];
const roles = mapGroupsToRoles(ldapGroups); // ['employee', 'manager']
```

## Common Patterns

### Pattern 1: Cascading Permissions
Admins automatically have all lower-level permissions:

```yaml
# Give access to employees and all higher roles
roles:
  - "employee"
  - "manager"
  - "admin"
```

### Pattern 2: Exclusive Permissions
Only specific role can perform action:

```yaml
# Only admins can permanently delete
- actions: ["delete_permanently"]
  effect: EFFECT_ALLOW
  roles:
    - "admin"  # ONLY admin, not manager or employee
```

### Pattern 3: Role + Condition
Role is necessary but not sufficient:

```yaml
# Managers can approve, BUT only in their department
- actions: ["approve"]
  effect: EFFECT_ALLOW
  roles:
    - "manager"
  condition:
    match:
      expr: P.attr.department == R.attr.department
```

## Quick Reference

### Check User's Roles in Code

```typescript
// Check if user has specific role
if (principal.roles.includes('admin')) {
  // User is admin
}

// Check if user has any of multiple roles
const hasElevatedAccess = principal.roles.some(role =>
  ['manager', 'admin'].includes(role)
);
```

### Test Roles in API

```bash
curl -X POST http://localhost:3000/api/authz/check \
  -H "Content-Type: application/json" \
  -d '{
    "principal": {
      "id": "user:alice",
      "roles": ["employee"],  # ← Roles here
      "attr": { ... }
    },
    "resource": { ... },
    "action": "read"
  }'
```

## Summary

**Roles in Cerbos:**
- ✅ Are simple string identifiers
- ✅ Don't need separate "definition" files
- ✅ Are assigned to users when they authenticate
- ✅ Are referenced in policy rules
- ✅ Come from your application's authentication system

**Current roles in this project:**
- `employee` - Basic access
- `manager` - Department management
- `admin` - Full access
- `system` - Automated tasks

**To add new roles:**
1. Update TypeScript type
2. Add policy rules
3. Assign to users
4. Test!
