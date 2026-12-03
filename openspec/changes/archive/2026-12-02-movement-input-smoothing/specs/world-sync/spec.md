## MODIFIED Requirements

### Requirement: Movement is spent against the clock
The server SHALL move a character only by running its movement steps, at a rate of one fixed step per sixtieth of a second of real time measured on the wall clock (so a tick that runs late allows the steps the time since the last tick paid for, up to a quarter second's), with at most twenty steps banked, and SHALL NOT take a position from the client.

#### Scenario: Ten seconds sent at once
- **WHEN** a client sends ten seconds of running steps in one message and one second passes
- **THEN** the character has moved about one second's distance, not ten, and a position the client claims to have reached is not believed

#### Scenario: Prediction and server agree
- **WHEN** a client predicts a path with the same steps
- **THEN** its position after the server's acknowledgement differs from the server's by under a unit

#### Scenario: A late tick
- **WHEN** a tick comes 100 ms after the last instead of 50 ms
- **THEN** it allows six steps, and a tick a whole second late allows fifteen

## ADDED Requirements

### Requirement: Every step sent is acknowledged
The snapshot's `ack` SHALL count every movement step the client sent once it is taken or thrown away, whether it was dropped from a backlog over a second and a half, cleared by death, a hold, a horse route or a follow, or sent while dead.

#### Scenario: A trimmed backlog
- **WHEN** a client sends three seconds of steps numbered to 180 at once and the server keeps only a second and a half
- **THEN** once the queue is spent the snapshot's `ack` is 180

#### Scenario: A cleared queue
- **WHEN** a held player's waiting steps are cleared
- **THEN** the next snapshot's `ack` counts them

### Requirement: Late input is spread over the next ticks
The server SHALL take about one tick's worth of a player's waiting steps each tick, and only a backlog of more than nine steps half again as fast and out of the banked budget, so that input arriving a tick late moves the character steadily. The movement others see SHALL be held through a single tick in which no steps were taken.

#### Scenario: Jittered arrivals
- **WHEN** a running player's steps arrive three, three, none, then six per tick
- **THEN** after the first few ticks the character moves three steps every tick, and others never see it standing while it runs

#### Scenario: Stopping
- **WHEN** the player's input stops
- **THEN** the waiting steps are taken and others see the character stand within a few ticks
