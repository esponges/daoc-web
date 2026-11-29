# interior-layout Specification

## Purpose
Reads a city or dungeon zone, which has no heightmap and is assembled from model pieces, into baked scenery in zone coordinates, along with the entrances and lights the viewer needs to present it.

## Requirements

### Requirement: Dungeon pieces are placed from the layout
For a dungeon zone, the converter SHALL place each `dungeon.place` row's piece (indexed into `dungeon.chunk`) at its position and axis-angle rotation, with pieces found in the dungeon piece directories.

#### Scenario: Spindelhalla
- **WHEN** the converter runs on zone 125
- **THEN** it writes 194 placed pieces from 26 piece models, and every piece converts

#### Scenario: Unknown piece index
- **WHEN** a placement names an index past the end of `dungeon.chunk`
- **THEN** that placement is skipped and counted, and the rest convert

### Requirement: Dungeon props are placed in their frame
The converter SHALL place each `dungeon.prop` row's model (indexed into `dungeon.chunk`) with its position, rotation and scale, in the frame the layout data establishes, whether dungeon space or the piece the row names.

#### Scenario: Abandoned Mines
- **WHEN** the converter runs on zone 226
- **THEN** its 707 props are written, and each one lies within the bounds of the placed pieces

### Requirement: City blocks are drawn in place
For a city zone, the converter SHALL convert every block `city.csv` lists, keeping each block's own coordinates, since the blocks are authored in a shared city space.

#### Scenario: Jordheim
- **WHEN** the converter runs on zone 120
- **THEN** all 31 blocks convert, none of them skipped for non-finite data

### Requirement: Interiors are in zone coordinates
The converter SHALL express an interior's geometry in the same zone coordinates its `ZONEJUMP.csv` entrances and `lights.csv` lights use, by a transform established from the data and recorded in the zone's manifest.

#### Scenario: Exits lie in the geometry
- **WHEN** any converted Midgard interior is checked
- **THEN** the centre of every `ZONEJUMP.csv` trigger box lies within the converted geometry's bounds, and so does every light from `lights.csv`

### Requirement: Entrances and lights are recorded
The converter SHALL record each interior's entrances (name and trigger box from `ZONEJUMP.csv`) and its point lights (position and the type column from `lights.csv`) in the zone's manifest.

#### Scenario: Spindelhalla's exit
- **WHEN** zone 125 is converted
- **THEN** its manifest lists the `ExittoMyrk` entrance and 82 lights

### Requirement: Interior conversion is checked like outdoor conversion
`worldconv` SHALL convert the Midgard interiors along with the outdoor zones, and SHALL fail an interior whose written placements differ from the count the census reports converting. `zones.json` SHALL give each zone's kind.

#### Scenario: worldconv run
- **WHEN** `go run ./cmd/worldconv` runs
- **THEN** Jordheim and the twelve Midgard dungeons are written, each with as many placements as the census counts, and `zones.json` marks them city and dungeon

### Requirement: Interiors are aligned to the world store
After the install fit, the converter SHALL move an interior's geometry by the shift that stands the most of the world store's points on a floor. The points are spawns, plus arrivals into the zone, each arrival counting as ten spawns. The shift is searched within 800 units on the ground and 400 in height, and a point stands on a floor when its feet are within 25 units of one. The shift SHALL be applied only when it adds at least five points, and at least a tenth of all the points.

#### Scenario: Jordheim
- **WHEN** Jordheim is converted with a world store present
- **THEN** its geometry is moved by about (365, -190, -115), and at least 220 of its 240 points (200 spawns, four arrivals at ten each) stand on a floor, up from 8

#### Scenario: Already aligned
- **WHEN** an interior that is already aligned is aligned again
- **THEN** nothing changes and the converter says the shift was not worth taking

#### Scenario: No world store
- **WHEN** the converter runs and the world store is absent
- **THEN** the interior keeps the install fit, and the converter says it was not aligned

### Requirement: The alignment is recorded and applied everywhere the geometry is used
The alignment SHALL move every instance, the transform's origin, the bounds, the entrances and the lights together. The manifest SHALL record the alignment: its source, the total shift, how many points stood on a floor before and after, and how many points there were.

#### Scenario: The server and the viewer agree
- **WHEN** an aligned interior is loaded by the server and opened in the viewer
- **THEN** both stand a walker on the same floor at the same place

### Requirement: Alignment can be run alone
The converter SHALL align a zone's existing output without converting it again when asked. `worldconv` SHALL align every interior it converts, and SHALL report each interior's points on a floor.

#### Scenario: Aligning after an import
- **WHEN** the world store is re-imported and `interiorconv -align -zone 125` runs
- **THEN** Spindelhalla's existing output is aligned in place, without reading the install's models again

#### Scenario: Every Midgard interior aligned
- **WHEN** `worldconv -only interiors` runs with a world store present
- **THEN** every Midgard interior stands at least half of its world points on a floor, or is reported with its count
