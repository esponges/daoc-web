# pregame-screens Specification

## Purpose
The game's own front end, built from the install's pregame interface data: character selection, character creation and the loading splash. It also covers who is sent to these screens and the fallback to the plain login page.

## Requirements

### Requirement: Ordinary players land on the stock selection screen
When the pregame interface has been converted, a logged-in player who is not an administrator SHALL be taken to the stock character selection screen instead of the plain character list.

#### Scenario: Discord player logs in
- **WHEN** a non-administrator logs in and `web/data/ui/pregame/` exists
- **THEN** the character selection screen opens with their characters in its slots

#### Scenario: No session
- **WHEN** the selection screen is opened without a session
- **THEN** the player is sent to the login page

#### Scenario: Back from the world
- **WHEN** a non-administrator quits with `/quit`, or the world fails to load
- **THEN** they return to the stock selection screen, with any error shown in the stock message window

### Requirement: Administrators keep the plain form
An administrator SHALL land on the plain character form after logging in, as today, and the form SHALL offer a link to the stock selection screen when the pregame is converted.

#### Scenario: Admin logs in
- **WHEN** an administrator logs in and the pregame is converted
- **THEN** the plain character list and creation form show, with a link to the stock screens

#### Scenario: Admin opens the stock screens
- **WHEN** an administrator follows that link
- **THEN** the stock selection screen opens and works as it does for any player

### Requirement: Selection shows the account's characters
The selection screen SHALL show the account's characters in its 10 stock slots with name, level, class and zone. An administrator with more than 10 reaches the rest through the plain form. The selected character SHALL be drawn in 3D over the backdrop with its race, gender, face, hair colour and worn gear.

#### Scenario: Choosing a slot
- **WHEN** the player clicks the second of two characters
- **THEN** that slot shows as selected and the 3D figure changes to that character in their gear

#### Scenario: Empty account
- **WHEN** an account has no characters
- **THEN** the slots are empty, Play and Delete are disabled and Create is enabled

#### Scenario: No 3D preview
- **WHEN** a character's model cannot be loaded
- **THEN** the slots still work and Play still enters the game

### Requirement: Selection plays and deletes characters
Play SHALL enter the game as the selected character. Delete SHALL ask in the stock confirmation window before deleting.

#### Scenario: Play
- **WHEN** the player selects a character and presses Play
- **THEN** the game opens in network mode as that character

#### Scenario: Delete confirmed
- **WHEN** the player presses Delete and confirms
- **THEN** the character is deleted and the slots refresh

#### Scenario: Delete cancelled
- **WHEN** the player presses Delete and cancels
- **THEN** nothing is deleted

### Requirement: Create follows the account's character cap
The selection screen SHALL disable Create when the account holds as many characters as the server allows it.

#### Scenario: Account full
- **WHEN** an ordinary account holds 4 characters
- **THEN** Create is disabled and says the account is full

### Requirement: Creation chooses race, class, gender and name
The creation screen SHALL offer the Midgard races, and for the chosen race only the classes the server allows. It SHALL show the install's race and class descriptions, a gender choice, and a name box with the stock Random button. Going on SHALL need a name of 3 to 15 letters.

#### Scenario: A race limits the classes
- **WHEN** the player picks Kobold
- **THEN** only the classes the server lists for Kobold can be chosen

#### Scenario: Random name
- **WHEN** the player presses Random
- **THEN** the name box fills with a name built from the install's Midgard name parts

#### Scenario: Name too short
- **WHEN** the name has fewer than 3 letters
- **THEN** the screen does not advance and says why

### Requirement: Creation chooses face and hair colour
The customize screen SHALL offer the faces and hair colours the install has for the chosen race and gender, starting at the race default. The 3D figure SHALL show the choice.

#### Scenario: Picking a face
- **WHEN** a female Kobold player steps to face 3
- **THEN** the figure wears face 3 and the character is created with face 3

#### Scenario: Race changes
- **WHEN** the player goes back and changes race
- **THEN** the face and hair choices reset to that race's default

### Requirement: Creation spends 30 stat points
The stat screen SHALL start from the race's base stats and price each raised point by the creation rule in `rules-character-stats`. It SHALL show the points left and offer Reset and Optimize (the class default build). The player SHALL not go on until exactly 30 points are spent.

#### Scenario: Raising a stat past 10
- **WHEN** the player raises strength from 10 to 11 above base
- **THEN** that point costs 2 and points left falls by 2

#### Scenario: Optimize
- **WHEN** the player presses Optimize
- **THEN** the stats show the class default build and points left is 0

#### Scenario: Points left over
- **WHEN** points are left unspent
- **THEN** the player cannot go on to the location screen

### Requirement: Creation shows the start town and creates
The location screen SHALL name the place the server starts this race and class in. It SHALL show the install's description and picture only where they are of that place, and never another town's. Create SHALL send the name, race and class, gender, face, hair colour and stat build. On success the new character SHALL be selected. On refusal the server's reason SHALL be shown in the stock message window.

#### Scenario: A start the install does not describe
- **WHEN** a Norseman Warrior, whom the server starts in East Svealand, reaches the location screen
- **THEN** it names East Svealand and does not show the install's Mularn Village text

#### Scenario: Created
- **WHEN** the player presses Create with a free name
- **THEN** the character exists with the chosen look and build, and is selected on the selection screen

#### Scenario: Name taken
- **WHEN** the server refuses the name
- **THEN** the reason is shown and the player can go back and change it

### Requirement: The loading splash covers zone loading
In play mode with the pregame converted, the client SHALL show one of the install's splash images, chosen at random, with the stock loading text reporting progress. It SHALL remove the splash once the player is in the world.

#### Scenario: Entering the world
- **WHEN** the player presses Play
- **THEN** a splash covers the screen with loading text until the zone and the player are ready, then it goes away

#### Scenario: Load fails
- **WHEN** loading fails
- **THEN** the splash goes away and the error is shown

### Requirement: Fallback without converted pregame data
When `web/data/ui/pregame/` is absent, logging in, choosing, creating and loading SHALL work for every player as they do on the plain form, with no link to the stock screens.

#### Scenario: No pregame data
- **WHEN** the pregame folder is missing and a non-administrator logs in
- **THEN** the plain character list shows, and play mode shows the plain loading heading
