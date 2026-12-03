## ADDED Requirements

### Requirement: Abilities are drawn by their numbers
An ability on the character sheet or a quickbar SHALL be drawn with the picture its icon number names in the install's `icons.csv`, and with a picture chosen by hand only when the tables are absent or do not know the number.

#### Scenario: Sprint on a quickbar
- **WHEN** a quickbar holds Sprint and the converted layout maps its icon number to a row whose picture is on the skill sheet
- **THEN** the slot shows that picture, not the generic item picture
