# Tasks

## 1. Plain form drop-downs

- [x] 1.1 Give `select` an opaque background and add `option` colours in `web/login.html` and the stock-brown equivalent in `web/stock.css` (design 6); verify in Chrome that the Character, Gender, Face and Hair colour lists open with readable options, with and without `body.stock`

## 2. Port the worktree onto main

- [x] 2.1 In `.claude/worktrees/original-pregame`, commit all work except `openspec/changes/original-pregame/` as one WIP commit on `original-pregame`; verify `git status` there is clean apart from that folder and `git show --stat` lists the 5 new Go files and 7 new web files
- [x] 2.2 On a branch from `main`, `git cherry-pick --no-commit <sha>` and resolve the conflicts, keeping `main`'s behaviour and adding the worktree's additions (design 1); verify `go build ./...`, `go test -short ./...` and every `web/*.test.mjs` pass, including `main`'s `uiwin.test.mjs` cases and the ported ones
- [x] 2.3 Run `go run ./cmd/uiconv -skin atlantis`; verify the pregame counts are reported with no failed textures, `web/data/ui/atlantis/layout.json` is byte-identical to before, and `text.json` has `NORS-WARR` "Norse Viking" and `NORS-WARR-1` "Mularn Village"
- [x] 2.4 Check docs/formats.md, docs/protocol.md and the README sections the worktree wrote against `main`'s current text, and merge them; verify the README recipe and the `/api/me` field list match the code

## 3. Server: what the screens draw

- [x] 3.1 Add `face` and `hair` to each character in `/api/me`, keep the ported fields, and document them in `docs/protocol.md` as additive; verify a gameserver test that creates a character with face 3 and hair 4 and reads them back with `race`, `class`, `eq` and each archetype's `base`, `defaultBuild` and `start`

## 4. Who lands where

- [x] 4.1 Add `landing({ me, hasPregame, plain })` to `web/pregamelogic.js` and use it in `web/login.js`: non-admins go to `pregame.html` (carrying `?msg=`), admins stay on the plain form with a "Stock character screens" link when the data exists (design 2); verify `pregamelogic.test.mjs` cases for admin, non-admin, `?plain=1` and no data
- [x] 4.2 Show a `?msg=` text in the stock `ok` window on `pregame.html`; verify in Chrome that `login.html?msg=test` with `me.admin` forced false in page script lands on the selection screen showing "test"

## 5. Creation with face and hair colour

- [x] 5.1 Insert `character_customize_basic` between creation and stats: face and hair-colour steppers on its labels and buttons, counts from `data/appearance.json` (6 and 10 without it), Reset to default, rotate and zoom on the figure, and a reset when race or gender changes (design 3); verify node tests for the counts, the reset and the stepping bounds, and in Chrome that a Kobold offers its own counts
- [x] 5.2 Draw the 3D figure with face and hair colour through `main`'s `character.js` path on selection and customize (design 4); verify in Chrome that stepping the face changes the figure, and that a forced model failure leaves the screens working
- [x] 5.3 Finish the location screen (the old 5.7): start town title, description and picture; Create posting `name`, `arch`, `female`, `face`, `hair` and `build`; on success the new character is selected; a refusal shows in the stock `ok` window; verify in Chrome that a character is created with the chosen look and stats (character sheet in game) and that a taken name shows the server's reason
- [x] 5.4 Disable Create on the selection screen at `characters.length >= max` with "account full" text; verify a node test, and in Chrome with an account forced to `max` 1

## 6. Integration

- [x] 6.1 Full run in Chrome on a test server at `localhost:8778` with a copy of `server/data`: admin login → plain form with link → selection → create (race, customize, stats, location) → selected with the right figure → Play → splash → world → `/quit` → back → delete with confirm; verify each step and that the 8777 server's `players.db` is untouched
- [x] 6.2 Fallback: with `web/data/ui/pregame` temporarily renamed, verify admin and forced non-admin both get the plain form with no stock link, create and play work, and the plain loading heading shows; then restore it
- [x] 6.3 Run `go test -short ./...`, every `web/*.test.mjs` and `openspec validate stock-character-screens`; verify all pass (all pass but one check in `web/interior.test.mjs`, "a line up from the head meets the roof", which fails the same way on `main` without this change)

## Workflow follow-up

- Commit on `main`, then `git worktree remove .claude/worktrees/original-pregame` and `git branch -D original-pregame` (design, Migration Plan).
- Add `stock-character-screens` to the open-changes line in CLAUDE.md while it is open, and to the archived list when archived.
- Restart the 8777 gameserver so players get the new `/api/me` fields.
- Follow-ups: palette pickers if the install has them (design 3), and the `charScreenMid.nif` scene.
