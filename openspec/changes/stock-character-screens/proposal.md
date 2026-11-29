## Why

Players make and pick characters on a plain dark form (`login.html`), which looks nothing like the game. Its drop-downs are also broken on Windows Chrome: the open list shows white text on a white popup. The install ships the game's own front end in `pregame/`: the character selection screen, the creation screens and the loading splash. An earlier change (`original-pregame`) built nearly all of this in a worktree, but it was never committed and is now 124 commits behind `main`. Since then `main` has added face and hair colour at creation, the per-account character cap, and `/quit` back to the character list. This change brings that work onto `main` and makes the stock screens what ordinary players see.

## What Changes

- **Converter:** `uiconv` also converts `pregame/uimain.xml` (plus `character_location.xml`) into `web/data/ui/pregame/`. That covers `archive://` texture paths, the eight splash images, the selection backdrop, and the install's race, class, start-town and name texts as `text.json`. This is ported from the `original-pregame` worktree.
- **Window builder:** `uiwin.js` builds the control kinds the pregame layouts use: canvas images, text areas, edit boxes, check boxes and inert sliders, plus a pressed state on buttons.
- **Character selection** (`pregame.html`): the stock frame over the backdrop, with the account's characters in the slots and the selected one drawn in 3D in its gear. It has Play, Create, Delete (with the stock confirmation) and log out. Create is disabled once the account reaches its cap.
- **Character creation:** race, class, gender and name (with Random) on the creation screen. Face and hair colour on the customize screen, validated as today. The 30-point stat screen with Reset and Optimize. The start-town screen, then Create.
- **Who sees which:** after logging in, a non-administrator with the pregame converted goes to the stock screens. An administrator keeps the plain form, with a link to the stock screens. `/quit` and a failed load return a non-admin to the stock selection. Without `web/data/ui/pregame/` everyone gets the plain form as today.
- **Loading splash:** in play mode, one of the install's splash images with the stock loading text until the player is in the world.
- **Plain form fix:** drop-down options get an opaque dark background and readable text, so the open list is no longer white on white.
- **Server (additive):** `/api/me` carries what the screens draw: each character's race, class and worn gear, and each archetype's race and class numbers and names, base stats, default build and start town.
- **Supersedes** the uncommitted `original-pregame` change. Its worktree is the source of the ported code and is removed once this change lands.
- **Left out on purpose:** realm selection (only Midgard is playable), hair style and eye colour (hair styles are the open `hair-styles` change), and the real 3D pregame scene (`charScreenMid.nif`, which the NIF reader cannot parse yet).

## Capabilities

### New Capabilities
- `pregame-screens`: character selection, character creation and the loading splash as the install draws them; who is sent there; and the fallback to the plain form.

### Modified Capabilities
- `ui-data-conversion`: also converts the pregame interface, its splash and backdrop images, and its description texts.
- `player-accounts`: the account's character and archetype lists carry what the selection and creation screens draw; the plain character form's drop-downs are readable.

## Impact

- Code: `cmd/uiconv` (new `convert.go`, `pregame.go`, `text.go`), `internal/ui` (a front-end root loader), `internal/server/gameserver` (the `/api/me` fields), `web/uiwin.js`, new `web/pregame.html`, `pregame.js`, `pregame3d.js`, `pregamelogic.js`, `splash.js`, `glutil.js`, and changes to `web/login.html`, `login.js`, `index.html`, `viewer.js` and `uidemo.html`, with tests for each.
- Docs: `docs/formats.md` (the pregame folder and text formats), `docs/protocol.md` (the new `/api/me` fields), README (the converter output and the front end).
- No new dependencies. Converted art and text are EA-owned and stay in the gitignored `web/data/ui/pregame/`.
- Housekeeping: the `original-pregame` worktree and branch are deleted after the port.
