# Tasks

## 1. Converter

- [x] 1.1 `cmd/uiconv`: parse `keyboard.dat` (INI: three preset sections, four flags, `keyNN`/`shiftNN`) and write `web/data/ui/keyboard.json`. Skip it quietly when the file is absent. Go test with a synthetic INI written by the test (no install data). A second test reads the real install and skips when it is absent.
- [x] 1.2 `docs/formats.md`: add a "Keyboard presets" section with the file layout, the modifier bits, the mouse codes at 100 and up, and how the slots were identified. List no preset contents. Verify that `go run ./cmd/uiconv` writes the file.

## 2. Keymap module

- [x] 2.1 `web/keymap.js`: the action table (ids, our names, groups, stock slot, `held`, `built`), the DirectInput-scancode → `KeyboardEvent.code` table, and the key names used in the window. In `keymap.test.mjs`, test that every built action has a group, that no two actions share a stock slot, and that the scancode table round-trips.
- [x] 2.2 Identify the stock slots by setting the three presets side by side (scratch script, output kept out of git). Fill the slot column and leave unknown slots out. Table test per slot using synthetic presets.
- [x] 2.3 Binding logic: `fromPreset` (unbindable and browser-owned keys start unbound; Extras get their built-in key only if free), `bind` (one key, one action; reports the action that lost it), `clear`, `pressed(e)` and `held(code)` (Ctrl/Alt-as-modifier options), and save/load under `keymap.v1` with bad entries dropped. In `keymap.test.mjs`, one test per scenario in `specs/keyboard-mapping`.
- [x] 2.4 The built-in preset (today's keys) and the choice of default (RPG when converted, built-in otherwise). Test: with no `keyboard.json`, `W`/`I`/`M` behave as today.

## 3. Client wiring

- [x] 3.1 `ui.js` `key(e)`: window toggles go through `keymap.pressed`. Chat (Enter, `/`) and quickbar digits stay fixed. Existing tests still pass and a new test opens the inventory on a rebound key.
- [ ] 3.2 `viewer.js`: movement reads `keymap.held(...)` instead of fixed codes. Combat, torch, sit, sprint, stealth, ground target, shoot and rapid fire become actions. Developer toggles act only while the backquote panel is open. Verify in the browser: move, turn, strafe, jump, target, attack and the torch on the RPG default and on the built-in preset.
  - Status (2026-12-05): Code done and covered by node tests (moveAxes, dispatch). Not yet checked in the game: the test machine was at 100% CPU and the game page timed out its connection during the zone load. HEAD did the same.
- [ ] 3.3 Run Lock with `ForwardBreaksRunlock` and `ModifiersBreakMoveKeys`. A node test covers the input it produces (locked, broken by back, broken by forward when the flag is set). Check in the browser that the character runs on its own and stops.
  - Status (2026-12-05): Node test done (runLockAfter, releaseOnModifier). The in-game check is pending for the same reason as 3.2.

## 4. Windows

- [x] 4.1 `web/keywin.js`: the stock `KeyConfig` window (grouped list with greyed unbuilt actions, capture mode, CLEAR CURRENT, the three preset buttons greyed when missing, the two checkboxes, ACCEPT/CANCEL on a draft). Add the plain-panel fallback. `keywin.test.mjs` covers the draft (cancel discards, accept saves) and the "why not" messages.
- [x] 4.2 Main menu: enable `ToggleMainMenu` in `chrome.js` and add a small stock-look menu with Keyboard (other entries greyed with a tooltip) and a plain fallback. Update `chrome.test.mjs`.
- [ ] 4.3 Browser check: open the window from the main menu and rebind a key. Try a digit and Ctrl+N and confirm the messages. Use CANCEL and ACCEPT, reload, and confirm the binding is kept. Repeat with `web/data/ui/` moved aside (plain panel, built-in preset), then put it back.
  - Status (2026-12-05): Checked in /uidemo.html with the converted UI: main menu, stock window, capture (no key leaks to the game), digit and Ctrl+N messages, Shift waiting for a key, taking a key, ACCEPT saving and reloading, plain panel with presets greyed. Still to do in the game: the reload and the run with web/data/ui/ moved aside.

## 5. Check

- [ ] 5.1 Run `go test -short ./...` and every `web/*.test.mjs`. Run `openspec validate keyboard-mapping --strict`.
  - Status (2026-12-05): Every web/*.test.mjs passes, cmd/uiconv passes, and openspec validate --strict passes. internal/server/world failed or timed out on a CPU-starved machine while another session had uncommitted changes there. This change touches no server code. Rerun on a quiet tree.
- [x] 5.2 Update the key help in the developer panel and the README's controls section to say keys are configurable and to name the default preset.

## Workflow follow-up

- Archive the change once it has been played with for a session.
