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
│   │   │   ├── company_hierarchical_read_access.yaml
│   │   │   ├── customer_vvip_and_relationship_read_access.yaml
│   │   │   └── user_profile_and_business_owner_read_access.yaml
│   │   ├── principal_policies/
│   │   │   ├── admin_customer_troubleshooting_access.yaml
│   │   │   └── system_customer_sync_and_audit_log_access.yaml
│   ├── _schemas/           # JSON schemas for validation
│   │   ├── company_resource_schema.json
│   │   ├── customer_resource_schema.json
│   │   ├── principal_attributes_schema.json
│   │   └── user_resource_schema.json
│   └── tests/              # Policy test files
│       └── customer_test.yaml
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
app.get('/customers/:id',
  requirePermission('customer', 'read'),
  customerController.getCustomer
);

// With custom resource loader
app.get('/customers/:id',
  requirePermission('customer', 'read', {
    resourceLoader: async (req) => {
      const owner = await CustomerOwnerView.findById(req.params.id);
      return {
        id: `customer:${owner.customerId}`,
        kind: 'customer',
        attr: {
          oc_code: owner.ocCode,
          owner: {
            id: owner.rmId,
            role: owner.role,
            bu: owner.bu,
            division: owner.division,
            team_group: owner.teamGroup,
            team: owner.team,
            sub_team: owner.subTeam,
            coverage_area: owner.coverageArea,
            manager_id: owner.managerId,
          },
        },
      };
    }
  }),
  customerController.getCustomer
);
```

### Using the Authorization Service Directly

```typescript
import { authorizationService } from './services/authz.service';
import { createPrincipal } from './models/principal.model';
import { CustomerResourceBuilder } from './models/resource.model';

// Create principal (user)
const principal = createPrincipal('user:U02', ['RM'], {
  bu: 'SME',
  division: 'Business Banking L1',
  team_group: 'TG1',
  team: 'Northest 1',
  sub_team: 'TL 1',
  coverage_area: 'Area 1',
  manager_id: 'user:U06',
});

// Create resource
const customer = new CustomerResourceBuilder('customer:456')
  .withOcCode('2001')
  .withOwner({
    id: 'user:U02',
    role: 'RM',
    bu: 'SME',
    division: 'Business Banking L1',
    team_group: 'TG1',
    team: 'Northest 1',
    sub_team: 'TL 1',
    coverage_area: 'Area 1',
    manager_id: 'user:U06',
  })
  .build();

// Check permission
const result = await authorizationService.checkPermission(
  principal,
  customer,
  'read'
);

if (result.allowed) {
  // User can view the customer
}
```

### API Endpoints

#### Check Permission
```bash
POST /api/authz/check
{
  "principal": {
    "id": "user:U02",
    "roles": ["RM"],
    "attr": {
      "bu": "SME",
      "division": "Business Banking L1",
      "team_group": "TG1",
      "team": "Northest 1",
      "sub_team": "TL 1",
      "coverage_area": "Area 1"
    }
  },
  "resource": {
    "id": "customer:456",
    "kind": "customer",
    "attr": {
      "oc_code": "2001",
      "owner": {
        "id": "user:U02",
        "role": "RM",
        "bu": "SME",
        "division": "Business Banking L1",
        "team_group": "TG1",
        "team": "Northest 1",
        "sub_team": "TL 1",
        "coverage_area": "Area 1",
        "manager_id": "user:U06"
      }
    }
  },
  "action": "read"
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
Users or services requesting access. Includes:
- ID (e.g., `user:U02`)
- Roles (e.g., `RM`, `Division`, `SME Support`)
- Attributes (`bu`, `division`, `team_group`, `team`, `sub_team`, `coverage_area`, `manager_id`, etc.)

### Resources
Entities being protected. Includes:
- ID (e.g., `customer:456`)
- Kind (type of resource)
- Attributes (`oc_code`, owner metadata, segment, etc.)

### Actions
Operations being performed:
- `read` – interactive access to a customer record
- `filter` – bulk filtering used by automation/system principals

### Policies
Rules defining who can do what:
- **Resource Policies**: `customer_vvip_and_relationship_read_access.yaml` encodes the SME-specific RBAC/ABAC rules
- **Principal Policies**: `admin_customer_troubleshooting_access` and `system_customer_sync_and_audit_log_access` principals with operational overrides
- **Schemas**: `principal_attributes_schema.json` and `customer_resource_schema.json` validate required attributes

## Common Patterns

### Ownership Check
```yaml
- actions: ["read"]
  effect: EFFECT_ALLOW
  roles: ["RM"]
  condition:
    match:
      expr: R.attr.owner.id == P.id
```

### Division Access
```yaml
- actions: ["read"]
  effect: EFFECT_ALLOW
  roles: ["Division"]
  condition:
    match:
      expr: R.attr.owner.division == P.attr.division
```

### OC Code Access
```yaml
- actions: ["read"]
  effect: EFFECT_ALLOW
  roles: ["SME Support", "SME Admin", "SME Management"]
  condition:
    match:
      expr: |
        R.attr.owner.bu == P.attr.bu &&
        (
          string(R.attr.oc_code).startsWith("2") ||
          string(R.attr.oc_code) == "3965"
        )
```

### VVIP Access Control

The VVIP (Very Very Important Person) feature provides priority-based access control for sensitive customer data:

**Key Features:**
- VVIP customers are denied to all users by default, even CEOs
- Only users with the `VVIP` role can access VVIP customers
- Overrides all other permissions including ownership and company relationships

**Creating a VVIP Customer:**
```typescript
const vvipCustomer = new CustomerResourceBuilder('customer:vip001')
  .withOcCode('9999')
  .withVvip(true)  // Mark as VVIP
  .withOwner({ ... })
  .build();
```

**Assigning VVIP Role:**
```typescript
const vvipUser = new PrincipalBuilder('user:vip_manager')
  .withRoles(['VVIP'])
  .withBusinessUnit('SME')
  .build();
```

**Policy Rules:**
```yaml
# Priority deny rule for VVIP customers
# Note: Cerbos requires roles to be specified
- actions: ["read"]
  effect: EFFECT_DENY
  roles: ["CEO", "Division", "BD", "ARM", "TL", "RM Coverage", "RM", "SME Support", "SME Admin", "System"]
  condition:
    match:
      expr: has(R.attr.vvip) && R.attr.vvip == true

# Allow VVIP role to access VVIP customers
- actions: ["read"]
  effect: EFFECT_ALLOW
  roles: ["VVIP"]
```

For detailed documentation, see [VVIP Access Control Guide](docs/VVIP_ACCESS_CONTROL.md) and run the example:
```bash
ts-node examples/vvip-example.ts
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
