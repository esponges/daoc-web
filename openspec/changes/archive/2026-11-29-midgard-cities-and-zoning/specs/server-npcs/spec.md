# Spec Delta

## ADDED Requirements

### Requirement: Creatures in an interior stand on its floor
In a converted city or dungeon, each spawn SHALL be set on a floor within 60 units of its imported height, not on a storey above or below. A spawn with no such floor SHALL keep its imported height and be counted. As it roams or chases, it SHALL stay on that storey's floor and SHALL NOT pass through walls. The census SHALL report, per Midgard interior, how many spawns have no floor at their height.

#### Scenario: Spindelhalla after alignment
- **WHEN** Spindelhalla is loaded after it is aligned
- **THEN** at least 90 percent of its creatures stand within 60 units of their imported height, and none starts on a lower storey

#### Scenario: A creature roaming in Jordheim
- **WHEN** a townsperson in Jordheim wanders within its roam
- **THEN** it stays on the street or floor it started on, and does not walk through a building's wall

#### Scenario: A spawn with no floor
- **WHEN** an interior spawn has no floor within 60 units of its imported height
- **THEN** it keeps that height, and the census lists it under its interior
