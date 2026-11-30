# Spec Delta

## MODIFIED Requirements

### Requirement: A ready town can be bound at
Every listed Midgard town where the game places a bindstone SHALL have a bind point that a Midgard character can use with `/bind` while standing in the town. The game places one where the install's scenery has a Bindstone model within 2,000 units of the town, or, for a city, where the data stands a Bindstone Clerk. A town where the game places none needs none.

#### Scenario: Binding in Jordheim
- **WHEN** a Midgard character stands by Jordheim's Bindstone Clerk and types `/bind`
- **THEN** they are bound there, and their next release returns them to Jordheim

#### Scenario: A town without a bind point
- **WHEN** a listed town has a bindstone in the install's scenery and no usable bind point
- **THEN** the census reports it as not ready, with "no bind point" as the reason

#### Scenario: A village the game gives no bindstone
- **WHEN** the census checks Audliten, where the install places no bindstone
- **THEN** having no bind point does not keep it from being ready

### Requirement: A ready town's services stand where they can be reached
Every service NPC in a listed town SHALL stand where the server sets it: on a floor or the ground, within interact range of a place a player can walk to from the town's bind point or its first service. The census's walk SHALL not miss such a way for its own coarseness: it steps eight ways, keeps places for each storey, and goes on until every service is reached. Its interaction SHALL open its service or answer with the not-classic line.

#### Scenario: A trainer on a floor
- **WHEN** a player walks up to any trainer in Jordheim and right-clicks it
- **THEN** the trainer's window opens

#### Scenario: A merchant off the geometry
- **WHEN** a service NPC in a town, where the server sets it, is not within interact range of a place walkable from the town
- **THEN** the census reports the town as not ready and counts such NPCs, without naming them

#### Scenario: Aegirhamn's deck
- **WHEN** the census checks Aegirhamn after its zone is re-converted
- **THEN** its townspeople stand on the town's stone deck, at their imported height, and a walker from the bindstone reaches each of them
