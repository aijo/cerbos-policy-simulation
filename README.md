# Cerbos Authorization Service

A comprehensive RBAC/ABAC authorization service built with Cerbos for centralized access control in web applications.

## Features

- **Role-Based Access Control (RBAC)**: Define permissions based on user roles
- **Attribute-Based Access Control (ABAC)**: Fine-grained access control based on attributes
- **Centralized Policy Management**: All authorization policies in one place
- **Schema Validation**: Ensure data integrity with JSON schemas
- **Audit Logging**: Track all authorization decisions
- **RESTful API**: Easy integration with any application
- **Express Middleware**: Simple route protection
- **TypeScript Support**: Fully typed for better developer experience

## Quick Start

### Prerequisites

- Node.js >= 18.0.0
- Docker and Docker Compose
- npm >= 9.0.0

### Installation

1. **Clone and install dependencies:**
   ```bash
   npm install
   ```

2. **Copy environment variables:**
   ```bash
   cp .env.example .env
   ```

3. **Start Cerbos with Docker:**
   ```bash
   npm run docker:up
   ```

4. **Compile and test policies:**
   ```bash
   npm run compile:policies
   npm run test:policies
   ```

5. **Start the development server:**
   ```bash
   npm run dev
   ```

The server will start on `http://localhost:3000` and connect to Cerbos running on ports 3592 (gRPC) and 3593 (HTTP).

## Project Structure

```
cerbos/
├── cerbos/
│   ├── policies/           # Authorization policies
│   │   ├── resource_policies/
│   │   │   ├── document.yaml
│   │   │   └── project.yaml
│   │   ├── principal_policies/
│   │   │   ├── admin.yaml
│   │   │   └── system.yaml
│   │   └── derived_roles/
│   │       ├── document_roles.yaml
│   │       └── project_roles.yaml
│   ├── schemas/            # JSON schemas for validation
│   │   ├── document.json
│   │   ├── project.json
│   │   └── principal.json
│   └── tests/              # Policy test files
│       ├── document_test.yaml
│       └── project_test.yaml
├── src/
│   ├── services/
│   │   ├── cerbos.client.ts      # Cerbos SDK client
│   │   └── authz.service.ts      # Authorization service
│   ├── middleware/
│   │   └── authz.middleware.ts   # Express middleware
│   ├── models/
│   │   ├── principal.model.ts    # User/principal types
│   │   └── resource.model.ts     # Resource types
│   ├── controllers/
│   │   └── authz.controller.ts   # API endpoints
│   ├── utils/
│   │   ├── audit.logger.ts       # Audit logging
│   │   └── policy.helpers.ts     # Policy utilities
│   └── index.ts                  # Application entry point
├── config/
│   ├── cerbos.config.yaml        # Cerbos configuration
│   └── app.config.ts             # Application config
├── docker/
│   └── docker-compose.yml        # Docker setup
└── tests/                        # TypeScript tests
```

## Usage

### Protecting Routes with Middleware

```typescript
import { requirePermission } from './middleware/authz.middleware';

// Basic usage
app.get('/documents/:id',
  requirePermission('document', 'read'),
  documentController.getDocument
);

// With custom resource loader
app.delete('/documents/:id',
  requirePermission('document', 'delete', {
    resourceLoader: async (req) => {
      const doc = await Document.findById(req.params.id);
      return {
        id: `document:${doc.id}`,
        kind: 'document',
        attr: {
          owner: doc.owner,
          status: doc.status,
          department: doc.department,
          confidentiality: doc.confidentiality,
        },
      };
    }
  }),
  documentController.deleteDocument
);
```

### Using the Authorization Service Directly

```typescript
import { authorizationService } from './services/authz.service';
import { createPrincipal } from './models/principal.model';
import { DocumentResourceBuilder } from './models/resource.model';

// Create principal (user)
const principal = createPrincipal('user:123', ['employee'], {
  department: 'engineering',
  clearance_level: 'internal',
  employment_type: 'full_time',
});

// Create resource
const document = new DocumentResourceBuilder('document:456')
  .withOwner('user:123')
  .withStatus('draft')
  .withDepartment('engineering')
  .withConfidentiality('internal')
  .build();

// Check permission
const result = await authorizationService.checkPermission(
  principal,
  document,
  'update'
);

if (result.allowed) {
  // User can update the document
}
```

