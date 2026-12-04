## ADDED Requirements

### Requirement: NPC windows close with distance and by choice
A window opened by talking to an NPC (quest offer, merchant, trainer, healer, craft master, vault keeper, smith) SHALL close when the player leaves that NPC's reach, dies, or the NPC goes away. Each of these windows, the quest journal and the loot window SHALL have a close button.

#### Scenario: Walking away from an offer
- **WHEN** a player with a quest offer open walks out of the giver's reach
- **THEN** the server closes the offer, and accepting it is no longer possible

#### Scenario: The player's own craft window
- **WHEN** a player opens the craft window with its key, away from any master
- **THEN** walking does not close it

#### Scenario: Closing by hand
- **WHEN** a player presses a window's close button
- **THEN** the window closes and nothing is accepted, bought or trained
