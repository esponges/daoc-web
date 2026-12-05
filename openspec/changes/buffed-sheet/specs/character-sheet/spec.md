## MODIFIED Requirements

### Requirement: Character windows open from the menu bar
The ATTRIB., SKILLS and STYLES buttons of the stock menu bar SHALL open stock windows built from their layouts (`StatsAttributes` and `Stats_Spec_Abil`), and a second press SHALL close them. The `C` key SHALL open the attributes window when the stock UI is present.

#### Scenario: Open the attributes window
- **WHEN** the player presses ATTRIB. on the menu bar
- **THEN** the stock attributes window opens with the character's name, level, race, class, eight stats, nine resists, hit points, endurance, armour factor and weapon skill

#### Scenario: Close it again
- **WHEN** the player presses ATTRIB. again
- **THEN** the window closes

### Requirement: Fallback to the plain sheet
Without converted UI data, the `C` key SHALL open the plain character sheet with the same values, as it does now, including the nine resists and the same green and red marking of values that spells change.

#### Scenario: No converted UI
- **WHEN** `web/data/ui/` is absent and the player presses `C`
- **THEN** the plain character sheet opens and nothing errors

#### Scenario: Plain sheet while buffed
- **WHEN** `web/data/ui/` is absent and a buffed player opens the plain sheet
- **THEN** it lists their resists, and their buffed stats show in green

## ADDED Requirements

### Requirement: The sheet shows resists
The character sheet the server sends SHALL carry the player's resist to each of the nine damage types, as whole percents, under the rule "A player's resist to a damage type". The stock attributes window SHALL show each one in its resist field, including 0. The sheet SHALL be sent again whenever a resist changes: a worn item, a resist buff or a resist debuff landing or ending.

#### Scenario: Resists at rest
- **WHEN** a player with no resist items or buffs opens ATTRIB.
- **THEN** each resist field shows their race's resist, and a damage type their race does not resist shows 0

#### Scenario: A resist buff lands
- **WHEN** a player with the attributes window open receives a 24-point matter resist buff
- **THEN** the Matter field rises by 24 without the window being reopened

### Requirement: Spell changes show in green and red
The sheet SHALL carry, for each stat and each resist, the net amount spells add to it or take from it, after caps. A value that spells raise SHALL be drawn in green, and one they lower in red. Any other value SHALL keep the layout's own colour, and items alone never colour a value. The colour SHALL change back when the effect ends.

#### Scenario: Buffed strength
- **WHEN** a player holds a strength buff
- **THEN** the Strength value is green

#### Scenario: Debuffed dexterity
- **WHEN** a player holds a dexterity debuff and no dexterity buff
- **THEN** the Dexterity value is red

#### Scenario: Buff and debuff of the same size
- **WHEN** a 20-point strength buff and a 20-point strength debuff both hold
- **THEN** the Strength value keeps the layout's colour

#### Scenario: The buff ends
- **WHEN** the strength buff expires
- **THEN** Strength returns to the layout's colour

#### Scenario: Items only
- **WHEN** a player's strength is raised only by an item
- **THEN** the Strength value keeps the layout's colour
