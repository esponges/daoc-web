# player-accounts Specification

## Purpose
TBD - created by archiving change multiplayer-server. Update Purpose after archive.

## Requirements

### Requirement: Login by Discord or admin password
The server SHALL authenticate a player either through Discord OAuth2 or, when an admin password is configured, through that password, and SHALL refuse every other connection to the world.

#### Scenario: Discord login
- **WHEN** a player completes the Discord OAuth2 flow
- **THEN** the server creates or finds the account for that Discord user id and starts a session

#### Scenario: Admin password login
- **WHEN** the server is started with an admin password and a client submits it
- **THEN** the client gets an administrator session

#### Scenario: Wrong password
- **WHEN** a client submits a wrong admin password
- **THEN** no session is created and repeated failures from one address are rate limited

#### Scenario: No credentials
- **WHEN** a client opens the world WebSocket without a valid session
- **THEN** the server closes it without sending any world data

### Requirement: Secrets stay out of the repository
The server SHALL read the admin password hash, Discord client id and secret, and session key from the environment or a gitignored file, and SHALL NOT start with a default admin password.

#### Scenario: Missing admin password
- **WHEN** the server starts with no admin password and no Discord credentials configured
- **THEN** it exits with a message saying how to configure one

### Requirement: Characters belong to accounts and persist
An account SHALL own characters, each with a name unique across the server, a race, a class and a last position, and the server SHALL restore a character exactly as it was saved.

#### Scenario: Create a character
- **WHEN** a logged-in player creates a Troll Warrior named Grimm
- **THEN** the character exists on the account, starts at its race's start location, and the name is refused to everyone else

#### Scenario: Name taken
- **WHEN** a player creates a character with a name already in use, ignoring case
- **THEN** the server refuses it and creates nothing

#### Scenario: Return after logout
- **WHEN** a player logs out at a position and logs in again
- **THEN** the character appears at that position with the same state

### Requirement: Administrators are marked
Administrator sessions SHALL be able to use game-master commands, and ordinary sessions SHALL NOT.

#### Scenario: Ordinary player uses an admin command
- **WHEN** a non-administrator sends a game-master command such as teleporting another player
- **THEN** the server refuses it and tells the sender

### Requirement: Login failures say why
The server SHALL log the reason a Discord login failed, without logging the secret or the code.

#### Scenario: A rejected token exchange
- **WHEN** Discord refuses the token exchange
- **THEN** the server log names the status Discord returned and the player is shown a generic failure

### Requirement: The account lists carry what the front end draws
The account's character list SHALL give each character's race and class numbers, class name, gender, face, hair colour and worn gear, the gear in the form snapshots use. Each creatable archetype SHALL give its race and class numbers and names, base class, the race's base stats, the class default build, and its start zone and name. All of these fields are additive.

#### Scenario: Drawing a saved character
- **WHEN** a player with a Troll Warrior wearing a sword asks for their account
- **THEN** that character's entry carries race 6, the Warrior class number and the sword in its gear

#### Scenario: Creation choices
- **WHEN** a player asks for their account
- **THEN** each Kobold archetype carries Kobold's base stats, its class default build and the start town the server will use

#### Scenario: Older page
- **WHEN** the plain login page reads the account
- **THEN** it ignores the new fields and works as before

### Requirement: Accounts have a character cap
An ordinary account SHALL keep at most 4 characters and an administrator account at most 50. The account response SHALL give the cap that applies, and the server SHALL refuse a creation over it.

#### Scenario: Ordinary account full
- **WHEN** an ordinary account with 4 characters creates another
- **THEN** the server refuses it and creates nothing

#### Scenario: Administrator past four
- **WHEN** the administrator account with 4 characters creates a fifth
- **THEN** it is created and the account response gives a cap of 50

### Requirement: The plain form's drop-downs are readable
Every option in the plain character form's drop-downs SHALL be drawn as light text on an opaque dark background when the list is open.

#### Scenario: Opening the character list
- **WHEN** a player opens the Character drop-down on Windows Chrome
- **THEN** every option is readable, and none shows white on white
