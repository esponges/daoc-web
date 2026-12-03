## ADDED Requirements

### Requirement: The icon tables are converted
The converter SHALL write the install's icon lookups to the layout: item model (`objects.csv`), style number (`styles.csv`) and spell icon (`spells.csv`), each to a row of `icons.csv`, and each row reached as its picture, border and badges; and SHALL convert the border (`brdr_0`) and badge (`wgsm_0`) sheets. When the tables cannot be read the layout SHALL still be written, without them.

#### Scenario: A style's row
- **WHEN** a style's `styles.csv` row names row 649 of `icons.csv`, whose picture is 550 with badge 1 in its first place
- **THEN** the layout maps the style to 649 and row 649 to picture 550, no border and badge 1

#### Scenario: An install without the tables
- **WHEN** `gamedata.mpk` cannot be read
- **THEN** the layout is written without the icon map and icons are drawn by kind
