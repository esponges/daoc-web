# Spec Delta: game-hud

## ADDED Requirements

### Requirement: The effects row answers a right-click
Right-clicking an icon in the player's effects row SHALL show that effect's details: in the summary window with the converted interface, in the chat log without it. It SHALL work for effects that no spell in the player's book left, such as another player's buff, a creature's debuff, stealth or resurrection sickness. It SHALL NOT end the effect. The summary window SHALL open beside the icon even when the row is redrawn before the answer arrives.

#### Scenario: Another player's buff
- **WHEN** a Warrior holding a strength buff of 44 cast by the Shaman Eira right-clicks its icon
- **THEN** the summary shows the buff's name and picture, "Strength +44", how long it lasts and that Eira cast it, and the buff stays on

#### Scenario: A state with no spell behind it
- **WHEN** a player with resurrection sickness right-clicks its icon
- **THEN** the summary names it and says what it weakens

#### Scenario: An effect that has just ended
- **WHEN** the effect ends before the server reads the request
- **THEN** the refusal is shown, and the summary window keeps what it had

#### Scenario: Without the converted interface
- **WHEN** the converted interface is absent and the player right-clicks an effect's badge
- **THEN** its details are written to the chat log
