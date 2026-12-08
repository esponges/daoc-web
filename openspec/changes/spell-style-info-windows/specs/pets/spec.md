# Spec Delta: pets

## ADDED Requirements

### Requirement: The pet's effects answer a right-click
Right-clicking an effect in the pet window SHALL show its details as the player's own effects row does. The server SHALL describe only the effects of the player's own pet.

#### Scenario: A haste buff on the pet
- **WHEN** the owner right-clicks the haste icon in the pet window
- **THEN** the summary shows the buff's name, what it does and how long it lasts

#### Scenario: Someone else's pet
- **WHEN** a client asks about an effect on another player's pet
- **THEN** the server refuses and describes nothing
