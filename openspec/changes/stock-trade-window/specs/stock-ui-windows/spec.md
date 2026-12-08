# Spec Delta

## MODIFIED Requirements

### Requirement: Right-click delves
Right-clicking an item, spell or style wherever it is shown SHALL ask the server for its details. With the converted interface, the details of an item in the pack, on the paper doll or in either pane of the trade window SHALL open in the item summary window. Everything else, and every item when the converted interface is absent, SHALL be written to the chat log. A piece of gear's name SHALL be drawn in its con colour to the player. Shift+Right-click on a quickbar or spell bar slot SHALL clear it; a plain right-click SHALL NOT.

#### Scenario: Delving a sword in the pack
- **WHEN** a level 10 player right-clicks a level 12 sword in the pack with the converted interface present
- **THEN** the item summary window opens with the sword's name in its con colour, its level, DPS and speed, and nothing is written to the log

#### Scenario: Delving without the converted interface
- **WHEN** the converted interface is absent and the player right-clicks a sword in the plain pack
- **THEN** the log shows the sword's name in its con colour, its level, DPS, speed and damage type

#### Scenario: Delving a spell
- **WHEN** the player right-clicks a spell in the Spells window
- **THEN** its details are written to the log as before

#### Scenario: Clearing a quickbar slot
- **WHEN** the player Shift+Right-clicks a filled quickbar slot
- **THEN** the slot is cleared, and a plain right-click on it delves instead

#### Scenario: Delving the other side's item
- **WHEN** the player right-clicks a helm in the other player's pane of the trade window
- **THEN** the item summary window opens with the helm's details

## ADDED Requirements

### Requirement: The trade window
With the converted interface, the client SHALL draw the trade over the skin's trade art (`skin1/trade`). The title bar SHALL read "Trade with <name>". The left pane SHALL hold your offer and the right pane theirs. Each item SHALL be one row with a small icon, its name and its count. Each side's money SHALL be shown in the five coin boxes under its pane. The window SHALL have Accept, Cancel and an accept light between the money rows, and SHALL move and remember where it was.

#### Scenario: An offer shown
- **WHEN** Bjorn offers a helm and 2 gold 5 silver
- **THEN** Thora's right pane shows the helm's icon and name, and its coin boxes read 0, 0, 2, 5, 0

#### Scenario: Close button cancels
- **WHEN** Thora presses the trade window's close button
- **THEN** the trade is cancelled for both

#### Scenario: The other side has accepted
- **WHEN** Bjorn presses Accept
- **THEN** Thora's window marks Bjorn's side as accepted

#### Scenario: Without the converted interface
- **WHEN** `web/data/ui/` is absent
- **THEN** the plain trade panel is used, with Accept greyed and counting down during the accept wait

### Requirement: Choosing an amount of money
With the converted interface and a trade open, a click on a coin in the pack's money row SHALL open the stock Choose Quantity window for that denomination. Its arrows SHALL change the amount by 1, or by 10 with Shift, between 0 and the whole coins of that denomination that the player's money not yet offered would make. ACCEPT SHALL add the amount to the player's offer, and CANCEL SHALL close it without a change.

#### Scenario: Offering gold
- **WHEN** Thora, trading and holding 7 gold, clicks the gold coin, presses the right arrow three times and ACCEPT
- **THEN** 3 gold is added to her offer

#### Scenario: Not past what you hold
- **WHEN** Thora holds 2 silver and Shift-clicks the right arrow in the silver chooser
- **THEN** the amount shows 2

#### Scenario: No trade open
- **WHEN** Thora clicks a coin in the pack with no trade open
- **THEN** no chooser opens
