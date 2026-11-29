# Handoff: midgard-towns-ready (planned 2026-11-29, not started)

Read this first, then `proposal.md`, `design.md` and `tasks.md`. Start with `/opsx:apply midgard-towns-ready`. Nothing in the tasks is done. No code was changed in planning; the probes used were deleted.

## Where things stand

- The change before this one, `openspec/changes/archive/2026-11-29-midgard-cities-and-zoning/`, is archived and committed (`292d22b`, `14276af`). Its `handoff.md` and `findings.md` explain the interior alignment, landings, indoor falling, the clerk binds and the town census this change builds on.
- The town census is `world.MidgardTowns` in `internal/server/world/towns.go`, and the test is `TestMidgardTownsReady` in `towns_test.go`. `knownUnready` there lists the 9 towns this change must fix: Mularn, Fort Veldon, Audliten, the East Svealand hamlet (4418, 52770), Nalliten, Gna Faste, Svasud Faste, Aegir's Landing (Aegirhamn) and Knarr. The parity report, `docs/parity/README.md` section "Towns", shows the same 13 of 22.

## What planning found (the evidence behind the design)

1. **Zone-space fixtures.** These are fixtures at X = Y = 0 with Ground = 0 and heading 0, whose model geometry is authored in zone space with y negated. `NAegirhamn01`–`03` (zone 151 `FIXTURES.CSV` rows 1053–1055, NIF #403, #422, #423) have a model bounding box with x 35,752–50,956 and y −48,421 to −41,574, while the townspeople stand at (45,801, 44,778, 3,866). Every zone with instances at (0, 0), found by scanning `web/data/zone*/props/props.json`:
   - 54: `caersidi`, `CaerSidiBridge`
   - 55: `GWYDCLIFF1`–`6` and others, 14 in all
   - 56: `ogrestrnghldquad1`–`4`
   - 151: `aegcliffpiece*` and `NAegirhamn01`–`03`, 11
   - 152: `Iss1`, `Iss2`, `Trollheim Entrance`
   - 153: `delling01` and on, 9
   - 155: `knarrpiece*`, 11
   - 182: `Building - Fomor Entrance 1`–`4`
   - 184: `cothpiece*`, 15
   - 185: `HibDungeonEnt`

   Spawns more than 150 above the terrain: zone 151 has 121 of 941, 153 has 166 of 1,054, 155 has 81 of 1,410 and 152 has 45; mainland zones have under 25.
2. **Placement code.** `propconv` bakes models from the NIF unmirrored (`internal/scenery`). Instances only rotate, scale and translate: `instancePoint` in `web/props.js` and `instance.place` in `world/collision.go`. Ground snap is `zone.PlaceOnGround` / `Fixture.OnGround` in `internal/zone/zone.go`, and hulls come from "collidee" branches (`isHull` in `scenery.go`). `interiorconv`'s `mirror()` in `cmd/interiorconv/main.go` is a model for mirroring a baked model: flip one axis, reverse the winding, fix the normals.
3. **Border keep.** `zones/Nifs/N-borderkeep1.npk` holds `N-borderkeep1.NIF`. Run `go run ./cmd/mpakls -x <dir> <npk>`, then `go run ./cmd/nifdump -tree 6 <nif>`: it shows `door001` and `door002`, each with `nopick gateL`, `gateR` and `portcullis1`, and "collidee" children. Svasud Faste: zone 111 bindstone at (44260, 62050), "Border Keep" fixture at (45312, 63328). Gna Faste is in zone 105, around (33703, 36324).
4. **Bindstones in the scenery.** These are model names "Bindstone" (`N_bindst1.nif`) and `m06_bindstone`. All are within 70 of a community bind row, except zone 100 (12179, 16749) and zone 101 (40312, 21128). Audliten (10006, 23171), Nalliten (49836, 34688), Fort Veldon (46417, 6315), Gna Faste and the East Svealand hamlet have none.
5. **Mularn's stable master** stands in the data at (50074, 50167, 4688); the heightmap there is 4894.
6. **Open question** (design decision 6, task 5.1): zone-space pieces imply NIF y is the negation of zone y, so ordinary fixtures may be mirrored too. Measure before changing anything, using the rule written in the design.

## Practical notes for this repo

- Go is not on PATH: `export PATH=$PATH:~/goroot-dist/go/bin`.
- Write Go and JS with the editor tools. Shell heredocs and `node -e` scripts here turn `\n` into real newlines and broke builds twice. Re-read and fix with the editor when that happens.
- There's no `sqlite3` binary. A local query helper exists at `cmd/_q` (gitignored via `.git/info/exclude`): `go build -o $TMP/q.exe ./cmd/_q`, then `QDB=server/data/world.db $TMP/q.exe "SELECT ..."`.
- Extract install CSVs with `go run ./cmd/mpakls -grep csv -x <dir> "<install>/zones/zoneNNN/csvNNN.mpk"`. The install is at `C:\Program Files (x86)\Electronic Arts\Dark Age of Camelot`.
- Re-converting: `go run ./cmd/propconv -zone N`, or `go run ./cmd/worldconv -only outdoor`, which is long. Interiors took about 8 minutes with `-only interiors`. After converting, the gameserver must be rebuilt and restarted (`go build -o <tmp>/gameserver.exe ./cmd/gameserver`, run it from the repo root; it serves http://localhost:8777).
- **Browser checks:**
  - **Login:** the Chrome tab is logged in as the local admin account.
  - **Test character:** Gatetest (id 9, Norseman Berserker) is a throwaway; use it, not the user's characters.
  - **Page:** play at `/?play=9`.
  - **Scripting:** `globalThis.daoc.net` gives `gm('tp x y [z]')`, `gm('goto <zone>')`, `chat('say', '/bind')` and `release()`; `daoc.player` holds the position.
  - **Held keys:** the viewer drops them on blur, so re-send `keydown` every 40 ms while holding (see the `hold()` pattern in the previous change's session). Yaw: forward is (sin yaw, −cos yaw), so east is π/2.
  - **Viewer:** `/?zone=N`, with `daoc.warp(cx, cy)` and `daoc.goto(cx, cy, above)` in cells of 256 units.
- Real-data tests skip without `server/data/world.db` or `web/data`. `TestMidgardTownsReady` takes about 40 s, and `TestMidgardInteriorWays` about 40 s.
- Another session works in this repo too (it committed `stock-character-screens`). Stage only this change's files when committing. The user's standing preference (memory): don't ask permission between steps, verify yourself, commit with the attribution lines, keep going.
- The parity README's rules line is checked by `TestReadmeAgreesWithBaseline`. If another session adds rules, update `README.md`'s "Rules" row after re-running `go run ./cmd/parity`.

## Done means

All 22 Midgard towns are ready in `go run ./cmd/parity`, with `knownUnready` removed. Aegirhamn, Knarr and Delling Crater are seen standing in the viewer. A `/bind` at the East Svealand scenery bindstone works. The tasks are checked off, the README and `docs/formats.md` are updated, and the change is archived with a handoff of what's left.
