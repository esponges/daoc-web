# Handoff: midgard-towns-ready (in progress, 2026-11-30)

12 of 16 tasks are done and committed. The change is **not** archived: 4.2, 4.3, 7.1 and 7.2 are open. Read `findings.md` first.

## State

- `go run ./cmd/parity`: 22 of 24 Midgard places ready (22 towns and 2 lone bindstones). Not ready: Jordheim (10 services) and Aegirhamn (3).
- `TestMidgardTownsReady` passes with those two in `knownUnready`. It takes about 6 minutes and is skipped with `-short`; run it with `-timeout 20m`.
- Every converted outdoor zone's props were re-converted on 2026-11-30. On another machine: `go run ./cmd/worldconv -only outdoor`.

## Left to do

1. **7.1 Jordheim.** The way up to the floors at z 8000 and 8220. One traced path: from the gate side, a rise of 206 between (26100, 27371, 8017) and (26049, 27371, 8223). It is under a thatched roof, so look from inside. Check first whether `interiorconv` skips a stair piece.
2. **7.2 Aegirhamn.** Services near (41863, 43930), (42496, 43814) and on the deck at (42992, 43388). The first two are at deck height 3490-3510.
3. Then 4.2 and 4.3: drop `knownUnready`, re-run parity, update the README's "Midgard's towns", archive.

## Worth knowing

- `walkFlood` (landings, interiors) is coarse: four ways, one place per 50 units whatever the storey. Do not trust a "cannot get there" from it; use `townReach` (`world/townwalk.go`). The recorded landings depend on `walkFlood`, so it was left alone. If landings are ever re-measured, consider moving them to the finer walk.
- Probing an interior: the walk is slow (an unreachable target floods the whole city, about 4 minutes).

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
- Real-data tests skip without `server/data/world.db` or `web/data`. `TestMidgardTownsReady` takes about 6 minutes (skipped with `-short`), and `TestMidgardInteriorWays` about 40 s.
- Another session works in this repo too (it committed `stock-character-screens`). Stage only this change's files when committing. The user's standing preference (memory): don't ask permission between steps, verify yourself, commit with the attribution lines, keep going.
- The parity README's rules line is checked by `TestReadmeAgreesWithBaseline`. If another session adds rules, update `README.md`'s "Rules" row after re-running `go run ./cmd/parity`.

