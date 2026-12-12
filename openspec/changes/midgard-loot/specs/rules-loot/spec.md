## Purpose

The rule book's entry for loot: what a dead creature drops from its named tables, its one-time drops, the fallback roll when it has none, and the coin it carries.

## ADDED Requirements

### Requirement: Named drops follow their link
A creature's linked loot tables SHALL be rolled once per kill. A row at a chance of 100 SHALL always drop, its count of the item. Every other row with a positive chance SHALL drop when a roll from 1 to 100 is at or under its chance, and of the rows that pass, at most the link's drop count SHALL be kept, chosen at random. With more than one link, the highest drop count SHALL apply. A row whose item does not exist SHALL be skipped. Status: reference.

#### Scenario: A drop count of one
- **WHEN** a creature's link allows 1 item and two rows at 50% both pass their rolls
- **THEN** exactly one of the two items drops

#### Scenario: A fixed row
- **WHEN** a link allows 1 item, one row is at 100% and another at 50% passes its roll
- **THEN** both items drop, because the fixed row does not count toward the drop count

#### Scenario: A 99% row
- **WHEN** a row is at 99% and the roll is 100
- **THEN** it does not drop

### Requirement: Named drops are of the killer's realm or none
A named drop SHALL be an item of the killer's realm or of no realm. Rows for items of another realm SHALL be skipped. Status: reference.

#### Scenario: An Albion item on a Midgard creature
- **WHEN** a Midgard player kills a creature whose table lists an Albion sword at 100%
- **THEN** the sword does not drop

### Requirement: XP-item rows are not rolled
A loot row with a negative chance marks a timed drop for the XP Item turn-in quests, which are not part of the 1.65 world. Such rows SHALL never drop, and a creature whose rows are all of this kind SHALL be treated as having no named drop. Status: reference.

#### Scenario: Only XP items
- **WHEN** a creature's only loot row has a chance of −3
- **THEN** nothing drops from it, and the fallback roll applies

### Requirement: A table named for a creature applies without a link
A creature with no link rows SHALL draw on a loot table whose name is its own, case aside, every positive-chance row rolled on its own with no drop count. Status: reference.

#### Scenario: A name-only table
- **WHEN** a creature has no link and a table of its name holds one row at 5%
- **THEN** a roll of 5 or under drops the item, and a roll of 6 or more does not

### Requirement: One-time drops
A creature with one-time drops SHALL, when it dies, give each player who shares in the kill (a pet's share counting for its owner), is at least the drop's minimum level and has never had that drop, the item straight into their pack, recorded with the character in the same save. A player whose pack is full SHALL be told and SHALL NOT be recorded, so a later kill gives it. A one-time drop SHALL NOT appear on the corpse. Status: documented (1.63 and 1.65 patch notes show one-time drops), reference (how they are given).

#### Scenario: First kill
- **WHEN** a level 25 player kills a creature whose one-time drop has a minimum level of 24
- **THEN** the item is in their pack, they are told whom it came from, and the drop is recorded

#### Scenario: Second kill
- **WHEN** the same character kills it again
- **THEN** they get no second copy

#### Scenario: Too low
- **WHEN** a level 20 groupmate shares in that kill
- **THEN** they get nothing and nothing is recorded

#### Scenario: Full pack
- **WHEN** a player who qualifies has no free pack slot
- **THEN** they are told their pack is full, nothing is recorded, and a later kill gives the item

### Requirement: The fallback roll
A kill with no named drop SHALL pay one item, with a chance of 22% at creature level 1, one point more per two levels, at most 40%. The item SHALL be chosen at random from items that may drop as loot, have a price and a level of 1 or more, are of Midgard or no realm, and whose level lies from the creature's level − 2 to its level. The kinds SHALL be one-handed swords, hammers and axes, shields, worn armour, and jewellery and cloaks. Status: provisional for the chance and the window (searched 2026-12-12, no source); documented for the kinds (1.65 patch notes name armour, weapons and jewellery).

#### Scenario: Ordinary kills
- **WHEN** a character kills twenty level 5 creatures with no named drop
- **THEN** about a quarter of the kills (24%) leave an item, each from level 3 to 5

#### Scenario: Jewellery can drop
- **WHEN** a level 10 creature with no named drop leaves an item
- **THEN** the item may be a ring, necklace, bracer, belt, cloak or jewel of level 8 to 10, as well as a weapon, shield or armour piece

### Requirement: Animals carry no coin
A creature whose body type is animal SHALL drop no coin. Every other creature SHALL carry coin by `rules.KillMoney`. Status: documented (a 1.63 patch note on a creature "itemized as an animal"), reference (reading the data's body type as that mark). This requirement applies only if the user adopts it (design D6).

#### Scenario: A wolf
- **WHEN** a player kills a level 5 creature of the animal body type
- **THEN** its corpse holds no coin

#### Scenario: A bandit
- **WHEN** a player kills a level 5 humanoid
- **THEN** its corpse holds coin as `KillMoney` gives
