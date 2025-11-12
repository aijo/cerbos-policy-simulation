# API Testing Guide

This guide provides curl commands to test the authentication and authorization implementation.

## Prerequisites

1. Start Cerbos server:
```bash
npm run docker:up
# or
docker compose -f docker/docker-compose.yml up -d
```

2. Start the application:
```bash
npm run dev
```

The API server will be running on `http://localhost:3000`.

## Authentication

All protected endpoints now require authentication via HTTP headers:

### Required Headers

- `X-User-Id`: User identifier (e.g., `U02` or `user:U02`)
- `X-User-Roles`: Comma-separated list of roles (e.g., `RM` or `RM,Division`)
- `X-User-Bu`: Business unit (e.g., `SME`)

### Optional Headers

- `X-User-Division`: Division name
- `X-User-Team-Group`: Team group identifier
- `X-User-Team`: Team name
- `X-User-Sub-Team`: Sub-team name
- `X-User-Coverage-Area`: Coverage area
- `X-User-Manager-Id`: Manager's user ID
- `X-User-Title`: Job title
- `X-User-Oc-Code`: OC code
- `X-User-Location`: Geographic location

## Test Scenarios

### Scenario 1: User U02 Lists Customers

User U02 is an RM with the following attributes:
- Business Unit: `SME`
- Division: `Business Banking L1`
- Team Group: `TG1`
- Team: `Northest 1`
- Sub-team: `TL 1`
- Coverage Area: `Area 1`
- Manager: `user:U06`

**Expected Result**: U02 should see:
- `customer:001` - owned by U02 (same user)
- `customer:003` - same team group and coverage area
- Should NOT see `customer:002` - different team group and coverage area

**Curl Command**:
```bash
curl -X GET http://localhost:3000/api/customers \
  -H "X-User-Id: U02" \
  -H "X-User-Roles: RM" \
  -H "X-User-Bu: SME" \
  -H "X-User-Division: Business Banking L1" \
  -H "X-User-Team-Group: TG1" \
  -H "X-User-Team: Northest 1" \
  -H "X-User-Sub-Team: TL 1" \
  -H "X-User-Coverage-Area: Area 1" \
  -H "X-User-Manager-Id: user:U06"
```

**Expected Response**:
```json
{
  "customers": [
    {
      "id": "customer:001",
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
    {
      "id": "customer:003",
      "kind": "customer",
      "attr": {
        "oc_code": "2100",
        "owner": {
          "id": "user:U04",
          "role": "RM",
          "bu": "SME",
          "division": "Business Banking L1",
          "team_group": "TG1",
          "team": "Northest 1",
          "sub_team": "ARM 1",
          "coverage_area": "Area 1",
          "manager_id": "user:U06"
        }
      }
    }
  ],
  "total": 2,
  "user": {
    "id": "user:U02",
    "roles": ["RM"]
  }
}
```

### Scenario 2: User U03 Lists Customers

User U03 is an RM with different coverage area:
- Business Unit: `SME`
- Division: `Business Banking L1`
- Team Group: `TG2`
- Team: `Northest 1`
- Coverage Area: `Area 2`

**Expected Result**: U03 should only see `customer:002` (owned by U03)

**Curl Command**:
```bash
curl -X GET http://localhost:3000/api/customers \
  -H "X-User-Id: U03" \
  -H "X-User-Roles: RM" \
  -H "X-User-Bu: SME" \
  -H "X-User-Division: Business Banking L1" \
  -H "X-User-Team-Group: TG2" \
  -H "X-User-Team: Northest 1" \
  -H "X-User-Sub-Team: TL 1" \
  -H "X-User-Coverage-Area: Area 2" \
  -H "X-User-Manager-Id: user:U06"
```

### Scenario 3: Division Head Lists Customers

A Division head should see all customers in their division:

**Curl Command**:
```bash
curl -X GET http://localhost:3000/api/customers \
  -H "X-User-Id: U10" \
  -H "X-User-Roles: Division" \
  -H "X-User-Bu: SME" \
  -H "X-User-Division: Business Banking L1"
```

**Expected Result**: Should see all 3 customers (all in Business Banking L1)

### Scenario 4: CEO Lists Customers

