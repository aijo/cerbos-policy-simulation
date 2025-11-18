# Policy Rules

Attribute-based conditions enforced by `cerbos/policies/resource_policies/customer_vvip_and_relationship_read_access.yaml`.

| Role | Action | Expression |
|------|--------|------------|
| CEO | read | `ALLOW` – no filters. |
| Division | read | `ALLOW` where `R.attr.owner.division == P.attr.division`. |
| BD | read | `ALLOW` where `R.attr.owner.team == P.attr.team` **and** `R.attr.owner.manager_id == P.id`. |
| ARM | read | `ALLOW` where `R.attr.owner.team_group == P.attr.team_group` **and** `R.attr.owner.role in ["TL","RM"]`. |
| TL | read | `ALLOW` where `R.attr.owner.team == P.attr.team` **and** `R.attr.owner.sub_team == P.attr.sub_team` **and** `R.attr.owner.role in ["TL","RM"]`. |
| RM Coverage | read | `ALLOW` where `R.attr.owner.coverage_area == P.attr.coverage_area`. |
| RM | read | `ALLOW` where `R.attr.owner.id == P.id`. |
| SME Support / SME Admin / SME Management | read | `ALLOW` where `R.attr.owner.bu == P.attr.bu` **and** `string(R.attr.oc_code).startsWith("2") || string(R.attr.oc_code) == "3965"`. |

> The expressions above are now encoded as CEL snippets directly in the Cerbos policy file. Update both files together whenever a rule changes.
