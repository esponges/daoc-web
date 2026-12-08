# Spec Delta: stock-ui-windows

## MODIFIED Requirements

### Requirement: Right-click delves
Right-clicking an item, spell, style, ability or lasting effect wherever it is shown SHALL ask the server for its details. With the converted interface, the details SHALL open in the summary window and SHALL NOT be written to the chat log. When the converted interface is absent they SHALL be written to the chat log. A piece of gear's name SHALL be drawn in its con colour to the player. Shift+Right-click on a quickbar or spell bar slot SHALL clear it; a plain right-click SHALL NOT.

#### Scenario: Delving a sword in the pack
- **WHEN** a level 10 player right-clicks a level 12 sword in the pack with the converted interface present
- **THEN** the summary window opens with the sword's name in its con colour, its level, DPS and speed, and nothing is written to the log

#### Scenario: Delving without the converted interface
- **WHEN** the converted interface is absent and the player right-clicks a sword in the plain pack
- **THEN** the log shows the sword's name in its con colour, its level, DPS, speed and damage type

#### Scenario: Delving a spell
- **WHEN** the player right-clicks a spell in the Spells window with the converted interface present
- **THEN** the summary window opens with the spell's name and picture, and nothing is written to the log

#### Scenario: Delving an item for sale
- **WHEN** the player right-clicks a shield in the open shop with the converted interface present
- **THEN** the summary window opens with the shield's name in its con colour, its picture and its level

#### Scenario: Clearing a quickbar slot
- **WHEN** the player Shift+Right-clicks a filled quickbar slot
- **THEN** the slot is cleared, and a plain right-click on it delves instead

## ADDED Requirements

### Requirement: The summary window describes spells, styles, abilities and effects
The summary window SHALL show a spell, style, ability or lasting effect as it does an item: its name, the same picture it is drawn with where it was right-clicked, and up to seven short lines the server gives. Its INFO button SHALL open the details window with every line. One summary window SHALL serve every kind, the newest right-click replacing what it shows.

#### Scenario: From a sword to a spell
- **WHEN** the summary and details windows show a sword and the player right-clicks a spell
- **THEN** both windows now show the spell, and no other window opens

#### Scenario: A buff held by concentration
- **WHEN** the player right-clicks a buff in the Concentration window
- **THEN** the summary shows that spell, and the buff is not cancelled

### Requirement: What a spell or style summary holds
A spell's summary SHALL give its level, what it does, its cast time and its cost, and its range, duration and recast when it has them. A style's summary SHALL give its level, its opening, its endurance cost and the weapon it needs, and its bonuses to hit and defence when it has them.

#### Scenario: A style with an opening
- **WHEN** the player right-clicks a style on a quickbar that can only follow a parry
- **THEN** the summary shows its name and picture, its level, "After a parry", its endurance cost and the weapon it needs

### Requirement: What an ability summary holds
An ability's summary SHALL give how it is used and its reuse time when it has one, and SHALL say so when the server does not act on it yet. Its details SHALL say in words what it does. The server SHALL describe only abilities the character has.

#### Scenario: Guard
- **WHEN** a Warrior with Guard II right-clicks Guard on the third quickbar and presses INFO
- **THEN** the summary says it is used on a group member, and the details say it blocks blows for them and that Guard II adds 10% to the block chance

#### Scenario: An ability the character does not have
- **WHEN** a client asks about an ability the character does not have
- **THEN** the server refuses and describes nothing

### Requirement: Effects are described in words
An effect's summary SHALL give what it does, how long it lasts or that it is held by concentration, and who cast it when they are known. What a spell or effect does SHALL be given in words with its amount, not as the data's type name alone, for every type the server acts on.

#### Scenario: A buff spell
- **WHEN** a Shaman right-clicks a strength buff worth 44 in the Spells window
- **THEN** the summary shows "Strength +44" with its level, cast time and power cost
