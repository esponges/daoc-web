# Spec Delta: world-data-import

## ADDED Requirements

### Requirement: Loot tables are imported whole
The importer SHALL keep each link's drop count (it already did), each loot row's chance and count as the data gives them (negative chances included, for the rules to read), and the data's one-time drops (creature name, item and minimum level). It SHALL print, beside the table counts:
- loot rows naming an item that does not exist;
- link rows pointing at a table with no rows;
- loot rows with a negative chance (XP items);
- link names that match no kept spawn.

A world store imported before this change SHALL load with no one-time drops. A one-time drop file missing from the dump SHALL import as none, with a line saying so.

#### Scenario: Re-imported store
- **WHEN** the store is re-imported
- **THEN** the one-time drops load, each link has its drop count, and the four counts are printed

#### Scenario: Old store
- **WHEN** the server loads a store imported before this change
- **THEN** it starts and gives no one-time drops
