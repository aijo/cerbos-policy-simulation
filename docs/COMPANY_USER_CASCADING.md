# Company and User Resources with Bidirectional Cascading Permissions

This document explains how to use the company and user resources with bidirectional cascading permissions in the Cerbos authorization system.

## Overview

The system implements a three-tier relationship model with **bidirectional cascading**:

```
Customer ←→ Company ←→ User (Business Owner)
```

**Bidirectional Cascading Rules**:

1. **Forward Cascading (Customer → Company → User)**:
   - If you can view a customer, you can view companies where that customer is a business owner/shareholder
   - If you can view a company, you can view users who are business owners of that company

2. **Reverse Cascading (Company → Customer)**:
   - If you can view a company, you can view customers who are business owners or shareholders of that company

This creates a complete access graph where permissions flow in both directions through the relationship hierarchy.

## Resource Types

### 1. Company Resource

Represents a company with an owner and relationships to customers.

**Attributes:**
- `company_id` (required): Unique company identifier
- `company_name` (required): Company name
- `owner` (required): Company owner/relationship manager (same structure as customer owner)
  - `id`: Owner user ID
  - `role`: Owner role (CEO, Division, BD, ARM, TL, RM Coverage, RM)
  - `bu`: Business unit
  - `division`, `team_group`, `team`, `sub_team`, `coverage_area`, `manager_id`: Organizational attributes
- `registration_number`: Company registration number
- `industry`: Industry sector
- `oc_code`: Company OC code
- `segment`: Company segment
- `relationships` (required): Array of customer relationships

**Relationship Types:**
- `business_owner`: Customer owns the business
- `shareholder`: Customer is a shareholder
- `director`: Customer is a director
- `authorized_signatory`: Customer is an authorized signatory

### 2. Customer Resource (Enhanced)

Represents a customer with optional company relationships.

**Attributes:**
- `oc_code` (required): Customer OC code
- `owner` (required): Customer owner metadata
- `segment`: Customer segment
- `related_companies`: Array of companies where this customer is a business owner/shareholder (for reverse cascading)

### 3. User Resource

Represents a user who may be a business owner of companies.

**Attributes:**
- `user_id` (required): User identifier
- `name`: User name
- `email`: User email
- `department`: User department
- `role`: User role
- `bu`: Business unit
- `division`: Division
- `team_group`: Team group
- `team`: Team
- `sub_team`: Sub-team
- `coverage_area`: Coverage area
- `related_companies`: Array of companies where this user is a business owner/shareholder

## Usage Examples

### Creating a Company Resource

```typescript
import { CompanyResourceBuilder } from './models/resource.model';

const company = new CompanyResourceBuilder('company:C001')
  .withCompanyId('C001')
  .withCompanyName('Tech Solutions Ltd')
  .withOwner({
    id: 'user:U02',
    role: 'RM',
    bu: 'SME',
    division: 'Business Banking L1',
    team: 'Northest 1',
    sub_team: 'TL 1',
    coverage_area: 'Area 1',
    manager_id: 'user:U06'
  })
  .withRegistrationNumber('REG123456')
  .withIndustry('Technology')
  .withOcCode('2100')
  .withRelationships([
    {
      customer_id: 'customer:001',
      relationship_type: 'business_owner'
    },
    {
      customer_id: 'customer:002',
      relationship_type: 'shareholder',
      ownership_percentage: 25
    }
  ])
  .build();
```

### Creating a User Resource

```typescript
import { UserResourceBuilder } from './models/resource.model';

const user = new UserResourceBuilder('user:U100')
  .withUserId('user:U100')
  .withName('John Business Owner')
  .withEmail('john@example.com')
  .withBusinessUnit('SME')
  .withDivision('Business Banking L1')
  .withTeam('Northest 1')
  .withRelatedCompanies([
    {
      company_id: 'company:C001',
      relationship_type: 'business_owner'
    }
  ])
  .build();
```

### Checking Permissions

