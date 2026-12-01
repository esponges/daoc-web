# Handoff: midgard-towns-ready (done, 2026-11-30)

All 16 tasks are done. 24 of 24 Midgard places are ready (the 22 towns and 2 lone bindstones). Read `findings.md` for what was measured.

## On another machine

Re-convert: `go run ./cmd/worldconv -only outdoor`, then `-only interiors`, and restart the server. The world store is unchanged.

## Left over, none of it blocking

- **Buildings are not checked.** "Ready" means each service can be walked to, not that every house, upper floor or platform in a town can be entered. No census does that.
- **Dungeons walk on their drawn geometry.** Their collision meshes are in the install and are likely what the game walks on, but in Cursed Tomb they part the way in from the way out. Finding what the meshes leave out there would let dungeons use them too.
- **The walker's radius (24) is this project's number**, set by Jordheim's doorways.
- **Doors do not exist.** They are left out of home lands and Jordheim; `frontiers-and-keeps` owns real ones.
- **`walkFlood`** (landings, `TestMidgardInteriorWays`) is coarse and gives false "cannot get there" results. The recorded landings depend on it. If landings are re-measured, move them to the finer walk (`world/townwalk.go`).
- **Flying creatures** (flag 32) stand at their imported height with nothing under them, which is right for them, but nothing animates them as flying.

## Practical notes for this repo

- Go is not on PATH: `export PATH=$PATH:~/goroot-dist/go/bin`.
- Write Go and JS with the editor tools. Shell heredocs and `node -e` scripts here turn `\n` into real newlines and broke builds twice. Re-read and fix with the editor when that happens.
- There's no `sqlite3` binary. A local query helper exists at `cmd/_q` (gitignored via `.git/info/exclude`): `go build -o $TMP/q.exe ./cmd/_q`, then `QDB=server/data/world.db $TMP/q.exe "SELECT ..."`.
- Extract install CSVs with `go run ./cmd/mpakls -grep csv -x <dir> "<install>/zones/zoneNNN/csvNNN.mpk"`. The install is at `C:\Program Files (x86)\Electronic Arts\Dark Age of Camelot`.
- Re-converting: `go run ./cmd/propconv -zone N`, or `go run ./cmd/worldconv -only outdoor`, which is long. Interiors took about 8 minutes with `-only interiors`. After converting, the gameserver must be rebuilt and restarted (`go build -o <tmp>/gameserver.exe ./cmd/gameserver`, run it from the repo root; it serves http://localhost:8777).
- There is no Python either; edit with the editor tools.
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

