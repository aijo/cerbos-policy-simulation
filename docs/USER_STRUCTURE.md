# User Structure

Canonical user attributes used to build Cerbos principals. Every column maps 1:1 with `PrincipalAttributes` in `src/models/principal.model.ts`.

| User | Role | BU | Division | Team Group | Team | Sub-Team | Coverage Area | Manager |
|------|------|----|----------|------------|------|----------|---------------|---------|
| U01 | CEO | SME |  |  |  |  |  |  |
| U02 | RM | SME | Business Banking L1 | TG1 | Northest 1 | TL 1 | Area 1 | U06 |
| U03 | RM | SME | Business Banking L1 | TG2 | Northest 1 | TL 1 | Area 2 | U07 |
| U04 | RM | SME | Business Banking L1 | TG1 | Northest 1 | ARM 1 | Area 1 | U06 |
| U05 | RM Coverage | SME | Business Banking L2 | TG1 | Northest 1 | TL 1 | Area 1 |  |
| U06 | TL | SME | Business Banking L1 | TG1 | Northest 1 | TL 1 |  | U01 |
| U07 | TL | SME | Business Banking L1 | TG2 | Northest 2 | TL 1 |  | U01 |
| U08 | BD | SME | Business Banking L1 |  | Northest 1 |  |  |  |
| U09 | ARM | SME | Business Banking L1 | TG1 | Northest 1 | ARM 1 |  |  |
| U10 | Division | SME | Business Banking L1 |  | Northest 1 |  |  |  |
| U11 | SME Management | SME | Business Banking L1 |  | Northest 1 |  |  |  |
| U12 | SME Support | SME |  |  |  |  |  |  |
| U13 | SME Admin | SME |  |  |  |  |  |  |
| U14 | BD | SME | Business Banking L2 |  | BD 2-1 |  |  |  |

> **Notes**
> - Empty cells mean the attribute is not relevant for the role.
> - `Manager` is used to populate `manager_id` for RM → BD relationships (needed for BD rules).
> - These rows are mirrored in the mock data under `src/index.ts` and the Cerbos test suite to keep everything in sync.
