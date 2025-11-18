# CLAUDE.md - Cerbos RBAC/ABAC Authorization Service

## Project Overview

This project implements a comprehensive authorization service using Cerbos to handle both Role-Based Access Control (RBAC) and Attribute-Based Access Control (ABAC) for web applications. The service acts as a centralized policy decision point (PDP) that evaluates access requests based on policies, roles, and attributes.

## Architecture

### High-Level Components

1. **Cerbos Policy Engine**: Core authorization engine that evaluates policies
2. **API Gateway/Service Layer**: Handles authorization requests from application
3. **Policy Repository**: Stores and manages authorization policies
4. **Integration Layer**: Connects application services to Cerbos
5. **Admin Interface**: Manages policies, roles, and permissions (optional)

### Technology Stack

- **Cerbos**: Policy decision point engine
- **Backend Framework**: [Node.js/Go/Python - specify your choice]
- **Database**: [PostgreSQL/MongoDB - for audit logs and metadata]
- **Cache**: [Redis - for policy caching]
- **Container**: Docker for Cerbos deployment

## Project Structure

```
project-root/
├── cerbos/
│   ├── policies/           # Cerbos policy definitions
│   │   ├── resource_policies/
│   │   ├── principal_policies/
│   │   └── derived_roles/
│   ├── schemas/            # JSON schemas for resources
│   └── tests/              # Policy tests
├── src/
│   ├── services/
│   │   ├── authz.service.ts     # Authorization service wrapper
│   │   └── cerbos.client.ts     # Cerbos SDK client
│   ├── middleware/
│   │   └── authz.middleware.ts  # Express/framework middleware
│   ├── models/
│   │   ├── principal.model.ts   # User/principal model
│   │   └── resource.model.ts    # Resource model
│   ├── controllers/
│   │   └── authz.controller.ts  # Authorization endpoints
│   └── utils/
│       ├── policy.helpers.ts    # Policy utilities
│       └── audit.logger.ts      # Audit logging
├── config/
│   ├── cerbos.config.yaml       # Cerbos configuration
│   └── app.config.ts            # Application config
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── docker/
│   ├── Dockerfile.cerbos
│   └── docker-compose.yml
└── docs/
    ├── POLICIES.md              # Policy documentation
    ├── API.md                   # API documentation
    └── DEPLOYMENT.md            # Deployment guide
```

## Core Concepts

### 1. Resources
Resources are the entities being protected (e.g., documents, projects, users).

**Example Resource Structure:**
```yaml
id: "document:123"
kind: "document"
attributes:
  owner: "user:456"
  status: "draft"
  confidentiality: "internal"
  department: "engineering"
```

### 2. Principals
Principals are entities requesting access (typically users or services).

**Example Principal Structure:**
```yaml
id: "user:456"
roles:
  - "employee"
  - "document_editor"
attributes:
  department: "engineering"
  clearance_level: "confidential"
  employment_type: "full_time"
```

### 3. Actions
Actions are operations being performed (e.g., read, write, delete, approve).

### 4. Policies

#### Resource Policies
Define what actions can be performed on specific resource types.

**Example Location:** `cerbos/policies/resource_policies/document.yaml`

```yaml
---
apiVersion: api.cerbos.dev/v1
resourcePolicy:
  version: "default"
  resource: "document"
  rules:
    - actions: ["read"]
      effect: EFFECT_ALLOW
      roles:
        - "employee"
      condition:
        match:
          expr: |
            resource.attr.status == "published" || 
            resource.attr.owner == principal.id ||
            principal.attr.department == resource.attr.department

    - actions: ["update", "delete"]
      effect: EFFECT_ALLOW
      condition:
        match:
          expr: resource.attr.owner == principal.id

    - actions: ["approve"]
      effect: EFFECT_ALLOW
      roles:
        - "manager"
      condition:
        match:
          expr: principal.attr.department == resource.attr.department
```

#### Derived Roles
Define dynamic roles based on context.

**Example Location:** `cerbos/policies/derived_roles/document_roles.yaml`

```yaml
---
apiVersion: api.cerbos.dev/v1
derivedRoles:
  name: "document_roles"
  definitions:
    - name: "document_owner"
      parentRoles: ["employee"]
      condition:
        match:
          expr: resource.attr.owner == principal.id

    - name: "department_manager"
      parentRoles: ["manager"]
      condition:
        match:
          expr: principal.attr.department == resource.attr.department
```

#### Principal Policies
Define user-specific permissions.

**Example Location:** `cerbos/policies/principal_policies/admin_customer_troubleshooting_access.yaml`

