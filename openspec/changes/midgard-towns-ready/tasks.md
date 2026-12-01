# Tasks

## 1. Zone-space pieces

- [x] 1.1 In `internal/scenery`, add a mirrored bake: y negated, winding reversed, the normal's y negated, the hull mirrored the same way. Give it a unit test on a small asymmetric triangle set. Verify: `go test ./internal/scenery` passes, and a mirrored triangle faces the same way up.
- [x] 1.2 In `cmd/propconv`, find zone-space fixtures (X = Y = 0 and a model bounding box more than 8,192 from its origin). Place each as an instance of the mirrored copy at (0, 0, 0) with no ground snap, and leave the unmirrored model unbaked when nothing else uses it. Print how many were found. Verify: `propconv -zone 151` reports the 11 pieces, and `props.json` puts `NAegirhamn01`'s geometry at y 41,574–48,421.
- [x] 1.3 Re-convert zones 54, 55, 56, 151, 152, 153, 155, 182, 184 and 185, and add a census measure to the change's findings: the share of spawns more than 150 above the ground, before and after. Verify: under 3% in 151, 153 and 155 (from 13%, 16% and 6%), and the Trollheim Entrance stands under Trollheim's way out in 152.
  - Done. The 3% holds for walking spawns (0.4, 0.5 and 1.5%); the rest are flying creatures (findings.md).
- [x] 1.4 Look at Aegirhamn, Knarr and Delling Crater in the viewer (`/?zone=151` and so on). Verify: screenshots show the buildings standing on the terrain, not floating, sunk or mirrored against the terrain's roads.

## 2. Border keep gates

- [x] 2.1 Give `ConvertModel` an option that skips `^door\d+$` subtrees, visible and hull alike, and have `propconv` set it in home-realm regions (from the zone table's region and realm). Verify: a unit test over a NIF node tree with a door node, and `propconv -zone 111` reports the keep's door meshes skipped.
- [x] 2.2 Re-convert the Midgard zones with border keeps (100, 101, 103, 105, 111, and whichever more the census shows). Verify: a real-data world test where a walker from Svasud Faste's bindstone in zone 111 gets more than 600 units out, and likewise from Gna Faste's merchants in zone 105.
  - Done for Svasud Faste, which also needed a boxed-in player to be stood clear (findings.md). Gna Faste has no keep and was never sealed.

## 3. Bind points from the install

- [x] 3.1 Add `sceneryBinds` at catalog load (after `clerkBinds`, when the web data is present): every `bindstone` instance with no bind row within 750 becomes a bind point of the zone's realm. Verify: a unit test on a tiny `props.json` and a bind list, and on the real data the two Midgard additions at (12179, 16749) in zone 100 and (40312, 21128) in zone 101.
- [x] 3.2 In the browser, `/bind` at the East Svealand scenery bindstone. Verify: "You are bound here."

## 4. Town checks

- [x] 4.1 In `towns.go`, require a bind point only where a scenery bindstone (or, for a city, a clerk) lies within 2,000 of the town's points. Verify: Audliten, Nalliten, Fort Veldon, Gna Faste and the East Svealand hamlet no longer fail on "no bind point".
- [x] 4.2 Check services where the server places them, against a flood from the town's bind point or first service (up to 12,000 cells), each within 200 of a reached place; count, don't name. Verify: Aegirhamn's 38 and Knarr's 2 pass after task 1, and Mularn's stable master passes, or is recorded with what blocks him.
  - Done, with a finer walk than planned and no 12,000-place cap (findings.md).
- [x] 4.3 Drop `knownUnready` from `towns_test.go`: every Midgard town must be ready. Verify: `go test ./internal/server/world -run TestMidgardTownsReady` passes, with 22 of 22.
  - Done: 24 of 24 places pass, and the list is gone.

## 5. Handedness of ordinary fixtures

- [x] 5.1 Measure as design decision 6 says: spawns within 25 of a hull floor, with the current placement against each model mirrored, in Aegirhamn, Mularn and two more towns with upper floors. Record it in the change's findings. Verify: the numbers are in `findings.md`, and if mirroring wins by more than 1.5 times, a follow-up task is added here and done before archiving.

## 6. Report and finish

- [x] 6.1 Re-run `go run ./cmd/parity`, and update the README ("Midgard's towns": 22 of 22; the paragraphs on Aegirhamn and Svasud Faste) and `docs/formats.md` (zone-space fixtures, home-realm doors). Verify: `TestReadmeAgreesWithBaseline` and the parity tests pass, and the README matches the report.
- [x] 6.2 Run the full checks: `go test -short ./...`, `for t in web/*.test.mjs; do node $t; done`, `openspec validate midgard-towns-ready --strict`. Restart the server. Verify: all green, and the gameserver log shows Aegir's Landing starting with its spawns when entered.

## 7. Left to do (added during implementation, 2026-11-30)

See `findings.md`. 4.2 and 4.3 wait on these.

- [x] 7.1 Jordheim: 10 services stand on floors at z 8000 and 8220 that can be walked down from and not up to (a rise of 206 on one traced path). Find what the way up is (a stair piece the converter leaves out or collides wrongly, or a lift or teleport) and make it walkable. Verify: no Jordheim service is out of reach.
  - Done. No stair was missing: the doorways were shut by curtains, trim and a closed door, and were narrower than the walker (findings.md, "Jordheim").
- [x] 7.2 Aegirhamn: 3 services are out of reach. Find what stands between them and the town. Verify: none is.
  - Done. Nothing stood in the way: the census ran out of places before it got there (findings.md, "Aegirhamn").

## Workflow follow-up

- Archive with `/opsx:archive` once the tasks are done. Update the `handoff.md` of `2026-11-29-midgard-cities-and-zoning`'s pending list, or add a handoff for this change.
