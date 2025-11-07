# Cerbos Authorization - Quick Reference

## Common Commands

```bash
# Development
npm run dev              # Start development server
npm run build            # Build TypeScript
npm run start            # Start production server

# Testing
npm test                 # Run TypeScript tests
npm run test:policies    # Test Cerbos policies
npm run compile:policies # Compile and validate policies

# Docker
npm run docker:up        # Start Cerbos
npm run docker:down      # Stop Cerbos
npm run docker:logs      # View Cerbos logs

# Code Quality
npm run lint             # Lint TypeScript
npm run format           # Format code
```

## TypeScript API Reference

### Check Single Permission

```typescript
import { authorizationService } from './services/authz.service';

const result = await authorizationService.checkPermission(
  principal,
  resource,
  'read'
);

if (result.allowed) {
  // Permission granted
}
```

### Check Multiple Permissions

```typescript
const permissions = await authorizationService.checkPermissions(
  principal,
  resource,
  ['read', 'update', 'delete']
);

// permissions = { read: true, update: true, delete: false }
```

### Batch Check Multiple Resources

```typescript
const results = await authorizationService.checkBatch(
  principal,
  [resource1, resource2, resource3],
  'read'
);

// results = {
//   'resource:1': { allowed: true },
//   'resource:2': { allowed: false }
// }
```

### Filter Resources by Permission

```typescript
const allowedResources = await authorizationService.filterResources(
  principal,
  allResources,
  'read'
);
// Returns only resources user can read
```

### Express Middleware

```typescript
import { requirePermission } from './middleware/authz.middleware';

// Basic protection
app.get('/documents/:id',
  requirePermission('document', 'read'),
  handler
);

// With resource loader
app.delete('/documents/:id',
  requirePermission('document', 'delete', {
    resourceLoader: async (req) => {
      const doc = await loadDocument(req.params.id);
      return toResource(doc);
    }
  }),
  handler
);

// Require any of multiple permissions
import { requireAnyPermission } from './middleware/authz.middleware';

app.get('/documents/:id',
  requireAnyPermission('document', ['read', 'view']),
  handler
);

// Require all permissions
import { requireAllPermissions } from './middleware/authz.middleware';

app.post('/documents/:id/publish',
  requireAllPermissions('document', ['update', 'publish']),
  handler
);
```

## Model Builders

### Principal Builder

```typescript
import { PrincipalBuilder } from './models/principal.model';

const principal = new PrincipalBuilder('user:alice')
  .withRoles(['employee', 'manager'])
  .withDepartment('engineering')
  .withClearanceLevel('confidential')
  .withEmploymentType('full_time')
  .withManagedDepartments(['engineering', 'product'])
  .build();
```

### Resource Builder

```typescript
import { DocumentResourceBuilder } from './models/resource.model';

const document = new DocumentResourceBuilder('document:123')
  .withOwner('user:alice')
  .withStatus('draft')
  .withDepartment('engineering')
  .withConfidentiality('internal')
  .withTags(['technical', 'spec'])
  .build();
```

```typescript
import { ProjectResourceBuilder } from './models/resource.model';

const project = new ProjectResourceBuilder('project:456')
  .withOwner('user:alice')
  .withStatus('active')
  .withDepartment('engineering')
  .withTeamMembers(['user:alice', 'user:bob'])
  .withBudget(100000)
  .withConfidentiality('internal')
  .build();
```

## REST API Endpoints

### Check Permission

```bash
POST /api/authz/check
Content-Type: application/json

{
  "principal": {
    "id": "user:alice",
    "roles": ["employee"],
    "attr": {
      "department": "engineering",
      "clearance_level": "internal",
      "employment_type": "full_time"
    }
  },
  "resource": {
    "id": "document:123",
    "kind": "document",
    "attr": {
      "owner": "user:alice",
      "status": "draft",
      "department": "engineering",
      "confidentiality": "internal"
    }
  },
  "action": "update"
}

# Response
{
  "allowed": true,
  "effectiveDerivedRoles": ["document_owner"],
  "validationErrors": []
}
```

### Check Multiple Actions

```bash
POST /api/authz/check-multiple
{
  "principal": { ... },
  "resource": { ... },
  "actions": ["read", "update", "delete"]
}

# Response
{
  "resourceId": "document:123",
  "permissions": {
    "read": true,
    "update": true,
    "delete": false
  }
}
```

### Batch Check

```bash
POST /api/authz/check-batch
{
  "principal": { ... },
  "resources": [{ ... }, { ... }],
  "action": "read"
}

# Response
{
  "action": "read",
  "results": {
    "resource:1": { "allowed": true },
    "resource:2": { "allowed": false }
  }
}
```

### Filter Resources

```bash
POST /api/authz/filter-resources
{
  "principal": { ... },
  "resources": [{ ... }, { ... }, { ... }],
  "action": "read"
}

# Response
{
  "action": "read",
  "totalResources": 3,
  "allowedResources": 2,
  "resources": [{ ... }, { ... }]
}
```

## Policy Syntax Quick Reference

