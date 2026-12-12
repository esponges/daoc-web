# Spec Delta: rule-book

## ADDED Requirements

### Requirement: The census reports loot coverage
The parity census SHALL report, for Midgard, counting creatures by name:
- creatures with a named drop of positive chance that can fall for Midgard, and their placements;
- creatures whose only rows are XP items, marked not classic;
- creatures linked only to empty tables;
- creatures drawing on a table of their own name with no link;
- creatures with one-time drops;
- the placements left to the fallback roll.

It SHALL write counts only. Its test SHALL fail when the number of creatures with named drops falls below the committed baseline.

#### Scenario: Census line
- **WHEN** `cmd/parity` runs against the dump
- **THEN** `docs/parity/README.md` has a loot line giving those counts, and `parity.json` holds them with no creature or item names

#### Scenario: Coverage going backwards
- **WHEN** a change to how the dump's loot rows are read leaves fewer creatures with named drops than the baseline
- **THEN** the census test fails and names the count that fell
