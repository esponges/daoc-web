# rules-quitting Specification

## Purpose
The rule book entry for quitting: how /quit takes a character out of the world to the character selection.

## Requirements

### Requirement: Quitting to the character selection
A player who types `/quit` or `/q` out of combat and alive SHALL sit down and, after 20 seconds seated, leave the world: the server saves the character and the client returns to the character selection. The time left SHALL be told at 15, 10 and 5 seconds. Standing up for any reason, or a fight starting, SHALL call the quit off. A player in combat or dead SHALL be refused. Status: provisional. Allakhazam's command list gives `/quit` or `/q` and no timer; the 20 seconds and the sitting are this project's, from a player's description of the stock client.

#### Scenario: A quiet quit
- **WHEN** a level 20 Warrior out of combat types `/q`
- **THEN** they sit, and 20 seconds later they are at the character selection

#### Scenario: Quitting in a fight
- **WHEN** a Warrior in combat, or a dead one, types `/quit`
- **THEN** they are refused and stay in the world

#### Scenario: The countdown
- **WHEN** a quit runs its 20 seconds
- **THEN** the player is told 15, 10 and 5 seconds left, in that order

### Requirement: Registered and tested
Each rule in this spec SHALL have a table test in `internal/server/rules` for each numbered scenario and a registry entry so that `cmd/parity` counts it, with its sources and status.

#### Scenario: Parity census
- **WHEN** `cmd/parity` runs
- **THEN** the quitting rule is listed with its status
