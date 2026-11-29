# Spec Delta

## ADDED Requirements

### Requirement: A bindstone the install places is a bind point
Where the install's scenery places a Bindstone model in a zone and the community data has no bind row within 750 units of it, the world SHALL have a bind point there. It takes the default radius of 750, and the realm of the zone's region. It is added when the world is loaded, from the converted scenery, so existing world stores get it without a re-import.

#### Scenario: Midgard's two
- **WHEN** the world is loaded with Midgard's scenery converted
- **THEN** bind points are added at (12179, 16749) in the Vale of Mularn and (40312, 21128) in East Svealand, the two bindstones with no bind row (measured 2026-11-29; every other one lies within 70 units of a row)

#### Scenario: The East Svealand bindstone
- **WHEN** a Midgard character stands at the bindstone the scenery places at (40312, 21128) in East Svealand and types `/bind`
- **THEN** they are bound there

#### Scenario: A bindstone the data already has
- **WHEN** a Bindstone model stands within 750 units of a bind row
- **THEN** no second bind point is added
