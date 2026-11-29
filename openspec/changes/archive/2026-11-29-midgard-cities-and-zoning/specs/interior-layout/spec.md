# Spec Delta

## ADDED Requirements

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