```yaml
---
apiVersion: api.cerbos.dev/v1
principalPolicy:
  principal: "admin"
  version: "default"
  rules:
    - resource: "*"
      actions:
        - name: "*"
          effect: EFFECT_ALLOW
```

## Implementation Guide

### 1. Setting Up Cerbos

**Docker Compose Example:**
```yaml
version: '3.8'
services:
  cerbos:
    image: ghcr.io/cerbos/cerbos:latest
    ports:
      - "3592:3592"  # gRPC
      - "3593:3593"  # HTTP
    volumes:
      - ./cerbos/policies:/policies
    command: server --config=/policies/config.yaml
```

### 2. Authorization Service

**Key Methods to Implement:**

```typescript
class AuthorizationService {
  // Check single action permission
  async checkPermission(
    principal: Principal,
    resource: Resource,
    action: string
  ): Promise

  // Check multiple actions at once
  async checkPermissions(
    principal: Principal,
    resource: Resource,
    actions: string[]
  ): Promise<Record>

  // Check permission across multiple resources
  async checkBatch(
    principal: Principal,
    resources: Resource[],
    action: string
  ): Promise<Record>

  // Get allowed actions for a resource
  async getAllowedActions(
    principal: Principal,
    resource: Resource
  ): Promise

  // Filter resources based on permission
  async filterResources(
    principal: Principal,
    resources: Resource[],
    action: string
  ): Promise
}
```

### 3. Middleware Integration

**Express Middleware Example:**

```typescript
import { requirePermission } from './middleware/authz.middleware';

// Protect single endpoint
app.get('/documents/:id', 
  requirePermission('document', 'read'),
  documentController.getDocument
);

// Dynamic resource check
app.delete('/documents/:id',
  requirePermission('document', 'delete', { 
    resourceLoader: async (req) => {
      return await Document.findById(req.params.id);
    }
  }),
  documentController.deleteDocument
);
```

## Development Workflow

### 1. Creating New Policies

1. Define resource schema in `cerbos/schemas/`
2. Create resource policy in `cerbos/policies/resource_policies/`
3. Add derived roles if needed in `cerbos/policies/derived_roles/`
4. Write policy tests in `cerbos/tests/`
5. Run tests: `cerbos compile /policies && cerbos test /policies`

### 2. Testing Policies

**Example Test File:** `cerbos/tests/document_test.yaml`

```yaml
---
name: Document Policy Tests
resources:
  document_published:
    id: "doc:1"
    kind: "document"
    attr:
      owner: "user:123"
      status: "published"
      department: "engineering"

principals:
  employee:
    id: "user:456"
    roles: ["employee"]
    attr:
      department: "engineering"

tests:
  - name: "Employee can read published document in their department"
    input:
      principals:
        - employee
      resources:
        - document_published
      actions:
        - read
    expected:
      - principal: employee
        resource: document_published
        actions:
          read: EFFECT_ALLOW
```

### 3. Debugging

**Enable debug logs:**
```bash
CERBOS_LOG_LEVEL=debug docker-compose up cerbos
```

**Test policies locally:**
```bash
cerbos compile /path/to/policies
cerbos test /path/to/policies
```

## Common Patterns

### 1. Hierarchical Permissions

```yaml
# Manager inherits employee permissions
- actions: ["read", "list"]
  effect: EFFECT_ALLOW
  roles: ["employee", "manager", "admin"]

- actions: ["approve", "reject"]
  effect: EFFECT_ALLOW
  roles: ["manager", "admin"]

- actions: ["delete_permanently"]
  effect: EFFECT_ALLOW
  roles: ["admin"]
```

### 2. Attribute-Based Rules

```yaml
# Access based on clearance level
- actions: ["read"]
  effect: EFFECT_ALLOW
  condition:
    match:
      expr: |
        (resource.attr.confidentiality == "public") ||
        (resource.attr.confidentiality == "internal" && principal.attr.clearance_level in ["internal", "confidential", "secret"]) ||
        (resource.attr.confidentiality == "confidential" && principal.attr.clearance_level in ["confidential", "secret"])
```

### 3. Time-Based Access

```yaml
# Business hours only
- actions: ["edit"]
  effect: EFFECT_ALLOW
  roles: ["employee"]
  condition:
    match:
      expr: |
        now().getHours() >= 9 && now().getHours() < 17 &&
        now().getDayOfWeek() >= 1 && now().getDayOfWeek() <= 5
```

### 4. Ownership Checks

