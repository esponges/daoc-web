# world-sync Specification

## Purpose
TBD - created by archiving change multiplayer-server. Update Purpose after archive.

## Requirements

### Requirement: Server owns world state
The server SHALL hold the authoritative position, health and state of every character and NPC in a zone and SHALL send clients snapshots of the part of the world near them.

#### Scenario: Two players in one zone
- **WHEN** two players are in zone 100 within sight of each other
- **THEN** each client receives the other's position, heading, current animation role and equipment, and draws it

#### Scenario: Out of range
- **WHEN** another player is beyond the interest distance
- **THEN** the client is not sent that player until they come into range

### Requirement: Movement is validated
The server SHALL accept movement input, apply the game's walking, running and strafing speeds on the server's own heightmap, and correct a client whose reported position disagrees.

#### Scenario: Honest movement
- **WHEN** a client runs forward for one second
- **THEN** the server moves the character about 191 units, and the client's predicted position stays within a small tolerance

#### Scenario: Speed hack
- **WHEN** a client reports a position farther than the maximum speed allows
- **THEN** the server rejects it, keeps the character at the last valid position and sends a correction

#### Scenario: Below the ground
- **WHEN** a client reports a position under the terrain
- **THEN** the server places the character on the ground instead

### Requirement: The local player is predicted
The client SHALL apply its own input immediately and reconcile with the server's corrections without visible snapping for errors within tolerance.

#### Scenario: Latency
- **WHEN** the round trip is 100 ms
- **THEN** the local character responds to input on the next frame

### Requirement: Chat
The server SHALL deliver say messages to players near the sender and broadcast messages to all, and SHALL limit the rate and length of messages.

#### Scenario: Say
- **WHEN** a player says "hello"
- **THEN** players within say range see it with the sender's name, and others do not

#### Scenario: Flooding
- **WHEN** a client sends messages faster than the limit
- **THEN** the excess is dropped and the sender is told

### Requirement: Protocol is versioned and tolerant
The client and server SHALL exchange a protocol version on connect and the server SHALL refuse a mismatched client with a readable message, ignoring unknown message types rather than disconnecting.

#### Scenario: Old client
- **WHEN** a client with an older protocol version connects
- **THEN** the server closes with a message asking for a reload

### Requirement: Disconnects are clean
The server SHALL save a character and remove it from other clients' view when its connection closes, and SHALL keep it in the world for a short grace period if it was in combat.

#### Scenario: Close the tab
- **WHEN** a player closes the browser tab
- **THEN** their character is saved and disappears for others after the grace period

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

### Requirement: Interaction and trade are additive messages
The protocol SHALL add the requests `interact`, `buy` and `sell` and the server messages `shop` and `shopclose`, and MAY add an interaction kind `ik` to NPC entities. Existing messages and fields SHALL NOT change meaning, and a client that does not know the new ones SHALL keep working.

#### Scenario: An older client
- **WHEN** a client that predates this change joins
- **THEN** it ignores `ik`, never sends `interact`, and plays as before

#### Scenario: Round trip
- **WHEN** each new message is encoded and decoded in the protocol tests
- **THEN** it survives unchanged, and `docs/protocol.md` documents every field

### Requirement: NPC entities carry their worn equipment
A snapshot entity for an NPC SHALL include its worn equipment as a list of slot, model, colour and extension values, omitted when the NPC wears nothing. The field SHALL be additive, documented in `docs/protocol.md`, and ignored by clients that do not know it.

#### Scenario: Geared NPC
- **WHEN** a player is within range of an NPC whose spawn has equipment
- **THEN** its entity in the snapshot lists those pieces

#### Scenario: Ungeared NPC
- **WHEN** an NPC has no equipment
- **THEN** its entity has no equipment field

#### Scenario: Old client
- **WHEN** a client that predates the field receives the snapshot
- **THEN** it draws the NPC as before

### Requirement: The movement step moves vertically
The shared movement step SHALL carry vertical speed: a jump input on the ground starts a jump, a body in the air falls under gravity until it meets the ground, and a body in water is held at the surface. The Go and JS steps SHALL stay one definition, checked against shared vectors that include jumps, ledges and water.

#### Scenario: Shared vectors
- **WHEN** the Go tests write the movement vectors and the JS test replays them
- **THEN** both agree on every step, including the steps of a jump and of a fall off a ledge

#### Scenario: The jump flag
- **WHEN** a client holds the jump key
- **THEN** its input runs carry the jump flag, and a server built before it ignores the flag as an unknown bit

### Requirement: Posture on the entity
A player entity SHALL carry its posture (`ps`: seated, in the air or swimming; absent when standing on the ground) and, in the air, its vertical speed (`vz`), as additive fields.

#### Scenario: A seated player in a snapshot
- **WHEN** a seated player is in another player's snapshot
- **THEN** their entity has `ps` "sit"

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
