# Getting Started with Cerbos Authorization Service

This guide will help you get started with the Cerbos authorization service in 10 minutes.

## Step 1: Install Dependencies

```bash
npm install
```

## Step 2: Start Cerbos

```bash
# Copy environment variables
cp .env.example .env

# Start Cerbos with Docker
npm run docker:up
```

This will start Cerbos on:
- gRPC: `localhost:3592`
- HTTP: `localhost:3593`

## Step 3: Verify Policies

```bash
# Compile policies to check for errors
npm run compile:policies

# Run policy tests
npm run test:policies
```

You should see output indicating all tests passed.

## Step 4: Start the Application

```bash
# Development mode with auto-reload
npm run dev
```

The server will start on `http://localhost:3000`.

## Step 5: Test the API

### Health Check

```bash
curl http://localhost:3000/health
```

### Test Authorization Check

```bash
curl -X POST http://localhost:3000/api/authz/check \
  -H "Content-Type: application/json" \
  -d '{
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
  }'
```

Expected response:
```json
{
  "allowed": true,
  "effectiveDerivedRoles": ["document_owner"],
  "validationErrors": []
}
```

## Understanding the Components

### 1. Principal (User)

A principal represents a user or entity requesting access:

```typescript
{
  id: "user:alice",           // Unique identifier
  roles: ["employee"],         // Assigned roles
  attr: {                      // Attributes for ABAC
    department: "engineering",
    clearance_level: "internal",
    employment_type: "full_time"
  }
}
```

### 2. Resource

A resource is what you're protecting:

```typescript
{
  id: "document:123",          // Resource identifier
  kind: "document",            // Resource type
  attr: {                      // Resource attributes
    owner: "user:alice",
    status: "draft",
    department: "engineering",
    confidentiality: "internal"
  }
}
```

### 3. Action

The operation being performed: `read`, `update`, `delete`, `approve`, etc.

## Common Use Cases

### Use Case 1: Owner Can Edit Their Documents

**Policy Rule** (already configured):
```yaml
- actions: ["update", "delete"]
  effect: EFFECT_ALLOW
  derivedRoles: ["document_owner"]
```

**Derived Role**:
```yaml
- name: "document_owner"
  parentRoles: ["employee"]
  condition:
    match:
      expr: resource.attr.owner == principal.id
```

**Test**:
```bash
# Alice can edit her own document
curl -X PUT http://localhost:3000/api/documents/123
```

### Use Case 2: Department Members Can Read Published Documents

**Policy Rule**:
```yaml
- actions: ["read"]
  effect: EFFECT_ALLOW
  roles: ["employee"]
  condition:
    match:
      expr: |
        resource.attr.status == "published" ||
        principal.attr.department == resource.attr.department
```

### Use Case 3: Managers Can Approve Documents

**Policy Rule**:
```yaml
- actions: ["approve", "publish"]
  effect: EFFECT_ALLOW
  derivedRoles: ["department_manager"]
  condition:
    match:
      expr: resource.attr.status == "draft"
```

## Integrating with Your Application

### Step 1: Add Authentication Middleware

Replace the mock authentication in `src/index.ts`:

```typescript
// Replace this mock auth
app.use((req: any, res, next) => {
  req.user = { id: 'user:demo', ... };
  next();
});

// With your real auth (e.g., JWT)
import { authenticateJWT } from './middleware/auth.middleware';
app.use(authenticateJWT);
```

### Step 2: Protect Your Routes

```typescript
import { requirePermission } from './middleware/authz.middleware';

app.get('/documents/:id',
  requirePermission('document', 'read', {
    resourceLoader: async (req) => {
      const doc = await db.documents.findById(req.params.id);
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
  async (req, res) => {
    // User is authorized, handle request
    const doc = await db.documents.findById(req.params.id);
    res.json(doc);
  }
);
```

### Step 3: Filter Lists by Permission

```typescript
import { authorizationService } from './services/authz.service';

app.get('/documents', async (req, res) => {
  // Get all documents
  const allDocs = await db.documents.findAll();

  // Convert to resources
  const resources = allDocs.map(doc => ({
    id: `document:${doc.id}`,
    kind: 'document',
    attr: { ... }
  }));

  // Filter by 'read' permission
  const allowedResources = await authorizationService.filterResources(
    req.principal,
    resources,
    'read'
  );

  res.json(allowedResources);
});
```

## Creating Custom Policies

### 1. Create a New Resource Type

**Schema** (`cerbos/schemas/report.json`):
```json
{
  "type": "object",
  "properties": {
    "owner": { "type": "string" },
    "visibility": { "enum": ["public", "team", "private"] }
  }
}
```

**Policy** (`cerbos/policies/resource_policies/report.yaml`):
```yaml
---
apiVersion: api.cerbos.dev/v1
resourcePolicy:
  version: "default"
  resource: "report"
  rules:
    - actions: ["read"]
      effect: EFFECT_ALLOW
      roles: ["employee"]
      condition:
        match:
          expr: |
            resource.attr.visibility == "public" ||
            resource.attr.owner == principal.id
```

### 2. Test Your Policy

Create `cerbos/tests/report_test.yaml`:
```yaml
---
name: Report Policy Tests
principals:
  employee:
    id: user:alice
    roles: [employee]

resources:
  public_report:
    id: report:1
    kind: report
    attr:
      owner: user:bob
      visibility: public

tests:
  - name: Anyone can read public reports
    input:
      principals: [employee]
      resources: [public_report]
      actions: [read]
    expected:
      - principal: employee
        resource: public_report
        actions:
          read: EFFECT_ALLOW
```

### 3. Compile and Test

```bash
npm run compile:policies
npm run test:policies
```

## Next Steps

1. **Read the main README.md** for complete documentation
2. **Explore CLAUDE.md** for detailed architecture and patterns
3. **Customize policies** for your specific requirements
4. **Add audit logging** integration
5. **Set up monitoring** for authorization metrics
6. **Implement caching** with Redis for better performance

## Troubleshooting

### Cerbos won't start
```bash
# Check if ports are in use
lsof -i :3592
lsof -i :3593

# Restart Docker
npm run docker:down
npm run docker:up
```

### Policy compilation errors
```bash
# Check YAML syntax
npm run compile:policies

# View detailed errors in the output
```

### 403 Forbidden on API calls
1. Check that principal has required roles
2. Verify resource attributes are correct
3. Review policy conditions
4. Enable debug logging: `LOG_LEVEL=debug`

## Support

- Check the `docs/` folder for more guides
- Review policy examples in `cerbos/policies/`
- See `src/` for TypeScript implementation examples
