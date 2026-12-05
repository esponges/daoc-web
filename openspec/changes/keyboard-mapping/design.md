## Context

Key handling today:
- `web/viewer.js` keeps a `keys` set of held `e.code`s, which the movement loop reads (`KeyW`/`KeyS`/`KeyA`/`KeyD`/`KeyQ`/`KeyE`/`Space`/Shift). It also has a single `keydown` listener with fixed checks for combat, torch, sit, sprint, stealth, ground target and the developer toggles.
- `web/ui.js` `key(e)` runs first. It owns chat (Enter, `/`), the window toggles (I, J, M, Shift-M, K, P, O, U, Y, C) and the quickbar keys (`quickbars.js` `keySlot`: `1`–`0`, with Shift or Alt).
- Nothing is configurable. The menu bar's `ToggleMainMenu` is greyed in `chrome.js`.

Install facts, used as format knowledge only and copied into no file:
- `keyboard.dat` is an INI file with sections `[fpsdefault]`, `[rpgdefault]` and `[mmodefault]`. Each section has four flags (`ModifiersBreakMoveKeys`, `ForwardBreaksRunlock`, `AltModifier`, `CtrlModifier`) and, per slot `NN` from 00 to 89, `keyNN` (a DirectInput scancode, 0 for none; values of 100 and up are mouse buttons) and `shiftNN` (bit 1 Shift, 2 Ctrl, 4 Alt).
- Slot meanings aren't stored anywhere in the data. Laying the three presets side by side makes most of them plain: 0 forward, 1 back, 2 and 3 turn, 4 jump, 8 and 9 strafe, 24 nearest enemy, 31 inventory, 79 map, 82 journal, and so on.
- `ui/<skin>/key_config.xml` is already in the converted `layout.json` (window `KeyConfig`, list box `keyconfig_listbox`, the CLEAR / RPG / FPS / MMO / CANCEL / ACCEPT buttons and two checkboxes). It names its button events (`InGameKeyConfig*`).

## Goals / Non-Goals

**Goals:**
- One module decides what a key press means. The rest of the client asks it, either "was action X pressed?" or "is action X held?".
- The meaning of stock slots lives in our own table in code and is tested against synthetic presets.

**Non-Goals:**
- Recreating the stock main menu window. Its layout isn't in the install XML, so we build a small one ourselves.
- Mouse rebinding, `/qbind`, gamepad support, and syncing keymaps across browsers.

## Decisions

**1. A `keymap.js` module with an action table.** Each action has an id, a name in our own words, a group (Movement, Combat, Targeting, Interaction, Camera, Chat, Show, Misc, matching the stock window's group headings), an optional stock slot, `held` (for movement-style actions) and `built` (whether the client can perform it). A binding is `{code, shift, ctrl, alt}`, where `code` is a `KeyboardEvent.code`.
- *Pressed* actions match the event's code and its modifiers exactly, subject to the Ctrl/Alt-as-modifier options.
- *Held* actions match on the code alone, so holding Shift to sprint doesn't stop `W` from moving you. This is the behaviour of the current `keys` set.
- *Alternative:* keep the `e.code` checks and add a remap layer in front of them, translating keys into "virtual" codes. Rejected: two names for each key, and actions without a fixed key (Run Lock) have nowhere to go.

**2. The converter copies, the client interprets.** `uiconv` turns `keyboard.dat` into `web/data/ui/keyboard.json`: the raw slots (scancode and modifier bits) and the four flags for each preset. The scancode → `code` table and the slot → action table both live in `keymap.js`. This keeps the meaning of the data in one tested place, and the converter stays a dumb format step, as for the other files. A missing `keyboard.dat` means no `keyboard.json`, and the client falls back to its built-in preset.

**3. The slot table is "reference", worked out from the data.** Each slot's action is fixed by checking all three presets: a slot's keys have to make sense together. The action names in the binary's string table (in our own wording) help. Slots we can't pin down are left out, so a preset's key for them is simply not used. `docs/formats.md` records the file layout and how the slots were identified, without listing any preset's contents. *Found in implementation:* `game.dll` registers the actions in one routine, in slot order apart from two reserved gaps (15–17, 73–77). Together with the presets, that fixes every slot except 5–7 (Down and Walk). `docs/formats.md` gives the details.

**4. New players start on the RPG default when it exists.** Its movement block (WASD to move and turn, Q/E to strafe) is the same as ours today, and it is stock's own first-run layout. The rest of its keys differ from our current ones, which is the point of the change. The built-in preset (today's keys) is used without data. *Alternative:* start everyone on the built-in preset and let them opt into a stock one. Rejected as less faithful, but it's a one-line switch if the group prefers it.

