# zone-travel Specification

## Purpose
TBD - created by archiving change multiplayer-server. Update Purpose after archive.

## Requirements

### Requirement: Scenery blocks movement
Characters and NPCs SHALL not walk through trees, buildings, fences, or the walls and floors of cities and dungeons, using the collision hulls in the models.

#### Scenario: Walking into a building
- **WHEN** a player walks into the wall of a building in Mularn
- **THEN** the character slides along it or stops, and the server and client agree on where it is

#### Scenario: Wall in a dungeon
- **WHEN** a player in a dungeon walks at a wall
- **THEN** they do not pass through it or drop to a lower level

#### Scenario: Model with no hull
- **WHEN** a model has no collision hull
- **THEN** it does not block movement

### Requirement: Exits move a character between zones
Walking into a zone exit SHALL move the character to the exit's target zone and position, and SHALL be refused if the target zone is not available.

#### Scenario: Enter a dungeon
- **WHEN** a player walks into Spindelhalla's entrance exit
- **THEN** they appear at its entrance inside zone 125 and other players there see them

#### Scenario: Target not converted
- **WHEN** an exit leads to a zone with no converted data
- **THEN** the character stays where it is and is told why

### Requirement: Zones run independently
The server SHALL simulate only the zones that have players, and SHALL save and unload an empty zone's state.

#### Scenario: Last player leaves
- **WHEN** the last player leaves a zone
- **THEN** the zone stops ticking and its NPCs return to their initial state when next loaded

### Requirement: Edges of outdoor zones lead to their neighbours
Walking off the edge of an outdoor zone SHALL enter the adjoining zone of the same region, if it is converted, and set the character down just inside it.

#### Scenario: West from Myrkwood Forest
- **WHEN** a character walks off Myrkwood Forest's west edge where Skona Ravine adjoins it
- **THEN** they are saved in Skona Ravine near its east edge and their client loads it

#### Scenario: Nothing beyond the edge
- **WHEN** no converted zone adjoins that part of the edge
- **THEN** the character stays where it is

### Requirement: An exit is walked into
An exit SHALL take a character through only when they walk into it, and a character who arrives standing in one SHALL have to step out of it first.

#### Scenario: Arriving in a dungeon
- **WHEN** a character comes through an exit and arrives within the twin exit's trigger distance
- **THEN** they are not sent back until they have stepped out of it and in again

### Requirement: Indoors, ledges and voids are solid
Inside a city or dungeon a move into a void, where there is no floor below within 1,000 units, SHALL be refused or slid along, as a wall is. A player SHALL be able to step off a ledge onto a floor up to 1,000 units below and fall, taking falling damage by the falling rule. A creature SHALL keep to its own storey: for it, a drop of more than 110 units is solid. Status: the 1,000-unit depth is provisional.

#### Scenario: Running at a ledge
- **WHEN** a character runs off a ledge in Spindelhalla onto the floor 300 units below
- **THEN** they fall, land on that floor, and stay inside the dungeon

#### Scenario: Running at a void
- **WHEN** a character runs at an edge with no floor beneath it within 1,000 units
- **THEN** they stop or slide along the edge, as at a wall

#### Scenario: A creature at a ledge
- **WHEN** a creature chasing a player reaches a ledge more than 110 units high
- **THEN** it does not go over the ledge, and stays on its storey

### Requirement: Every way into a Midgard interior lands on its floor
Every exit whose target is a converted Midgard interior SHALL set the character on a floor. That floor is within 60 units of the target height, or, where the layout leaves the arrival's piece out, the nearest floor within 2,000 units. From there a walker SHALL get at least 600 units into the interior, walking and stepping off ledges as a player can.

#### Scenario: Into Jordheim from the Vale of Mularn
- **WHEN** a player walks into either Jordheim gate exit in the Vale of Mularn
- **THEN** they arrive on Jordheim's street, not over a hole or under the city, and can walk into the city

#### Scenario: Into Spindelhalla
- **WHEN** a player walks into Spindelhalla's entrance in its outdoor zone
- **THEN** they arrive on Spindelhalla's floor and can walk on into it

#### Scenario: An arrival over a missing piece
- **WHEN** a player enters Trollheim from the Gripklosa Mountains, whose arrival lies where the converted layout has no floor
- **THEN** they are set on the nearest floor instead of standing in a void, and the server log says so

### Requirement: Every way out of a Midgard interior can be walked into
Every exit that leaves a converted Midgard interior SHALL stand on or within reach of its floor, and SHALL lead to a converted zone. An exit whose trigger has no floor within reach SHALL be moved to the nearest floor, so that a character who came in can always leave. A character who walks into it SHALL arrive in the target zone on its ground or floor.

#### Scenario: Leaving Jordheim
- **WHEN** a player walks from Jordheim's street into its East Svealand gate
- **THEN** they arrive in East Svealand on the ground outside the gate

#### Scenario: Leaving Trollheim
- **WHEN** a player who entered Trollheim walks back to where they arrived and out again
- **THEN** they reach the exit to the Gripklosa Mountains and leave, though its trigger stood where the layout has no floor

#### Scenario: An exit to a zone that is not converted
- **WHEN** an exit out of a Midgard interior leads to a zone with no converted data
- **THEN** the check reports that exit by name and target

### Requirement: What blocks stands between a step and a head
Scenery SHALL block a walker only where it stands between a step (60 units) and a little over a character's head (90 units) above the feet. Anything lower is stepped over, and anything higher is walked under. A Norseman is drawn 78 units tall and a troll 95. Measured 2026-11-29: the old limit of 170 made Cursed Tomb's doorway lintels, 91 units up, into walls. Status: provisional.

#### Scenario: Under a lintel
- **WHEN** a player walks through a doorway whose lintel's lower edge is 91 units above the floor
- **THEN** they pass under it

#### Scenario: A wall
- **WHEN** a player walks into a wall that stands from the floor to above their head
- **THEN** they stop or slide along it, the server and client agreeing

### Requirement: A way in whose arrival would strand the player has a landing
When a way in's arrival leaves a walker unable to get 600 units into the interior, the converter SHALL record a landing for it. The landing is the nearest floor, within 2,500 units on the ground and 600 in height, from which a walker can. The server SHALL set a character arriving there at its landing. An exit out of the interior whose trigger has no floor near SHALL be moved to the landing of the way in from the same zone.

#### Scenario: Cursed Tomb
- **WHEN** a player enters Cursed Tomb, whose arrival lies in a pit 236 units below the floor around it
- **THEN** they stand on that floor, 50 units away, and can walk into the tomb

#### Scenario: Trollheim's way out
- **WHEN** a player who entered Trollheim from the Gripklosa Mountains walks back to their landing
- **THEN** the way out to the Gripklosa Mountains is there, and takes them out once they have stepped off it and on again
