# Spec Delta: game-hud

## ADDED Requirements

### Requirement: Dropping an item on the paper doll wears it
A pack item dropped anywhere on the paper doll SHALL be worn in the slot it belongs in. Anywhere means the doll's background or a worn slot it doesn't fit. When that slot holds an item, the two SHALL swap: the worn item goes to the pack slot the new one left. A drop on a worn slot the item does fit SHALL still move it to that slot. The server SHALL decide, and a refusal SHALL leave both items where they were and show its reason.

#### Scenario: Swapping a sword
- **WHEN** the player wears a short sword and drops a broadsword from pack slot 5 onto the doll's background
- **THEN** the broadsword is worn in the weapon slot and the short sword is in pack slot 5

#### Scenario: Dropping on the wrong slot
- **WHEN** the player drops a helm on the boots slot
- **THEN** the helm is worn in the head slot, and the boots stay where they are

#### Scenario: A slot of its own choosing
- **WHEN** a player who may use a left-hand weapon drops a one-handed axe on the left hand slot
- **THEN** it goes in the left hand, not the right

#### Scenario: An item that cannot be worn
- **WHEN** the player drops a stack of bread on the doll
- **THEN** nothing moves and the reason is shown

#### Scenario: A class that may not wear it
- **WHEN** a mystic drops plate armour on the doll
- **THEN** nothing moves, and the server's reason is shown
