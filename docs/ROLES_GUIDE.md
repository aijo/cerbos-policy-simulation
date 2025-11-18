# Roles in Cerbos - Customer Access Model

This guide explains how roles are defined inside the application, how they map to Cerbos policies, and what attributes are required for the new SME customer access rules.

## Current Roles

All available roles live in `src/models/principal.model.ts:6`.

| Role | Description |
|------|-------------|
| `CEO` | Unrestricted access to every customer. |
| `SME Management` | BU-wide visibility for selected OC codes. |
| `Division` | Division heads. Access is scoped by the customer owner division. |
| `BD` | Business directors that manage RMs on their team. |
| `ARM` | Assistant relationship managers tied to a team group. |
| `TL` | Team leads that oversee TL/RM sub-teams. |
| `RM Coverage` | Relationship managers assigned to specific coverage areas. |
| `RM` | Standard relationship managers (owner-based access). |
| `SME Support` | Support operations for SME BU with OC-code based access. |
| `SME Admin` | Admin staff for SME BU with the same OC-code based access. |
| `System` | Service accounts used for automation (principal policy only). |

## Where Roles Are Used

### Cerbos Policy

`cerbos/policies/resource_policies/customer_vvip_and_relationship_read_access.yaml` encodes the ABAC checks:

```yaml
- actions: ["read"]
  roles: ["BD"]
  condition:
    match:
      expr: |
        R.attr.owner.team == P.attr.team &&
        R.attr.owner.manager_id == P.id
```

Every rule referenced in `docs/POLICY_RULES.md` maps to an equivalent CEL expression inside this policy file.

### Application Code

`src/middleware/authz.middleware.ts` converts the authenticated user object into a Cerbos principal:

```typescript
const principal = {
  id: user.id,
  roles: user.roles,             // ['RM'], ['Division'], ...
  attr: {
    bu: user.bu,
    division: user.division,
    team_group: user.teamGroup,
    team: user.team,
    sub_team: user.subTeam,
    coverage_area: user.coverageArea,
    manager_id: user.managerId,
  },
};
```

`src/index.ts` shows how mock users/customers are built with the same structure so the sample API aligns with the policies.

## Attribute Reference

| Attribute | Source | Used By |
|-----------|--------|---------|
| `bu` | Authentication payload (`req.user.bu`) | SME Support/Admin/Management, OC-code rules |
| `division` | Authentication | Division rule |
| `team_group` | Authentication | ARM rule |
| `team` | Authentication | BD and TL rules |
| `sub_team` | Authentication | TL rule |
| `coverage_area` | Authentication | RM Coverage rule |
| `manager_id` | Authentication | BD rule |

Resource attributes mirror the owner information plus the `oc_code`. See `cerbos/policies/_schemas/customer.json` for the authoritative schema.

## Adding a New Role

1. **Update the TypeScript union**  
   Add the role to `UserRole` in `src/models/principal.model.ts`.

2. **Update policy logic**  
   Create a new rule (or extend an existing one) in `cerbos/policies/resource_policies/customer_vvip_and_relationship_read_access.yaml`.

3. **Extend documentation & fixtures**  
   - Add the role to the tables in `docs/USER_STRUCTURE.md`, `docs/USER_PERMISSION.md`, and `docs/POLICY_RULES.md`.  
   - Add a representative principal/resource to `cerbos/tests/customer_test.yaml`.
   - Update integration tests in `tests/integration/authz.service.test.ts` if required.

4. **Regenerate fixtures**  
   Run `npm run test:policies` to compile policies and execute Cerbos tests.

Keeping these steps in sync ensures that code, documentation, and policies always describe the same access model.