### Basic Rule

```yaml
- actions: ["read", "update"]
  effect: EFFECT_ALLOW
  roles: ["employee", "manager"]
```

### With Condition

```yaml
- actions: ["read"]
  effect: EFFECT_ALLOW
  roles: ["employee"]
  condition:
    match:
      expr: principal.attr.department == resource.attr.department
```

### Derived Roles

```yaml
- actions: ["update", "delete"]
  effect: EFFECT_ALLOW
  derivedRoles: ["document_owner"]
```

### Complex Conditions

```yaml
condition:
  match:
    expr: |
      (resource.attr.status == "published") ||
      (resource.attr.owner == principal.id) ||
      (principal.attr.department == resource.attr.department &&
       principal.attr.clearance_level in ["confidential", "secret"])
```

## Common Expressions (CEL)

```yaml
# Equality
resource.attr.owner == principal.id

# Contains
principal.id in resource.attr.team_members
"admin" in principal.roles

# Array operations
resource.attr.department in principal.attr.managed_departments
principal.attr.clearance_level in ["confidential", "secret"]

# Logical operators
condition1 && condition2
condition1 || condition2
!condition

# String operations
resource.attr.title.startsWith("Draft")
resource.attr.tags.contains("sensitive")

# Numeric comparisons
resource.attr.budget > 10000
principal.attr.years_of_service >= 5

# Date/time (if attributes are timestamps)
now() - resource.attr.created_at > duration("24h")
```

## Common Patterns

### Ownership

```yaml
# Derived role
- name: "resource_owner"
  parentRoles: ["employee"]
  condition:
    match:
      expr: resource.attr.owner == principal.id

# Policy
- actions: ["update", "delete"]
  effect: EFFECT_ALLOW
  derivedRoles: ["resource_owner"]
```

### Department Access

```yaml
- actions: ["read"]
  effect: EFFECT_ALLOW
  roles: ["employee"]
  condition:
    match:
      expr: principal.attr.department == resource.attr.department
```

### Clearance Level

```yaml
- actions: ["read"]
  effect: EFFECT_ALLOW
  roles: ["employee"]
  condition:
    match:
      expr: |
        (resource.attr.confidentiality == "public") ||
        (resource.attr.confidentiality == "internal" &&
         principal.attr.clearance_level in ["internal", "confidential", "secret"]) ||
        (resource.attr.confidentiality == "confidential" &&
         principal.attr.clearance_level in ["confidential", "secret"]) ||
        (resource.attr.confidentiality == "secret" &&
         principal.attr.clearance_level == "secret")
```

### Manager Approval

```yaml
- actions: ["approve"]
  effect: EFFECT_ALLOW
  derivedRoles: ["department_manager"]
  condition:
    match:
      expr: resource.attr.status == "pending"
```

### Team Membership

```yaml
- actions: ["read", "update"]
  effect: EFFECT_ALLOW
  derivedRoles: ["team_member"]

# Derived role
- name: "team_member"
  parentRoles: ["employee"]
  condition:
    match:
      expr: |
        principal.id in resource.attr.team_members ||
        resource.attr.owner == principal.id
```

## Roles Hierarchy

```
admin
  └─ Full access to all resources

manager
  └─ Can approve, manage department resources

employee
  └─ Can read/write own resources and department resources

contractor
  └─ Limited access to assigned resources
```

## Clearance Levels (Lowest to Highest)

1. `public` - Anyone can access
2. `internal` - Internal employees only
3. `confidential` - Requires confidential clearance
4. `secret` - Requires secret clearance

## Resource Status Values

### Document
- `draft` - Work in progress
- `published` - Available to authorized users
- `archived` - Read-only, historical

### Project
- `planning` - Initial planning phase
- `active` - Currently in progress
- `on_hold` - Temporarily paused
- `completed` - Finished
- `cancelled` - Terminated

## Environment Variables

```bash
# Cerbos
CERBOS_HOST=localhost
CERBOS_GRPC_PORT=3592
CERBOS_HTTP_PORT=3593
CERBOS_USE_GRPC=true

# Application
APP_PORT=3000
NODE_ENV=development
LOG_LEVEL=info

# Audit
AUDIT_ENABLED=true
AUDIT_LOG_PATH=./logs/audit
```

## Troubleshooting

### Policy won't compile
```bash
npm run compile:policies
# Check YAML syntax and indentation
```

### Test fails
```bash
npm run test:policies
# Review test expectations vs actual policy behavior
```

### Permission denied unexpectedly
1. Check principal roles and attributes
2. Verify resource attributes
3. Review policy conditions
4. Enable debug: `LOG_LEVEL=debug npm run dev`

### Cerbos connection error
```bash
npm run docker:logs  # Check Cerbos logs
npm run docker:down && npm run docker:up  # Restart
```

## File Locations

- **Policies**: `cerbos/policies/resource_policies/`
- **Schemas**: `cerbos/schemas/`
- **Tests**: `cerbos/tests/`
- **TypeScript**: `src/`
- **Config**: `config/`
- **Docs**: `docs/`