**5. Extras.** Some of our keys have no stock slot: B to shoot, N for rapid fire, H to stealth. These go in an "Extras" group. They take their built-in key after a preset is applied, but only if no preset action holds that key; otherwise they start unbound. Stock players used quickbars for these.

**6. Unbindable keys.** Digits with or without Shift or Alt belong to the quickbars, matching stock's "may not be bound" rule. There is also a fixed list of browser-owned combinations that a page can't `preventDefault`: Ctrl+N, Ctrl+Shift+N, Ctrl+T, Ctrl+Shift+T, Ctrl+W and Ctrl+Tab. Escape and Enter keep their current fixed roles (cancel/clear target, open chat) and aren't listed as actions. Stock doesn't let you rebind them either. `/` (chat) and Ctrl+` (the developer panel) are reserved too.

**7. Capturing in the window.** While the window waits for a key, it listens for keydown on `window` in the capture phase, calls `stopPropagation` and `preventDefault`, and ignores a modifier pressed on its own unless that modifier's "as modifier" option is off. Nothing else sees the key, so `W` doesn't move the character. The edits are held in a draft keymap. ACCEPT saves the draft and makes it live; CANCEL drops it.

**8. Persistence.** The keymap is saved to `localStorage` under `keymap.v1` as `{preset, options, bindings}`, so it isn't tied to a character. Stock kept `user.dat` per install, and the closest browser equivalent is per-browser storage. Anything that fails to parse, or names an unknown action, falls back to the default, dropping only the bad entries.

**9. Developer keys are gated.** F, L, V, `G` (offline detail) and the free-camera C act only while the backquote panel is shown. Backquote itself stays fixed. *Changed in implementation:* the RPG preset puts Attack Mode on backquote, so the panel moved to Ctrl+`. Plain backquote still opens it when no action has that key. The toggles also act only on keys no action has.

**10. Run Lock.** This is client state in `viewer.js`. The forward input sent to the server is `held(forward) || runLock`. Move Backward, a second Run Lock and death clear it, and so does Move Forward when `ForwardBreaksRunlock` is set. `ModifiersBreakMoveKeys` is kept from the preset and honoured: when it is set, pressing a modifier releases the held movement actions. There's no protocol change, because the server already receives held inputs.

**11. Stock window.** The window is built with the existing stock-window helpers (`uiwin.js` / `uictl.js`) from `KeyConfig`. The list rows are "action — key" using the list box's normal, highlit and greyed colours. Group headings are rows of their own. Buttons are found by their `OnClickEvent`, not by their position. *Found in implementation:* the atlantis skin's `KeyConfig` has four check boxes (1010–1013: Ctrl and Alt as modifier, forward breaks run-lock, modifiers break move keys), so all four options are offered. It also relabels the presets: the `ResetRPG` event reads "MMO DEFAULT", `ResetMMO` "WASD DEFAULT" and `ResetFPS` "ESDF DEFAULT". The labels are drawn as the skin has them. Its /QBINDS button is greyed. Messages go over the window's instruction lines and also into the chat log, as stock's key messages did.

## Risks / Trade-offs

- [A slot identified wrongly binds a key to the wrong action] → Every slot assignment has a table test that checks the action against synthetic presets, and the status is "reference". The window shows exactly what each key does, so a wrong slot is visible and fixable by rebinding.
- [Friends' muscle memory changes when the RPG default replaces today's keys] → The keyboard window shows every binding, and the presets are one click away. Decision 4 notes the switch if the group would rather keep today's keys by default.
- [A browser or OS steals a key we didn't list, for example a Windows shortcut] → It simply never arrives. The binding still saves, and the player rebinds it.
- [Alt alone focuses the browser menu on some systems] → When Alt is bound as a key, we `preventDefault` the keyup as well.

## Migration Plan

There's no server change. On the first load after deploy, no saved keymap exists, so the player gets the RPG default (or the built-in preset without data). Rolling back means reverting the client; the saved `keymap.v1` entry is then ignored.

## Open Questions

- The exact mouse codes (100 and up) only matter for displaying the key name; we'll confirm them against the binary's key-name list during implementation.
