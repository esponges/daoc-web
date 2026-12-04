## MODIFIED Requirements

### Requirement: Quest offer
An NPC that gives a quest SHALL offer it in its talk text to a player who meets its conditions and has not done it. A player who does not meet them SHALL see no offer. The offer text SHALL hold a highlighted phrase that accepts the quest when clicked.

#### Scenario: Offer
- **WHEN** a level 5 Warrior talks to the Warrior trainer and the epic's first step is open to them
- **THEN** the talk text offers the quest, and clicking the highlighted phrase adds it to the journal

#### Scenario: Wrong class
- **WHEN** a Healer talks to the same NPC
- **THEN** no offer appears

#### Scenario: Turned down
- **WHEN** a player closes the offer
- **THEN** the journal is unchanged and talking to the NPC again offers it again

#### Scenario: A giver with no service
- **WHEN** a player right-clicks a quest giver that is no trainer, merchant or other service NPC
- **THEN** the quest is offered, or its step there advances

## ADDED Requirements

### Requirement: A waiting reward choice can be reopened
A reward choice SHALL stay available until made. Opening the journal SHALL show it again.

#### Scenario: Closed by mistake
- **WHEN** a player closes the reward choice and later opens the journal
- **THEN** the same choice is shown
