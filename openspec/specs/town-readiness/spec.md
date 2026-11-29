# town-readiness Specification

## Purpose
Says when a Midgard town or city counts as ready to play: its ways in and out work, it has a bindstone, its services answer, and no later server's shop trades there. A census checks every town against this and reports the result.

## Requirements

### Requirement: Midgard's towns are listed from the data
The census SHALL list Midgard's towns from the world store. A town is the capital Jordheim, plus each outdoor place where a Midgard bind point or a cluster of at least five Midgard service NPCs (merchants, trainers, healers, smiths, vault keepers, craft masters) stands within 2,000 units of one another. Each town SHALL be named by its zone and by the most common guild or place word of its NPCs, or by its coordinates when it has none.

#### Scenario: The list covers the known towns
- **WHEN** the census runs on a full Midgard world store
- **THEN** the list includes Jordheim, every Midgard bind point belongs to a listed town (on 2026-11-29 there are bind points in the Vale of Mularn, East and West Svealand, Skona Ravine, Gotar, Myrkwood Forest, Uppland, Malmohus and the Shrouded Isles zones), and any other cluster it finds is named too

#### Scenario: A lone merchant is not a town
- **WHEN** a single merchant stands by a road with no bind point and no other service NPC near it
- **THEN** it is not listed as a town

### Requirement: A ready town can be bound at
Every listed Midgard town SHALL have a bind point that a Midgard character can use with `/bind` while standing in the town.

#### Scenario: Binding in Jordheim
- **WHEN** a Midgard character stands by Jordheim's Bindstone Clerk and types `/bind`
- **THEN** they are bound there, and their next release returns them to Jordheim

#### Scenario: A town without a bind point
- **WHEN** a listed town has no usable bind point
- **THEN** the census reports it as not ready, with "no bind point" as the reason

### Requirement: A ready town's services stand where they can be reached
Every service NPC in a listed town SHALL stand on a floor or the ground, within interact range of a place a player can walk to. Its interaction SHALL open its service or answer with the not-classic line.

#### Scenario: A trainer on a floor
- **WHEN** a player walks up to any trainer in Jordheim and right-clicks it
- **THEN** the trainer's window opens

#### Scenario: A merchant off the geometry
- **WHEN** a service NPC in a town has no floor or ground within interact range of where it stands
- **THEN** the census reports the town as not ready and names the NPC

### Requirement: No later server's shop trades in a town
No merchant in a Midgard town SHALL sell from a stock list that is marked not classic.

#### Scenario: An Atlas orb shop in Jordheim
- **WHEN** a player right-clicks the "Midgard Weapons" merchant in Jordheim
- **THEN** no shop opens, and the merchant says its service is not part of this world

### Requirement: A ready town is reachable
Each way into a listed town SHALL work. A capital reached by zoning SHALL be entered through its exits. An outdoor town SHALL be entered on foot from its zone, or across a zone edge.

#### Scenario: Walking into Jordheim from East Svealand
- **WHEN** a player walks into the Jordheim gate exit in East Svealand
- **THEN** they arrive in Jordheim standing on its street, and a run from there takes them more than 600 units into the city

### Requirement: Town readiness is reported
The parity report SHALL list each Midgard town with ready or not ready. A town that is not ready SHALL be listed with its reasons. The README SHALL state how many of Midgard's towns are ready.

#### Scenario: The report after alignment
- **WHEN** `cmd/parity` runs on a world store and converted data with every interior aligned
- **THEN** it lists every Midgard town, and Jordheim is ready
