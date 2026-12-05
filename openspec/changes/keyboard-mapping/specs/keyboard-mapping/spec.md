## Purpose

Lets a player pick a stock keyboard preset or bind each in-game action to a key of their own, the way the stock Keyboard Configuration window does, with every in-game key press going through that one keymap.

## ADDED Requirements

### Requirement: Keys act through a keymap
Every in-game key press other than the quickbar keys and developer keys SHALL be resolved through the player's keymap, which binds named actions to a key and an optional Shift, Ctrl or Alt modifier. A key bound to no action SHALL do nothing. A key named in another spec SHALL be read as that action's key in the built-in preset.

#### Scenario: A rebound action
- **WHEN** the player binds Show Inventory to `F2` and presses `F2`
- **THEN** the inventory opens, and pressing `I` no longer opens it

#### Scenario: A modifier binding
- **WHEN** Show Map is bound to Shift+`M` and the player presses `M` without Shift
- **THEN** the map does not open

#### Scenario: A held movement action
- **WHEN** Move Forward is bound to `Up` and the player holds `Up`
- **THEN** the character moves forward for as long as the key is held, as `W` did

### Requirement: Stock presets come from the install
When converted UI data includes the install's keyboard presets, the RPG, FPS and MMO defaults SHALL be offered as the stock client offers them, each stock slot bound to the action it means. A slot whose action the client does not have SHALL be ignored. A new player SHALL start on the RPG default.

#### Scenario: Choosing a preset
- **WHEN** the player presses FPS DEFAULT, then ACCEPT
- **THEN** every action takes its key from the FPS preset

#### Scenario: A first session with converted data
- **WHEN** a player with no saved keymap enters the game and the presets were converted
- **THEN** their keys are the RPG default's

### Requirement: Built-in preset without converted data
Without converted keyboard presets, the client SHALL use a built-in preset of its own, the keys it used before this change. The preset buttons whose presets are missing SHALL be greyed, and the window SHALL still allow rebinding.

#### Scenario: No install data
- **WHEN** `web/data/ui/` is absent and a player enters the game
- **THEN** `W` moves forward, `I` opens the inventory and `M` opens the map, as before

### Requirement: Keys that cannot be bound
The quickbar keys (`1` to `0`, alone or with Shift or Alt) and keys the browser keeps for itself (such as Ctrl+N, Ctrl+T and Ctrl+W) SHALL NOT be bindable. The window SHALL say why and keep the old binding. An action whose preset key is one of these SHALL start unbound.

#### Scenario: Binding a quickbar key
- **WHEN** the player tries to bind Show Map to `3`
- **THEN** the window says `3` belongs to the quickbar, and Show Map keeps its key

#### Scenario: A preset key the browser keeps
- **WHEN** a preset binds an action to Ctrl+N
- **THEN** that action is shown unbound after the preset is chosen

### Requirement: One key, one action
Binding a key that another action already holds SHALL move it: the other action becomes unbound, and the window SHALL say which action lost the key.

#### Scenario: Taking a key
- **WHEN** `I` opens the inventory and the player binds Show Map to `I`
- **THEN** `I` opens the map, Show Inventory is unbound, and the window names Show Inventory as having lost its key

### Requirement: Ctrl and Alt as modifiers
The window SHALL offer "CTRL Key as Modifier" and "ALT Key as Modifier", taken from the preset when it is chosen. When one is off, that key SHALL be bindable on its own, and the bindings that use it as a modifier SHALL not be matched.

#### Scenario: Alt as a key
- **WHEN** "ALT Key as Modifier" is off and the player binds Sit/Stand to `Alt`
- **THEN** pressing `Alt` sits or stands

### Requirement: The Keyboard Configuration window
The main menu's Keyboard entry SHALL open a window that lists every action by group with its key. Choosing an action and pressing a key SHALL bind it. CLEAR CURRENT SHALL unbind the chosen action. Changes SHALL apply only on ACCEPT; CANCEL or closing the window SHALL discard them. Actions the client cannot perform yet SHALL be listed greyed.

#### Scenario: Cancel
- **WHEN** the player rebinds three actions and presses CANCEL
- **THEN** the keys are as they were before the window opened

#### Scenario: Typing in the window
- **WHEN** the window is waiting for a key and the player presses `W`
- **THEN** the character does not move, and `W` is bound to the chosen action

### Requirement: Stock look with a plain fallback
The window SHALL be built from the stock `key_config` layout when `web/data/ui/` is present, and SHALL be a plain panel with the same list, buttons and checkboxes when it is absent.

#### Scenario: Without converted UI
- **WHEN** `web/data/ui/` is absent and the player opens the keyboard window
- **THEN** a plain panel lists the actions and allows rebinding

### Requirement: The keymap is kept
An accepted keymap SHALL be kept in the browser and used in later sessions, for every character played in that browser. A saved keymap that cannot be read SHALL be ignored in favour of the default.

#### Scenario: A new session
- **WHEN** the player accepts a keymap, reloads the page and enters the game
- **THEN** the keys are the ones they accepted

#### Scenario: A damaged keymap
- **WHEN** the saved keymap is not valid
- **THEN** the default preset is used and nothing fails

### Requirement: Run Lock
The Run Lock action SHALL toggle moving forward without holding a key. Pressing Move Backward, or Run Lock again, SHALL stop it, and so SHALL Move Forward when the preset's "forward breaks run-lock" option is set.

#### Scenario: Locking and stopping
- **WHEN** the player presses Run Lock, then Move Backward
- **THEN** the character runs forward until Move Backward is pressed, then stops running forward

### Requirement: Developer keys stay out of the way
The developer toggles (wireframe, shadows, grass, free camera) SHALL act only while the developer panel is shown, so that they never take a key from a bound action.

#### Scenario: A bound key with the panel hidden
- **WHEN** the developer panel is hidden and `F` is bound to an action
- **THEN** pressing `F` performs the action and does not toggle wireframe
