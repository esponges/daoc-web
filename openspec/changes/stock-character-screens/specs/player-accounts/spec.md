# Spec Delta

## ADDED Requirements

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
