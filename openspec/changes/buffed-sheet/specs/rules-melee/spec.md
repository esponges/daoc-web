## ADDED Requirements

### Requirement: A player's melee resist
When a player is hit in melee, the resist in "Weapon skill against armour" SHALL be their resist to the blow's damage type (crush, slash or thrust) under "A player's resist to a damage type" in `rules-spell-effects`. That resist is race + worn items + Savage resistance buffs − resist debuffs, as a fraction. A creature's resist SHALL be unchanged. Status: reference.

#### Scenario: Race and item resist
- **WHEN** a player with 3% slash resist from their race and +5% slash from an item is hit by a slashing blow that would do 100 before resists
- **THEN** the blow does 92

#### Scenario: No resist to that type
- **WHEN** the same player is hit by a crushing blow that would do 100, with no crush resist
- **THEN** the blow does 100