```yaml
# Owner has full control
- actions: ["read", "update", "delete"]
  effect: EFFECT_ALLOW
  derivedRoles: ["document_owner"]
```

## API Endpoints

### Authorization Check Endpoint

```
POST /api/authz/check
{
  "principal": {
    "id": "user:123",
    "roles": ["employee"],
    "attributes": {
      "department": "engineering"
    }
  },
  "resource": {
    "id": "document:456",
    "kind": "document",
    "attributes": {
      "owner": "user:789",
      "status": "draft"
    }
  },
  "action": "read"
}

Response:
{
  "allowed": true,
  "effectiveDerivedRoles": []
}
```

### Batch Check Endpoint

```
POST /api/authz/check-batch
{
  "principal": {...},
  "resources": [
    { "id": "doc:1", "kind": "document", ... },
    { "id": "doc:2", "kind": "document", ... }
  ],
  "action": "read"
}

Response:
{
  "results": {
    "doc:1": { "allowed": true },
    "doc:2": { "allowed": false }
  }
}
```

## Security Considerations

1. **Never bypass authorization**: All resource access MUST go through authorization checks
2. **Validate inputs**: Sanitize all principal and resource attributes
3. **Audit logging**: Log all authorization decisions for compliance
4. **Policy versioning**: Maintain version control for policy changes
5. **Least privilege**: Default to deny, explicitly allow actions
6. **Sensitive attributes**: Protect sensitive principal attributes (e.g., SSN, salary)
7. **Policy testing**: Comprehensive test coverage before deployment
8. **Cache invalidation**: Properly invalidate cached policies on updates

## Performance Optimization

1. **Connection pooling**: Reuse Cerbos client connections
2. **Batch requests**: Use batch APIs for multiple checks
3. **Caching**: Cache policy decisions where appropriate
4. **Resource preloading**: Fetch resources efficiently for authorization
5. **Async operations**: Use async/await for non-blocking calls
6. **Index optimization**: Index frequently queried resource attributes

## Monitoring & Observability

### Key Metrics

- Authorization check latency (p50, p95, p99)
- Authorization check throughput (requests/second)
- Policy evaluation errors
- Cache hit rate
- Denied access attempts (potential security issues)

### Logging

Log all authorization decisions with:
- Timestamp
- Principal ID
- Resource ID and type
- Action attempted
- Decision (allow/deny)
- Policy version used
- Request context

## Deployment Checklist

- [ ] Cerbos policies compiled and tested
- [ ] Policy schemas validated
- [ ] Integration tests passing
- [ ] Cerbos deployment configured (HA setup for production)
- [ ] Monitoring and alerting configured
- [ ] Audit logging enabled
- [ ] Backup strategy for policies
- [ ] Rollback plan documented
- [ ] Performance testing completed
- [ ] Security review completed

## Troubleshooting

### Common Issues

**Issue**: Policies not loading
- Check policy syntax: `cerbos compile /policies`
- Verify file permissions on policy directory
- Check Cerbos logs for errors

**Issue**: Unexpected denials
- Enable debug logging
- Check derived roles are being applied
- Verify resource and principal attributes are correct
- Review condition expressions

**Issue**: Slow authorization checks
- Enable Cerbos caching
- Use batch APIs for multiple checks
- Profile policy complexity
- Check network latency to Cerbos

## Resources

- [Cerbos Documentation](https://docs.cerbos.dev/)
- [Cerbos Policy Examples](https://github.com/cerbos/cerbos/tree/main/docs/examples)
- [Common Expression Language (CEL) Spec](https://github.com/google/cel-spec)
- [Policy Testing Guide](https://docs.cerbos.dev/cerbos/latest/policies/testing.html)

## Contributing

When adding new policies or features:

1. Write policy tests first (TDD approach)
2. Document policy decisions and rationale
3. Update this CLAUDE.md file with new patterns
4. Ensure backward compatibility or plan migration
5. Review security implications
6. Update API documentation

## Quick Reference Commands

```bash
# Compile policies
cerbos compile /path/to/policies

# Run policy tests
cerbos test /path/to/policies

# Start Cerbos server
docker-compose up cerbos

# Check policy coverage
cerbos compile --coverage /path/to/policies

# Validate schemas
cerbos validate-schemas /path/to/schemas
```

---

**Note for AI Assistants**: When working on this project, always:
- Validate policy syntax before suggesting changes
- Consider security implications of policy modifications
- Write comprehensive tests for new policies
- Document policy decisions and reasoning
- Follow the principle of least privilege
- Use Common Expression Language (CEL) correctly in conditions

