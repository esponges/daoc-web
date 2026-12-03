# zone-fidelity Specification

## Purpose

Defines what a converted outdoor zone must show in the viewer (terrain, ground detail, grass and placed scenery) and how the census reports and guards that per zone, so that "converted" means "looks right" and not just "files read".

## Requirements

### Requirement: Terrain draws in every converted zone
The viewer SHALL draw a converted zone's terrain whether or not the zone has ground detail layers, and the draw SHALL raise no WebGL error.

#### Scenario: Zone without ground detail
- **WHEN** the viewer opens a zone whose zone.json has no ground detail (for example zone 102, West Svealand)
- **THEN** the terrain is drawn from the colour atlas, lit and fogged like any other zone, and `gl.getError()` reports no error after a frame

#### Scenario: Zone with ground detail
- **WHEN** the viewer opens zone 100 (Vale of Mularn)
- **THEN** it renders as before this change

### Requirement: Ground detail converts from every reference tile format
zoneconv SHALL accept the zone's pre-blended reference tiles as either DDS or BMP when checking how the detail layers combine.

#### Scenario: Older zone with BMP tiles
- **WHEN** zoneconv converts zone 102, whose tex archive holds `tex*.bmp`
- **THEN** the zone gets ground detail and zoneconv prints the agreement it measured against those tiles

### Requirement: Ground detail finds frontier layer textures
zoneconv SHALL look up a frontier zone's layer textures in the frontier terrain-texture directory before the classic one.

#### Scenario: Frontier Odin's Gate
- **WHEN** zoneconv converts zone 167
- **THEN** layers such as `Odin_color` are found and the zone gets ground detail

### Requirement: Ground detail accepts masks of any square size
zoneconv SHALL resample square mask tiles of any size to the viewer's mask resolution, instead of skipping the zone.

#### Scenario: 64 px masks
- **WHEN** zoneconv converts zone 170, whose masks are 64 px
- **THEN** the zone gets ground detail

### Requirement: Weighted-average layer blends are drawn
When a zone's layers fit the game's own tiles best as a weighted average, zoneconv SHALL record that blend rule and the viewer SHALL draw the layers with it.

#### Scenario: Weighted zone
- **WHEN** zoneconv converts zone 108 (Raumarik)
- **THEN** zone.json carries ground detail marked as a weighted blend, and the viewer draws the layers normalised by their mask weights

#### Scenario: Painted zone unchanged
- **WHEN** zoneconv converts zone 100
- **THEN** its ground detail is marked as painted in order, and the output is byte-identical to that before this change

### Requirement: Grass converts from higher-resolution maps
zoneconv SHALL convert grass when the grass and density maps are an integer multiple of the heightmap grid, placing grass at the maps' own resolution.

#### Scenario: Shrouded Isles grass
- **WHEN** zoneconv converts zone 152, with 512 px grass maps and a 256-cell heightmap
- **THEN** the zone gets grass

#### Scenario: Zone without a grass map
- **WHEN** a zone's data archive has no grass map (for example zone 111, Uppland)
- **THEN** zoneconv skips grass and the census records "no grass map" as the reason

### Requirement: Tree clusters are placed as their trees
A placed model listed in the game's tree cluster table SHALL be converted as its base tree, drawn once at each of the cluster's offsets, rotated and scaled with the placement.

#### Scenario: Frontier forest
- **WHEN** propconv converts zone 170 (frontier Uppland)
- **THEN** placements of `Npintre1-sCL5.nif` and the other clusters appear as groups of trees, and the census counts them as converting

#### Scenario: Cluster with fewer offsets
- **WHEN** a cluster row has unused offset slots, written as zeros
- **THEN** only the listed offsets produce trees

### Requirement: Atlas layout is verified against the game's own tiles
zoneconv SHALL choose the colour atlas tile layout by agreement with the zone's pre-blended reference tiles when they exist, and SHALL report the agreement for the chosen layout and the best alternative.

#### Scenario: Flat zone
- **WHEN** zoneconv converts zone 107 (Vanern Swamp), where brightness barely tracks height
- **THEN** the layout is chosen by the reference tiles and printed with its agreement, and the terrain colours line up with the zone's shorelines in the viewer

#### Scenario: No reference tiles
- **WHEN** a zone has no reference tiles
- **THEN** zoneconv falls back to correlating brightness with height, and warns when that correlation is weak

### Requirement: Census reports per-zone fidelity
For every outdoor zone, the census SHALL report whether the terrain is drawable, the atlas layout and its agreement, whether ground detail converts (or why not), whether grass converts (or why not), and placements against those converting.

#### Scenario: Reason recorded
- **WHEN** a zone's ground detail cannot convert
- **THEN** its census row carries the reason in a `detail` field, and README.md lists it

#### Scenario: Deterministic output
- **WHEN** the census runs twice on the same install
- **THEN** census.json is byte-identical

### Requirement: Midgard zones are guarded against regression
A test SHALL fail if any Midgard outdoor zone present in the install loses terrain, ground detail, grass or converting placements, compared with the counts recorded in the census.

#### Scenario: Every Midgard zone complete
- **WHEN** the test runs against an install with zones 100–108, 111–113, 115, 116, 151–156, 158 and 167–170
- **THEN** each zone has drawable terrain and ground detail, each zone that has a grass map has grass, and every placement converts unless the census records a verified reason it cannot

#### Scenario: No install
- **WHEN** the test runs under `-short` or without a game install
- **THEN** it is skipped

### Requirement: Census reports interior zones
For every city and dungeon zone present, the census SHALL dry-run its layout as the converter reads it, and report the zone's kind, its placements against those converting, the models that do not convert and why, and whether its entrances and lights lie within its geometry.

#### Scenario: A dungeon row
- **WHEN** the census runs
- **THEN** zone 125's row gives kind dungeon, 196 placements (194 pieces and 2 props) with all converting, and its entrances and lights inside the geometry

#### Scenario: Deterministic output
- **WHEN** the census runs twice on the same install
- **THEN** census.json is byte-identical, interior rows included

### Requirement: Midgard interiors are guarded against regression
A test SHALL fail if Jordheim or any of the twelve Midgard dungeons present in the install loses a converting placement, or has an entrance or light outside its geometry, compared with the census baseline.

#### Scenario: Every Midgard interior complete
- **WHEN** the test runs against an install with zones 120, 125–129, 149, 150, 160, 161, 188, 189 and 226
- **THEN** every placement in each converts, unless the census records a verified reason it cannot, and every entrance and light lies within the geometry

#### Scenario: No install
- **WHEN** the test runs under `-short` or without a game install
- **THEN** it is skipped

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

### Requirement: A model is baked from its nearest detail level
Where a model holds a detail switch, the converter SHALL bake the child whose range starts nearest the camera, wherever it stands in the child list, and SHALL NOT draw the placeholder boxes named `!LoD_cullme_*`.

#### Scenario: The Gates of Jordheim
- **WHEN** zone 101 (East Svealand) is converted
- **THEN** `jordgate.nif` is baked from its `near` branch, about 5,200 triangles with the metalwork, although `far` is listed first

#### Scenario: Near level listed first
- **WHEN** a model lists the range starting at 0 first
- **THEN** that child is baked, as before
