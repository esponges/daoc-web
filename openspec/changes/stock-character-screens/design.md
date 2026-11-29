## Context

- The `original-pregame` change was built in the worktree `.claude/worktrees/original-pregame` (branch `original-pregame`, based on `383b24a`). All of its work is uncommitted: 5 new Go files, 7 new web files, and edits to 15 tracked files. Its tasks are done except the location screen's Create (5.7) and the final runs (7.1, 7.3). `main` is now 124 commits ahead. On the files the worktree edits, `main` has changed `uiwin.js` by about 400 lines, `viewer.js` by about 210, and `server.go`, `inventory.go` and `login.js` a little.
- The converted pregame data is already in the shared `web/data/ui/pregame/`, because the worktree's `web/data` is a junction to the main checkout's. Its layout has the windows `character_selection`, `character_creation`, `character_customize_basic`, `character_customize_stats`, `character_location`, `splash`, `delete_confirm`, `ok` and `popup`. `character_customize_basic` holds rotate buttons (Left, Right, Up, Down), Zoom In and Out, Reset, "Adjust Attributes" (on to the stats), five labels and two unlabelled buttons. No `ImagePickerDef` survived conversion.
- Since the worktree branched, `main` has added: face and hair colour at creation (`POST /api/characters` takes `face` and `hair`, checked by `rules.ValidAppearance`; `data/appearance.json` from `charconv -appearance` lists each race and gender's face skins and hair swatches), a per-session cap (`maxChars`: 4, admins 50, sent as `max` in `/api/me`), and `/quit` returning to `login.html`.
- The drop-down bug: `login.html` styles `select` with `color: #fff` on `rgba(255,255,255,.07)`. Chrome on Windows draws the open list as a native popup with the select's colours, and a nearly transparent background becomes white, so every `option` is white on white.

## Goals / Non-Goals

**Goals:**
- Bring the worktree's code onto `main` with git's three-way merge, not by retyping it.
- Non-administrators reach the stock screens by default; administrators keep the plain form, which is faster for testing.
- Creation on the stock screens offers everything the plain form does (face and hair colour included), so no player needs the plain form.

**Non-Goals:**
- Hair style and eye colour (the open `hair-styles` change adds them to both forms).
- Realm selection, the stock `login.xml` username screen, and the real `charScreenMid.nif` scene.

## Decisions

1. **Port by a commit on the old branch and a cherry-pick onto `main`.** In the worktree, commit everything as one WIP commit on `original-pregame`. Leave out `openspec/changes/original-pregame/`, which this change replaces. Then, on a branch from `main` in that same worktree (another session was editing the main checkout), run `git cherry-pick --no-commit <sha>`; the branch is merged into `main` at the end. Because `383b24a` is an ancestor of `main`, git merges three ways and only real overlaps conflict. Expect conflicts in `uiwin.js` and `viewer.js`; resolve them by keeping `main`'s behaviour and adding the worktree's additions. The new files apply cleanly.
   - *Alternative:* copy the new files and redo the edits by hand. Rejected: it is slower and drops the merge base git already knows.
2. **Who lands where is one small pure function.** `pregamelogic.js` gains `landing({ me, hasPregame, plain })`, which returns `'pregame'` or `'plain'`. It returns `'pregame'` only when there is a session, the data exists, `?plain=1` is absent and `me.admin` is false. `login.js` calls it. A non-admin redirect carries `?msg=` through to `pregame.html`, which shows it in the stock `ok` window. That covers `/quit` and failed loads without touching `viewer.js`, since both already go to `login.html`. When the data exists, an admin sees a "Stock character screens" link to `pregame.html`. `pregame.html` sends no one back on the admin flag, so admins can use it.
3. **Face and hair colour on `character_customize_basic`.** The creation flow becomes creation → customize → stats → location. On the customize screen, two of its labels show "Face n" and "Hair colour n", with previous/next stepping on the two unlabelled buttons and stock small buttons. The counts come from `data/appearance.json` for the race and gender, or 6 faces and 10 colours without it, as `login.js` does. The rotate and zoom buttons turn and zoom the 3D figure. Reset puts the race default back. Changing race or gender on the creation screen resets both choices to 0 (the default). The values go out as `face` and `hair` in `POST /api/characters`, as on the plain form.
   - *Open check at apply:* if the install's `character_customize*.xml` defines `ImagePickerDef` palettes that `uiconv` skipped, record that in docs/formats.md and keep the steppers. Drawing palettes is a later change.
4. **The 3D figure wears face and hair.** `pregame3d.js` builds the figure through `main`'s current `character.js`, `race.js` and `gear.js` path with the face and hair-colour arguments `main`'s player drawing already uses. The selection screen passes the saved character's values and customize passes the current choice. If the API has changed since the worktree, adapt `pregame3d.js` to it rather than the reverse.
5. **`/api/me` (additive).** Port the worktree's fields: characters get `race`, `class`, `className`, `eq` (from `World.WornGear`); archetypes get `race`, `raceName`, `class`, `className`, `baseClass`, `base`, `defaultBuild`, `start`. Characters also get `face` and `hair`, which `main` stores but does not send. `max` stays `maxChars(sess)`, and the selection screen disables Create at `characters.length >= max`.
6. **The drop-down fix is CSS only.** In `login.html`, give `select` an opaque background (`#16202c`) and add `option { background: #16202c; color: #dfe9f3; }`. In `stock.css`, `body.stock select, body.stock option` get the stock brown (`#1a1610`). The fix is checked in Chrome by opening the list. A node test cannot see a native popup.
7. **The loader and the converter come over unchanged**, as designed in `original-pregame`: splash overlay in `index.html` with `loading.step()` calls in `viewer.js`, `uiconv` writing `web/data/ui/pregame/` next to the skin, and `text.json`.

8. **The start town is the server's.** At apply time every Midgard `startlocs` entry turned out to describe Mularn Village, while `Cat.StartFor` (ZAM's starting-zone table) starts many race and class pairs elsewhere. `townView` shows the install's text only for Vale of Mularn, the Aegirhamn picture for Aegir's Landing, and otherwise the zone's name.
9. **The pregame ignores `CenterHorizontally` for placement.** `main`'s `place()` had gained centring for the skin's windows; the pregame gives absolute positions with the flag set, so the rule is off for the `pregame` skin.