```typescript
import { authorizationService } from './services/authz.service';
import { createPrincipal } from './models/principal.model';

// Create principal (RM user)
const principal = createPrincipal('user:U02', ['RM'], {
  bu: 'SME',
  division: 'Business Banking L1',
  team: 'Northest 1',
  sub_team: 'TL 1',
});

// Check if RM can view the company
const companyAccess = await authorizationService.checkPermission(
  principal,
  company,
  'read'
);

// Check if RM can view the business owner user (cascading permission)
const userAccess = await authorizationService.checkPermission(
  principal,
  user,
  'read'
);

console.log('Can view company:', companyAccess.allowed);
console.log('Can view business owner:', userAccess.allowed);
```

## Permission Rules

### Company Access Rules

Companies follow the **same organizational hierarchy rules as customers**:

| Role | Can View Company If... |
|------|------------------------|
| CEO | Always |
| Division | Company owner is in their division |
| BD | Company owner is in their team AND they are the manager |
| ARM | Company owner is in their team group AND owner role is TL/RM |
| TL | Company owner is in same team/sub-team AND owner role is TL/RM |
| RM Coverage | Company owner is in their coverage area |
| RM | They are the company owner |
| SME Support/Admin/Management | Company owner is in their BU AND OC code starts with "2" or equals "3965" |

### Customer Access Rules (with Reverse Cascading)

Customers follow their normal organizational hierarchy rules, PLUS:

| Role | Can View Customer If... (Reverse Cascading) |
|------|---------------------------------------------|
| All Roles | Customer is business owner OR shareholder of a company they can access |

**Important**: Both `business_owner` AND `shareholder` relationships enable reverse cascading from company to customer.

### User Access Rules (Forward Cascading)

| Role | Can View User If... |
|------|---------------------|
| CEO | Always |
| Division | User is in same division OR user is business owner of accessible company |
| BD | User is in same team OR user is business owner of accessible company |
| ARM | User is in same team group OR user is business owner of accessible company |
| TL | User is in same team/sub-team OR user is business owner of accessible company |
| RM Coverage | User is in same coverage area OR user is business owner of accessible company |
| RM | User is business owner of accessible company |
| SME Support/Admin/Management | User is in same BU |

**Important**: Only `business_owner` relationships cascade from company to user. Shareholders, directors, and authorized signatories do NOT grant cascading access to view those users.

## Example Scenarios

### Scenario 1: Forward Cascading (Customer → Company → User)

**Setup:**
1. **Customer C001** is owned by RM user U02
2. **Company COMP001** is owned by RM user U02 and has relationship: Customer C001 is a business owner
3. **User U100** is a business owner of Company COMP001

**Access Flow for RM user U02:**

```
1. Customer C001
   ✅ ALLOWED - Direct ownership (RM owns this customer)

2. Company COMP001
   ✅ ALLOWED - Direct ownership (RM owns this company)

3. User U100
   ✅ ALLOWED - Forward cascading (U100 is business owner of COMP001)
```

### Scenario 2: Reverse Cascading (Company → Customer)

**Setup:**
1. **Company COMP001** is owned by RM user U02
2. **Customer C200** is a business owner of Company COMP001
3. Customer C200 is owned by a different RM (U03)

**Access Flow for RM user U02:**

```
1. Company COMP001
   ✅ ALLOWED - Direct ownership (RM owns this company)

2. Customer C200
   ✅ ALLOWED - Reverse cascading (C200 is business owner of COMP001)

   Even though C200 is owned by a different RM, U02 can view it because
   C200 has a business owner relationship with COMP001
```

### Scenario 3: Bidirectional Access

**Setup:**
1. **RM user U02** owns Customer C001
2. **Customer C001** is business owner of Company COMP001
3. **Company COMP001** is owned by RM U02
4. **Customer C200** is shareholder of Company COMP001
5. **User U100** is business owner of Company COMP001

**Complete Access Graph for RM user U02:**

```
Customer C001 ←→ Company COMP001 ←→ Customer C200
                       ↓
                   User U100

✅ Customer C001 - Direct ownership
✅ Company COMP001 - Direct ownership
✅ Customer C200 - Reverse cascading (shareholder of COMP001)
✅ User U100 - Forward cascading (business owner of COMP001)
```

### Code Example

