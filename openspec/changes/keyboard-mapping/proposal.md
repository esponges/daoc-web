## Why

Every key in the client is hard-coded in `web/viewer.js` and `web/ui.js`, so a player who learned DAoC on another layout can't play on theirs. The stock client has a Keyboard Configuration window with RPG, FPS and MMO presets and per-action rebinding. The install ships the window (`ui/*/key_config.xml`, already converted into `layout.json`) and the presets (`keyboard.dat`), so we can offer the same thing.

## What Changes

- One action table in the client. Every in-game key (movement, targeting, combat, windows, torch, sit, ground target and so on) is looked up as *action → key*, not as a fixed `e.code` check. The key handlers in `viewer.js` and `ui.js` are moved onto it.
- `uiconv` reads `keyboard.dat` from the install and writes its three presets as `web/data/ui/keyboard.json` (gitignored, like the rest of `web/data/`). Each stock slot number maps to a named action in our own table. DirectInput scancodes map to browser key codes.
- A Keyboard Configuration window built from the stock `key_config` layout. It lists the actions by group with their keys. You click an action, then press a key (Shift, Ctrl or Alt may be held) to bind it. It has CLEAR CURRENT, RPG / FPS / MMO DEFAULT, CANCEL and ACCEPT buttons, and the two "CTRL / ALT Key as Modifier" checkboxes. Changes take effect on ACCEPT.
- A built-in preset of our own, the keys the client uses today, for installs without converted data. The window falls back to a plain panel when `web/data/ui/` is absent.
- Some keys can't be bound, and the window says why: the quickbar keys (1–0 with Shift/Alt, as in stock), and keys the browser keeps for itself (for example Ctrl+N, Ctrl+W, Ctrl+T). An action whose preset key is one of these starts unbound.
- **Run Lock** (autorun) becomes a real action, because every stock preset binds it.
- The menu bar's main-menu button opens a small main menu with a **Keyboard** entry. Today the button is greyed with "no options to set".
- The keymap is kept in the browser's `localStorage`, as stock kept it per install in `user.dat`.
- Developer toggles (wireframe, shadows, grass, free camera) only act while the developer panel (backquote) is open, so they no longer collide with bound keys. **BREAKING** for anyone who used F/L/V/Shift-C without the panel.

## Capabilities

### New Capabilities
- `keyboard-mapping`: the action table, the presets and their source, binding rules and unbindable keys, the Keyboard Configuration window and its fallback, persistence, and Run Lock.

### Modified Capabilities
- `hud-chrome`: the main-menu button is enabled and opens a main menu that leads to the keyboard window. This is an added requirement, so it doesn't clash with `player-map-window`'s edit to the menu-bar requirement.

Specs that name a key (for example, `C` in `character-sheet`) are left as they are. `keyboard-mapping` says that a named key is that action's key in the built-in preset.

## Impact

- `web/`: new `keymap.js` (action table, presets, scancode map, binding logic) and `keywin.js` (window), each with node tests. Changes to `viewer.js`, `ui.js` and `chrome.js`.
- `cmd/uiconv`: read `keyboard.dat` and write `keyboard.json`. `docs/formats.md` documents the file's layout (format only, no contents).
- No server or protocol change. Movement still sends held inputs, so Run Lock is just a held forward on the client.
- Out of scope: `/qbind` and rebinding the quickbar keys, binding mouse buttons (mouse slots are shown but can't be captured), the pregame keyboard menu, and the other Options window settings.
