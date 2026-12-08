# Spec Delta: stock-ui-windows

## MODIFIED Requirements

### Requirement: Game windows are built from their own templates
Each game window SHALL be built from its own stock template and filled through that template's controls, with no plain HTML panel drawn over a borrowed frame. The windows and templates SHALL be: Attributes `StatsAttributes`, Spells `stats_spells`, Skills `stats_spec_abil`, Styles `stats_combat`, Merchant `Merchant`, Pet `MiniPet`, Vault `Vault`, Task `Quest`, Trainer `Train`, Healer and NPC talk `Interact`, Concentration `Concentration`, Cast bar `Timer`, Quiver `WindowQuiver`, item summary `MiniInfo` and item details `Info`.

#### Scenario: Opening the trainer
- **WHEN** the player right-clicks their trainer with the converted interface present
- **THEN** the stock Train window opens with the character's specs in its list, the points to spend in its label, and its train button working

#### Scenario: Talking to a healer
- **WHEN** the player right-clicks a healer
- **THEN** the stock Interact window shows the healer's text

### Requirement: Right-click delves
Right-clicking an item, spell or style wherever it is shown SHALL ask the server for its details. With the converted interface, the details of an item in the pack or on the paper doll SHALL open in the item summary window. Everything else, and every item when the converted interface is absent, SHALL be written to the chat log. A piece of gear's name SHALL be drawn in its con colour to the player. Shift+Right-click on a quickbar or spell bar slot SHALL clear it; a plain right-click SHALL NOT.

#### Scenario: Delving a sword in the pack
- **WHEN** a level 10 player right-clicks a level 12 sword in the pack with the converted interface present
- **THEN** the item summary window opens with the sword's name in its con colour, its level, DPS and speed, and nothing is written to the log

#### Scenario: Delving without the converted interface
- **WHEN** the converted interface is absent and the player right-clicks a sword in the plain pack
- **THEN** the log shows the sword's name in its con colour, its level, DPS, speed and damage type

#### Scenario: Delving a spell
- **WHEN** the player right-clicks a spell in the Spells window
- **THEN** its details are written to the log as before

#### Scenario: Clearing a quickbar slot
- **WHEN** the player Shift+Right-clicks a filled quickbar slot
- **THEN** the slot is cleared, and a plain right-click on it delves instead

## ADDED Requirements

### Requirement: The item summary window
The item summary window SHALL show the item's name in its con colour, its large icon, and up to seven short lines the server gives, the first being its level when it has one. It SHALL open near the item that was right-clicked, kept inside the screen. It SHALL close with its close button. Only one SHALL be open at a time: right-clicking another item SHALL show that item in the same window. Its REPAIR, CRAFT and SALVAGE buttons and its use list SHALL NOT be shown.

#### Scenario: A summary of a worn helm
- **WHEN** the player right-clicks the helm on the paper doll
- **THEN** the summary shows the helm's icon, its name, its level, its armour factor and absorption, its quality and its condition

#### Scenario: Another item replaces it
- **WHEN** the summary shows a sword and the player right-clicks a shield
- **THEN** the same window now shows the shield, and no second summary window opens

#### Scenario: Closing it
- **WHEN** the player presses the summary window's close button
- **THEN** it closes, and the next right-click on an item opens it again

### Requirement: The item details window
The item summary window's INFO button SHALL open the stock Info window, titled with the item's name and holding every line of the item's delve. The window SHALL scroll when the lines don't fit, and close with its close button. While it is open, right-clicking another item SHALL show that item's lines in it.

#### Scenario: Opening the details
- **WHEN** the summary shows a sword and the player presses INFO
- **THEN** the Info window opens titled with the sword's name, with its weapon line, damage, damage type, quality, condition, bonuses and worth

#### Scenario: Closing the details
- **WHEN** the player presses the Info window's close button
- **THEN** it closes and the summary window stays open