CEO should see all customers:

**Curl Command**:
```bash
curl -X GET http://localhost:3000/api/customers \
  -H "X-User-Id: U01" \
  -H "X-User-Roles: CEO" \
  -H "X-User-Bu: SME"
```

**Expected Result**: Should see all 3 customers

### Scenario 5: Get Specific Customer

Get a specific customer by ID:

**Curl Command**:
```bash
curl -X GET http://localhost:3000/api/customers/001 \
  -H "X-User-Id: U02" \
  -H "X-User-Roles: RM" \
  -H "X-User-Bu: SME" \
  -H "X-User-Division: Business Banking L1" \
  -H "X-User-Team-Group: TG1" \
  -H "X-User-Team: Northest 1" \
  -H "X-User-Sub-Team: TL 1" \
  -H "X-User-Coverage-Area: Area 1" \
  -H "X-User-Manager-Id: user:U06"
```

**Expected Response**:
```json
{
  "customer": {
    "id": "customer:001",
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
  }
}
```

## Error Scenarios

### Missing Authentication Headers

**Curl Command**:
```bash
curl -X GET http://localhost:3000/api/customers
```

**Expected Response** (401 Unauthorized):
```json
{
  "error": "Unauthorized",
  "message": "Missing X-User-Id header"
}
```

### Invalid Role

**Curl Command**:
```bash
curl -X GET http://localhost:3000/api/customers \
  -H "X-User-Id: U02" \
  -H "X-User-Roles: InvalidRole" \
  -H "X-User-Bu: SME"
```

**Expected Response** (401 Unauthorized):
```json
{
  "error": "Unauthorized",
  "message": "Invalid roles: InvalidRole"
}
```

### Unauthorized Access

Try to access a customer that U02 doesn't have permission to view:

**Curl Command**:
```bash
curl -X GET http://localhost:3000/api/customers/002 \
  -H "X-User-Id: U02" \
  -H "X-User-Roles: RM" \
  -H "X-User-Bu: SME" \
  -H "X-User-Division: Business Banking L1" \
  -H "X-User-Team-Group: TG1" \
  -H "X-User-Team: Northest 1" \
  -H "X-User-Sub-Team: TL 1" \
  -H "X-User-Coverage-Area: Area 1" \
  -H "X-User-Manager-Id: user:U06"
```

**Expected Response** (403 Forbidden):
```json
{
  "error": "Forbidden",
  "message": "Access denied: Insufficient permissions to perform 'read' on customer:002"
}
```

## Using the Authorization API Directly

You can also use the `/api/authz/check` endpoint to test authorization without authentication:

**Curl Command**:
```bash
curl -X POST http://localhost:3000/api/authz/check \
  -H "Content-Type: application/json" \
  -d '{
    "principal": {
      "id": "user:U02",
      "roles": ["RM"],
      "attr": {
        "bu": "SME",
        "division": "Business Banking L1",
        "team_group": "TG1",
        "team": "Northest 1",
        "sub_team": "TL 1",
        "coverage_area": "Area 1",
        "manager_id": "user:U06"
      }
    },
    "resource": {
      "id": "customer:001",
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
  }'
```

## Testing Tips

1. **Use jq for pretty output**: Pipe curl output through `jq` for better readability:
   ```bash
   curl ... | jq
   ```

2. **Save headers to a file**: Create a file with common headers:
   ```bash
   # u02-headers.txt
   X-User-Id: U02
   X-User-Roles: RM
   X-User-Bu: SME
   X-User-Division: Business Banking L1
   X-User-Team-Group: TG1
   X-User-Team: Northest 1
   X-User-Sub-Team: TL 1
   X-User-Coverage-Area: Area 1
   X-User-Manager-Id: user:U06
   ```
   
   Then use with curl:
   ```bash
   curl -X GET http://localhost:3000/api/customers -H @u02-headers.txt
   ```

3. **Check response status**: Add `-i` flag to see HTTP status codes:
   ```bash
   curl -i -X GET http://localhost:3000/api/customers ...
   ```

4. **Verbose output**: Use `-v` for debugging:
   ```bash
   curl -v -X GET http://localhost:3000/api/customers ...
   ```