## Testing

- Go: the ported converter and `/api/me` tests, plus one that `face` and `hair` come back in `/api/me`. The cap is already covered by `TestAdminPassesCharacterCap`.
- Node: `pregamelogic.test.mjs` gains `landing` cases (admin → plain; non-admin with data → pregame; `?plain=1` → plain; no data → plain) and face and hair reset on a race change. All `web/*.test.mjs` pass.
- Browser (Chrome): use a test server on `localhost:8778` against a copy of `server/data`, so the running 8777 server and its `players.db` are untouched. Log in as admin → plain form with the link and readable drop-downs → link → selection → create (race, customize with face and hair, stats, location) → created and selected, with the figure wearing the choice → Play → splash → world → `/quit` → back. A non-admin landing cannot be driven without Discord, so `landing` is unit-tested and checked once in the browser by forcing `me.admin` false in page script.
- Fallback: with `web/data/ui/pregame` renamed, both admin and the forced non-admin get the plain form and the plain loading heading.

## Risks / Trade-offs

- [The `uiwin.js` merge is large] → resolve it against `main`'s tests first (`uiwin.test.mjs` on `main` must still pass), then the worktree's new cases.
- [`character.js` may have moved on since the worktree] → decision 4. If the figure cannot be made to work in reasonable time, the spec allows no preview ("No 3D preview"), but face and hair must still be sent.
- [Players lose the fast plain form] → `?plain=1` still opens it for anyone. It is just not the default.

## Migration Plan

Nothing to migrate: `/api/me` only adds fields, and the plain form remains. To roll back, delete `web/data/ui/pregame/` and everyone gets the plain form. After the port is committed on `main`, run `git worktree remove .claude/worktrees/original-pregame` and `git branch -D original-pregame`. The worktree's copied `server/data` goes with it.