```typescript
// RM user U02
const rmPrincipal = createPrincipal('user:U02', ['RM'], {
  bu: 'SME',
  division: 'Business Banking L1',
  team: 'Northest 1',
});

// Customer owned by RM
const customer = new CustomerResourceBuilder('customer:C001')
  .withOwner({
    id: 'user:U02',
    role: 'RM',
    bu: 'SME',
    division: 'Business Banking L1',
    team: 'Northest 1',
  })
  .withOcCode('2001')
  .build();

// Company with customer as business owner
const company = new CompanyResourceBuilder('company:COMP001')
  .withCompanyId('COMP001')
  .withCompanyName('Tech Solutions Ltd')
  .withRelationships([
    {
      customer_id: 'customer:C001',
      relationship_type: 'business_owner'
    }
  ])
  .build();

// User who is business owner of company
const businessOwner = new UserResourceBuilder('user:U100')
  .withUserId('user:U100')
  .withName('John Business Owner')
  .withRelatedCompanies([
    {
      company_id: 'company:COMP001',
      relationship_type: 'business_owner'
    }
  ])
  .build();

// Check all permissions
const results = await authorizationService.checkBatch(
  rmPrincipal,
  [customer, company, businessOwner],
  'read'
);

// All should be allowed due to cascading permissions
console.log(results);
// {
//   'customer:C001': { allowed: true },
//   'company:COMP001': { allowed: true },
//   'user:U100': { allowed: true }
// }
```

## Testing

Run the policy tests to verify the cascading permissions:

```bash
# Using npm script (requires Cerbos CLI)
npm run test:policies

# Using Docker
docker run --rm -v $(pwd)/cerbos/policies:/policies \
  ghcr.io/cerbos/cerbos:latest test /policies
```

Test file location: `cerbos/tests/company_test.yaml`

## Important Notes

1. **Relationship Direction**: The relationship is stored on the company resource, pointing to customers. This allows efficient querying of "which customers are related to this company".

2. **Business Owner Only**: Only users with `business_owner` relationship type get cascading access. Shareholders, directors, and authorized signatories do not.

3. **Transitive Access**: The cascading is one level deep. If User A can view Customer B, and Customer B owns Company C, and User D owns Company C, then User A can view User D. But it doesn't cascade further.

4. **Performance**: When checking access to many users, consider using batch operations to reduce the number of authorization checks.

5. **Data Consistency**: Ensure that the `relationships` array on companies and `related_companies` array on users are kept in sync with your actual business data.

## API Endpoints

### Check Company Access

```http
POST /api/authz/check
Content-Type: application/json

{
  "principal": {
    "id": "user:U02",
    "roles": ["RM"],
    "attr": { "bu": "SME", "team": "Northest 1" }
  },
  "resource": {
    "id": "company:C001",
    "kind": "company",
    "attr": {
      "company_id": "C001",
      "company_name": "Tech Solutions Ltd",
      "relationships": [
        { "customer_id": "customer:001", "relationship_type": "business_owner" }
      ]
    }
  },
  "action": "read"
}
```

### Check User Access (Cascading)

```http
POST /api/authz/check
Content-Type: application/json

{
  "principal": {
    "id": "user:U02",
    "roles": ["RM"],
    "attr": { "bu": "SME", "team": "Northest 1" }
  },
  "resource": {
    "id": "user:U100",
    "kind": "user",
    "attr": {
      "user_id": "user:U100",
      "name": "John Business Owner",
      "related_companies": [
        { "company_id": "company:C001", "relationship_type": "business_owner" }
      ]
    }
  },
  "action": "read"
}
```

## Troubleshooting

### User cannot view company despite owning related customer

**Check:**
1. Verify the `relationships` array on the company includes the customer ID
2. Ensure the customer ID format matches (e.g., "customer:001")
3. Confirm the user has permission to view the customer first

### Cascading permission not working for user

**Check:**
1. Verify the user has `related_companies` array populated
2. Ensure the relationship type is `business_owner` (not shareholder, director, etc.)
3. Confirm the company ID in `related_companies` matches the actual company
4. Verify the user has permission to view the company first

### Policy compilation errors

**Check:**
1. All required fields are present in schemas
2. Relationship arrays are properly formatted
3. Policy syntax is correct (all rules have roles specified)

## Related Documentation

- [Policy Rules](./POLICY_RULES.md) - Detailed policy rules for all resources
- [Roles Guide](./ROLES_GUIDE.md) - Role hierarchy and permissions
- [Quick Reference](./QUICK_REFERENCE.md) - API and builder examples

