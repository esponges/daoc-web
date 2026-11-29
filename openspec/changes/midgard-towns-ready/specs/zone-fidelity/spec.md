# Spec Delta

## ADDED Requirements

### Requirement: Zone-space fixtures are placed in zone coordinates
A fixture at X = 0 and Y = 0 whose model's geometry lies more than one zone block (8,192 units) from its own origin carries a piece of the zone authored in zone space. The converter SHALL place that geometry by its own coordinates, with y negated, and without the fixture's ground snap. Its collision hull and floors SHALL be placed the same way. Measured 2026-11-29: Aegirhamn's pieces run from y −48,421 to −41,574 in the model, and its townspeople stand at y 43,000–44,800.

#### Scenario: Aegirhamn
- **WHEN** zone 151 (Aegir's Landing) is converted and viewed at the town square
- **THEN** Aegirhamn's buildings and deck stand there, and the townspeople's imported heights (about 3,866) are within 25 units of a floor of them

#### Scenario: Other places built the same way
- **WHEN** Munin Sound (155), Delling Crater (153) and the Gripklosa Mountains (152) are converted
- **THEN** Knarr, the crater and the Trollheim Entrance stand in their zones, and the share of each zone's spawns more than 150 units above the ground falls to under 3 percent, against 13 percent in Aegir's Landing and 16 in Delling Crater before

#### Scenario: An ordinary fixture
- **WHEN** a fixture stands anywhere but (0, 0), or its model lies near its own origin
- **THEN** it is placed as before

### Requirement: Home-realm border keep gates stand open
In a home-realm zone (Midgard's regions 100 and 151, and the other realms' home regions), a fixture model whose node tree has door nodes (`door001`, `door002`, and so on, holding gate leaves and portcullises) SHALL be converted without those nodes' meshes: they are neither drawn nor collided. Doors that open and close in the frontiers are out of scope. Status: provisional.

#### Scenario: Svasud Faste
- **WHEN** a player stands at Svasud Faste's bindstone, inside the border keep, and walks out
- **THEN** they pass through the gateway into the open, more than 600 units away

#### Scenario: A frontier keep
- **WHEN** a keep stands in a frontier zone
- **THEN** its doors are converted as before
