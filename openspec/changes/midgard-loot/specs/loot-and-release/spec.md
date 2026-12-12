# Spec Delta: loot-and-release

## MODIFIED Requirements

### Requirement: Loot by creature level
A kill SHALL pay what `rules-loot` gives: coin (none from animals, if that rule is adopted), the creature's named drops by its links and their drop counts, and, when it has no named drop, the fallback roll of one item near its level, which may be a weapon, shield, armour piece or piece of jewellery. One-time drops SHALL go to each qualifying player's pack, not to the corpse. The fallback roll's chance and level window SHALL stay marked provisional in the rule book until a source for 1.65's generators is adopted. Fitting the item to the creature's kind (hides and parts for animals) waits for a source that lists them.

#### Scenario: Ordinary kills
- **WHEN** a character kills twenty level 5 creatures with no named drop
- **THEN** about a quarter of the kills (24%) leave an item, each within two levels of the creature

#### Scenario: A named creature
- **WHEN** a named creature with drops in the data is killed
- **THEN** its drops are rolled by `rules-loot`, at most its link's drop count beside the fixed rows

#### Scenario: A one-time drop
- **WHEN** a player who qualifies kills a creature with a one-time drop
- **THEN** the item goes to their pack with a message, and the loot window does not list it
