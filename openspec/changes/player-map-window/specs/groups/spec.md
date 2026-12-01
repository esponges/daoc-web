## ADDED Requirements

### Requirement: Members' positions reach the map
The `group` message SHALL carry, for each member in the same zone as the receiver, their position in zone units as optional `x` and `y`. A member in another zone or not in the game SHALL carry neither. The fields are additive: clients that ignore them are unaffected.

#### Scenario: Member in the same zone
- **WHEN** two grouped players stand in the same zone
- **THEN** each one's `group` message gives the other's `x` and `y`

#### Scenario: Member in another zone
- **WHEN** a member is in another zone
- **THEN** their entry has no `x` or `y`
