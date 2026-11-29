# Tasks

## 1. Alignment to the world store

- [x] 1.1 Review and adopt `internal/server/world/align.go` (AlignInterior, Worth, the coarse joint search and fine tie-middle) and `align_test.go`. Verify: `go test ./internal/server/world -run TestAlignInterior` passes, both the synthetic shift and the already-good fit.
- [x] 1.2 Adopt `cmd/interiorconv/align.go` and the `-world`/`-align` flags. Make `-world ""` skip alignment. Verify: `interiorconv -align -zone 120` reports "left as it is" on the aligned Jordheim, and `zone.json` keeps `aligned.shift` ≈ (365, −190, −115), 190 of 204.
- [x] 1.3 Make `cmd/worldconv` pass the world store to `interiorconv` and print each interior's before and after counts in its summary. Verify: `go run ./cmd/worldconv -only interiors` lists every interior with its counts.
- [x] 1.4 Run the alignment over every converted interior. Verify: each Midgard interior stands at least half its world points on a floor, or is listed with its count in the change's findings (Spindelhalla ≥ 380, Trollheim ≥ 450 expected from the probe).

## 2. Ways in and out of the interiors

- [x] 2.0a Indoors, let a player step off a ledge onto a floor up to 1,000 below and fall (falling damage applies). Voids and deeper drops stay solid. Creatures keep the 110 limit. Change the server (`Interior.Slide`, plus a creature slide) and the client (`ledgeMover` in `web/collision.js`) together. Verify: a world test where a player runs off a 300-unit ledge and lands, a creature stops at it, and a void still blocks; the shared collision vectors and `node web/*.test.mjs` pass.
- [x] 2.0b Weight arrivals ten to one against spawns in the alignment score (`AlignInterior` takes arrivals apart from spawns, and `interiorconv` passes them so), then re-run `worldconv -only interiors`. Verify: an `align_test` case where the weight moves the shift onto the arrival, and the findings table updated.
- [x] 2.0c When a zone starts, move an interior exit whose trigger has no floor within reach onto the nearest floor (`Interior.Settle`), and log it. Arrivals over a missing piece are set on the nearest floor at join (`Interior.Settle`, done during the pause). Verify: a world test on Trollheim where the arrival from the Gripklosa Mountains and the moved exit are on the same floor, within walking reach of each other.
- [x] 2.1 Generalise `jordheim_test.go` into a real-data test over every converted Midgard interior. Each arrival must stand on a floor (settled where the layout leaves its piece out, as listed). A walker, flooding over the floor and stepping off ledges as a player does, must reach 600 units into the interior. Each way out must stand within reach of the floor and lead to a converted zone. It skips without data, and an unaligned zone fails with the `interiorconv -align -zone N` hint. Verify: `go test ./internal/server/world -run TestMidgardInteriorWays` passes.
- [x] 2.2 For each arrival out of an interior into an outdoor zone, check that the arrival stands on the terrain or a scenery floor within 60. Verify: the same test passes for the outdoor side (East Svealand and Vale of Mularn gates of Jordheim at least).
- [x] 2.3 Make the server set an interior spawn on the floor nearest its imported height, within 60 above or below, instead of the floor below a step over it. A spawn with no such floor keeps its height. Add a real-data test per Midgard interior: the share of spawns within 60 of their height (at least 90 percent for the dungeons the probe measured, otherwise listed), and a 60-second roam of every creature that never changes storey or ends inside a wall. Verify: `go test ./internal/server/world -run TestMidgardInteriorCreatures` passes, and the parity report lists the spawns with no floor per interior.
- [x] 2.4 Walk into Jordheim in the browser from East Svealand and from the Vale of Mularn, then out again. Verify: a screenshot of the arrival on the street, and the client loads the outdoor zone on the way out.

## 3. Binding in the capitals

- [x] 3.1 Adopt `clerkBinds` in `internal/server/world/bind.go` and its call in the catalog load. Add a unit test on a small store: a clerk zone with no bind gets one, and a zone that has its own keeps only its own. Verify: `go test ./internal/server/world -run TestClerkBind`.
- [x] 3.2 In the browser, `/bind` beside Jordheim's Bindstone Clerk, die, release. Verify: the character returns to Jordheim.

## 4. Later servers' shops

- [x] 4.1 Adopt `importer.NotClassicStock` (with `OrbsHiberniaWeapons` and `OrbsRespec`) and `NotClassicFor`, the kind override in `npc.go` and the line in `shop.go`. Verify: a unit test where a spawn with list `OrbsMidgardWeapons` is `KindNotClassic` and an `interact` answers with the reason and no `shop` message.
- [x] 4.2 Count the not-classic stock lists in `cmd/parity`'s not-classic section. Verify: `go run ./cmd/parity` lists the orb, World and launch-reward lists with their uses.

## 5. Town census

- [x] 5.1 Add the town finder (Midgard bind points plus clusters of 5 or more service NPCs within 2,000, merged within 2,000, named by zone and NPC guild words) to `cmd/parity` or a shared package. Verify: on the real store it lists Jordheim, and every Midgard bind point belongs to a town.
- [x] 5.2 Check each town (binding, services on a floor within reach, no not-classic shop open, ways in) and report ready or not ready with reasons, in the parity report. Verify: `go run ./cmd/parity` prints the town table, and Jordheim is ready.
- [x] 5.3 Add a real-data Go test that fails when a Midgard town is not ready, naming the reason. Verify: `go test ./internal/server/world -run TestMidgardTownsReady` passes (it lives beside the town finder in the world package), or each failing town is fixed or recorded as a known limitation in the README.

## 6. Viewer, docs and finish

- [x] 6.1 Show the alignment on the developer panel's align line in `web/interior.js` ("aligned by (dx, dy, dz): N of P world points on a floor (was M)", or "not aligned to the world"). Verify: `/?zone=120` in the browser shows it, and the node tests pass.
- [x] 6.2 Update the README: interiors are aligned to the world store, the first-run order (`dbimport` before interiors), lights moving with the geometry, how many Midgard towns are ready, and the provisional clerk bind points. Update `docs/formats.md` "Cities and dungeons" with the alignment measurement. Verify: both read correctly against the code.
- [x] 6.3 Run the full checks: `go test -short ./...`, `for t in web/*.test.mjs; do node $t; done`, `openspec validate midgard-cities-and-zoning`. Restart the gameserver. Verify: all green, and the server log shows Jordheim starting with its spawns when entered.

## Workflow follow-up

- Archive with `/opsx:archive` once the tasks are done, syncing `town-readiness` and the deltas into `openspec/specs/`.
- Update CLAUDE.md's "Open now" list when the change is archived.
