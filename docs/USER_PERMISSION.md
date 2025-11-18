# User Permission

Role to resource permission mapping consumed by the Cerbos RBAC/ABAC policies. All roles act on the `customer` resource (other features inherit from the same roles but are out of scope here).

| Role | Resource | Actions | Notes |
|------|----------|---------|-------|
| CEO | Customer | read | Global access, no filters applied. |
| SME Management | Customer | read | Limited to OC code pattern `2*` or `3965` within their BU. |
| Division | Customer | read | Limited to customers whose owner division matches the principal division. |
| BD | Customer | read | Limited to customers whose owner team matches the BD team **and** where the BD is set as `manager_id`. |
| ARM | Customer | read | Limited to team group matches when the owner role is TL/RM. |
| TL | Customer | read | Same team and sub-team, owner role TL/RM. |
| RM Coverage | Customer | read | Coverage-area based access. |
| RM | Customer | read | Owner-only access. |
| SME Support | Customer | read | Same BU and OC code pattern `2*` or `3965`. |
| SME Admin | Customer | read | Same BU and OC code pattern `2*` or `3965`. |

> Updating the table above should always be accompanied by equivalent changes in `docs/POLICY_RULES.md` and `cerbos/policies/resource_policies/customer_vvip_and_relationship_read_access.yaml`.