### API Endpoints

#### Check Permission
```bash
POST /api/authz/check
{
  "principal": {
    "id": "user:123",
    "roles": ["employee"],
    "attr": {
      "department": "engineering",
      "clearance_level": "internal",
      "employment_type": "full_time"
    }
  },
  "resource": {
    "id": "document:456",
    "kind": "document",
    "attr": {
      "owner": "user:123",
      "status": "draft",
      "department": "engineering",
      "confidentiality": "internal"
    }
  },
  "action": "update"
}
```

#### Check Multiple Actions
```bash
POST /api/authz/check-multiple
{
  "principal": { ... },
  "resource": { ... },
  "actions": ["read", "update", "delete"]
}
```

#### Batch Check
```bash
POST /api/authz/check-batch
{
  "principal": { ... },
  "resources": [{ ... }, { ... }],
  "action": "read"
}
```

## Development

### Running Tests

```bash
# Run TypeScript tests
npm test

# Run with coverage
npm test:coverage

# Test Cerbos policies
npm run test:policies

# Compile policies
npm run compile:policies
```

### Managing Policies

1. **Edit policies** in `cerbos/policies/`
2. **Compile** to check syntax: `npm run compile:policies`
3. **Test** policies: `npm run test:policies`
4. **Restart** Cerbos to reload: `npm run docker:down && npm run docker:up`

### Docker Commands

```bash
# Start Cerbos
npm run docker:up

# Stop Cerbos
npm run docker:down

# View Cerbos logs
npm run docker:logs
```

## Configuration

### Environment Variables

See `.env.example` for all available configuration options:

- `CERBOS_HOST`: Cerbos server hostname
- `CERBOS_GRPC_PORT`: gRPC port (default: 3592)
- `CERBOS_HTTP_PORT`: HTTP port (default: 3593)
- `APP_PORT`: Application port (default: 3000)
- `AUDIT_ENABLED`: Enable audit logging
- `REDIS_HOST`: Redis host for caching

## Authorization Concepts

### Principals
Users or entities requesting access. Includes:
- ID (e.g., `user:123`)
- Roles (e.g., `employee`, `manager`, `admin`)
- Attributes (department, clearance level, etc.)

### Resources
Entities being protected. Includes:
- ID (e.g., `document:456`)
- Kind (type of resource)
- Attributes (owner, status, confidentiality, etc.)

### Actions
Operations being performed:
- `read`, `view`, `create`, `update`, `delete`
- Custom actions like `approve`, `publish`, `archive`

### Policies
Rules defining who can do what:
- **Resource Policies**: What actions can be performed on resources
- **Principal Policies**: User-specific permissions
- **Derived Roles**: Context-based role assignment

## Common Patterns

### Ownership Check
```yaml
- actions: ["update", "delete"]
  effect: EFFECT_ALLOW
  derivedRoles: ["document_owner"]
```

### Department Access
```yaml
- actions: ["read"]
  effect: EFFECT_ALLOW
  condition:
    match:
      expr: principal.attr.department == resource.attr.department
```

### Clearance-Based Access
```yaml
- actions: ["read"]
  effect: EFFECT_ALLOW
  condition:
    match:
      expr: principal.attr.clearance_level in ["confidential", "secret"]
```

## Production Deployment

1. Set `NODE_ENV=production`
2. Enable TLS for Cerbos
3. Configure proper authentication
4. Set up audit log rotation
5. Enable monitoring and alerting
6. Use Redis for caching
7. Implement policy versioning

## Troubleshooting

### Policies not loading
```bash
npm run compile:policies  # Check for syntax errors
npm run docker:logs       # Check Cerbos logs
```

### Unexpected denials
1. Enable debug logging: `LOG_LEVEL=debug`
2. Check principal and resource attributes
3. Review policy conditions
4. Run policy tests

### Connection errors
1. Ensure Cerbos is running: `npm run docker:up`
2. Check ports are not in use
3. Verify network connectivity

## Resources

- [Cerbos Documentation](https://docs.cerbos.dev/)
- [CEL Language Reference](https://github.com/google/cel-spec)
- [Policy Testing Guide](https://docs.cerbos.dev/cerbos/latest/policies/testing.html)

## License

MIT
