## ADDED Requirements

### Requirement: The main menu button
The menu bar's main-menu button SHALL be enabled and SHALL open a small main menu in the stock look, or a plain one without converted UI. The menu SHALL have a Keyboard entry that opens the Keyboard Configuration window (`keyboard-mapping`). Entries for options that are not built yet SHALL be greyed with a tooltip saying so. A second press of the button SHALL close the menu.

#### Scenario: Opening the keyboard window
- **WHEN** the player presses the main-menu button, then Keyboard
- **THEN** the menu closes and the Keyboard Configuration window opens

#### Scenario: Closing the menu
- **WHEN** the main menu is open and the player presses the main-menu button again
- **THEN** the menu closes
