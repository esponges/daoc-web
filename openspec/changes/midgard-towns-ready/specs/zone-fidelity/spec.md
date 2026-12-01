# Spec Delta

## ADDED Requirements

### Requirement: Zone-space fixtures are placed in zone coordinates
A fixture at X = 0 and Y = 0 whose model's geometry lies more than one zone block (8,192 units) from its own origin carries a piece of the zone authored in zone space. The converter SHALL place that geometry by its own coordinates, with y negated, and without the fixture's ground snap. Its collision hull and floors SHALL be placed the same way. Measured 2026-11-29: Aegirhamn's pieces run from y −48,421 to −41,574 in the model, and its townspeople stand at y 43,000–44,800.

#### Scenario: Aegirhamn
- **WHEN** zone 151 (Aegir's Landing) is converted and viewed at the town square
- **THEN** Aegirhamn's buildings and deck stand there, and its townspeople stand on them

#### Scenario: Other places built the same way
- **WHEN** Aegir's Landing (151), Delling Crater (153) and Munin Sound (155) are converted
- **THEN** Aegirhamn, the crater and Knarr stand in their zones, and the share of each zone's walking spawns (those not flagged flying) more than 150 units above the ground is under 3 percent
- **AND** Trollheim's way out arrives on the Trollheim Entrance in the Gripklosa Mountains

#### Scenario: An ordinary fixture
- **WHEN** a fixture stands anywhere but (0, 0), or its model lies near its own origin
- **THEN** it is placed as before

### Requirement: Home-realm doors stand open
In a home-realm zone (regions 1, 51, 100, 151, 181 and 200), a fixture model whose node tree has door nodes (`door001`, `door002`, and so on, holding gate leaves and portcullises) SHALL be converted without those nodes' meshes: they are neither drawn nor collided. The classic frontiers share those regions, so relic keeps, frontier keeps, gate forts and mile forts, told by their model names, SHALL keep their doors. Doors that open and close are out of scope. Status: provisional.

#### Scenario: Svasud Faste
- **WHEN** Svasud Faste's keep is walked from outside it, or from its courtyard
- **THEN** each of its services is reached, through the open gateways

#### Scenario: A frontier keep
- **WHEN** a relic keep or frontier keep stands in a frontier zone
- **THEN** its doors are converted as before

### Requirement: A city is walked on its own collision meshes
In a city, the server and the client SHALL collide with, and stand on, the collision meshes of the city's pieces, and its door nodes SHALL be left out of both what is drawn and what is walked on. A dungeon, and a city converted without the meshes, SHALL be walked on its drawn geometry. Status: provisional.

#### Scenario: Jordheim
- **WHEN** the census walks Jordheim from its bindstone clerk
- **THEN** every service is reached

#### Scenario: A doorway with a curtain
- **WHEN** a player walks through a doorway of Jordheim that has a curtain tied back across part of it
- **THEN** they pass through, and the client's prediction agrees with the server

### Requirement: A walker fits the houses' doorways
A walker's radius SHALL be 24 units, on the server and in the client. Jordheim's house doorways are about 64 units clear. Status: provisional.

#### Scenario: A house in Jordheim
- **WHEN** a player walks straight at a house doorway of Jordheim
- **THEN** they pass through it
