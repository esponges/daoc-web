## Purpose
Gives every character a map of the zone they stand in, drawn from our own converted zone data, so a player can see where they are and where their group is.

## ADDED Requirements

### Requirement: Every character can open the map
The MAP button on the menu bar and the `M` key SHALL toggle the map window for any character, admin or not. The button SHALL no longer be greyed.

#### Scenario: Opening and closing
- **WHEN** a player presses `M` in play
- **THEN** the map window opens, and pressing `M` again or its close button closes it

### Requirement: The picture is drawn from the zone's own data
For an outdoor zone the map SHALL be drawn in the browser from the zone's converted ground picture shaded by its heightmap, north up, the same north as the compass. No map picture SHALL be committed or converted ahead of time.

#### Scenario: Known landmark
- **WHEN** the map of an outdoor zone is open and the character stands at a known point
- **THEN** the character mark is at that point's place on the picture, and a heading of north points up

### Requirement: Marks for you and your group
The map SHALL mark the character's position with an arrow showing their facing, and each group member who is in the same zone at their reported position, labelled with their name. A member in another zone or not in the game SHALL NOT be drawn.

#### Scenario: A group member in the zone
- **WHEN** a group member is in the same zone
- **THEN** a mark with their name is drawn at their position

#### Scenario: A group member elsewhere
- **WHEN** a member is in another zone
- **THEN** no mark is drawn for them

### Requirement: Zoom
The map SHALL zoom in and out with the mouse wheel and with buttons, between the whole zone and an eighth of it. At any zoom above the whole zone it SHALL stay centred on the character.

#### Scenario: Zoomed in
- **WHEN** the player zooms in and walks
- **THEN** the map scrolls so the character mark stays in the middle

### Requirement: Places without a map
An interior, or a zone with no heightmap, SHALL show the stock "no map" picture when the converted interface is present, and the zone's name in every case.

#### Scenario: Inside a building
- **WHEN** the map is opened in an interior
- **THEN** it shows "no map" and the interior's zone name, and no marks

### Requirement: Fallback without converted data
When `web/data/ui/` is absent the map SHALL be drawn in the built-in panel style with the same picture, marks and zoom.

#### Scenario: No converted interface
- **WHEN** `web/data/ui/` is missing and the player presses `M`
- **THEN** a plain map panel opens
