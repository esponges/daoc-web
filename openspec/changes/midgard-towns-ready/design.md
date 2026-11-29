# Design

## Context

See `proposal.md` for the nine towns and what was measured. The current state that matters:

- **Placement.** `propconv` places each fixture from `FIXTURES.CSV` as an instance `{m, p, yaw, s, axis}`. The model is baked from the NIF as it is (`internal/scenery`, no mirroring), and a fixture with the Ground flag and Z = 0 gets its height from the terrain (`zone.PlaceOnGround`). Instances cannot mirror: `instancePoint` in `web/props.js` and `instance.place` in `world/collision.go` rotate, scale and translate only.
- **Zone-space pieces.** The pieces in question are fixtures at (0, 0, 0) with Ground = 0 and heading 0. Their geometry lies tens of thousands of units from the model origin, and its y is the negation of zone y while x already agrees: Aegirhamn's x runs 35,752–50,956, its y −48,421 to −41,574, and its NPCs stand at (45,801, 44,778). Pieces like this were found in zones 54, 55, 56, 151, 152, 153, 155, 182, 184 and 185.
- **Collision.** It comes from each model's "collidee" branches (`isHull` in `scenery.go`), written to `collision.bin` in model space and placed with the instance on the server. A hull's upward faces are floors (`Terrain.SetFloors`).
- **The border keep.** `n-borderkeep1.nif` has `door001` and `door002` nodes, each holding `nopick gateL`, `gateR` and `portcullis1`, with "collidee" children. These are the gate leaves, closed.
- **Bindstones.** The install's scenery names its bindstones "Bindstone" (`N_bindst1.nif`) or `m06_bindstone`. In Midgard every one lies within 70 units of a community bind row, except (12179, 16749) in zone 100 and (40312, 21128) in zone 101.
- **Town checks.** `MidgardTowns` (`internal/server/world/towns.go`) checks services by imported height against the ground (more than 100 away fails) and requires a bind point in every town. `knownUnready` in `towns_test.go` lists the nine.

## Goals / Non-Goals

**Goals:** Aegirhamn, Knarr, Delling Crater and the Trollheim Entrance stand where the game has them, with collision; Svasud Faste and Gna Faste can be walked out of; all 22 Midgard towns pass the census with no exception list.

**Non-Goals:** opening and closing doors; frontier keeps; re-checking the other realms' towns, though their zone-space pieces are fixed by the same code.

## Decisions

1. **Zone-space pieces are baked mirrored.** A fixture is treated as zone-space when its X and Y are 0 and its model's visual bounding box lies more than 8,192 units from the model origin. Such a model is baked a second time as a mirrored copy (y negated, triangle winding reversed, normals' y negated, as `interiorconv`'s `mirror()` does for x). The fixture is an instance of that copy at (0, 0, 0) with no ground snap. Its hull is mirrored the same way in `collision.bin`.
   - *Why not an instance mirror flag:* that would need a change to the instance format, the shader, `instancePoint`, the collision `place` and the protocol for remote props. A baked copy touches only the converter.
   - *Why the bounding-box test:* a few ordinary fixtures could sit at (0, 0) by accident, and the 8,192 rule keeps them out. All the pieces found so far lie more than 15,000 units out.
2. **Door nodes are dropped in home-realm zones.** `ConvertModel` takes an option to skip any subtree whose node name matches `^door\d+$`, for both the visible mesh and the hull. `propconv` sets it when the zone's region is a home region (Midgard 100 and 151; Albion and Hibernia's home regions by the zone table's realm), and leaves it off in frontier regions. An open gateway is the 1.65 experience of a home border keep for its own realm. Enemies never reach a home keep, so open-for-everyone is indistinguishable there.
   - *Alternative:* draw the gates swung open. Rejected: there is no open pose in the NIF, and nobody has checked what the game does.
3. **Bind points from the install.** At catalog load, after `clerkBinds`, `sceneryBinds` reads each converted outdoor zone's `props.json`. For each instance of a model named like `bindstone` (case-insensitive), with no bind row within 750 units, it adds a bind point (radius 750, realm from the zone's realm). This is read from `web/data`, which the world already gets as `WebData`, and is skipped when that is absent. *Alternative:* add the rows in `dbimport`. Rejected: that only reaches the world store, and needs a re-import.
4. **A town needs a bind point only where the game has a stone.** The check looks for a scenery bindstone within 2,000 units of the town's points (or a clerk, for a city). With none, "no bind point" is not a reason.
5. **Services are checked where the server puts them.** For each service NPC, the check takes its placement as the server does: `FloorNearest` indoors, and `GroundAt(x, y, z)` outdoors, which, with Aegirhamn's floors present, finds the deck. It then floods the walkable ground from the town's bind point, or first service (`walkFlood`, up to 12,000 cells), and requires each service within 200 of a reached place. This replaces the "more than 100 from the imported height" test, which failed Mularn's stable master although the server sets him on the ground. The report counts NPCs and does not name them.
6. **Handedness of ordinary fixtures is measured, not assumed.** Zone-space pieces show that NIF y is the negation of zone y. An ordinary fixture is placed with its heading, so a mirror could be absorbed by the heading for symmetric models, or could have gone unnoticed for asymmetric ones. The implementation measures it: in towns with upper floors (Aegirhamn after the fix, Mularn, Jordheim excluded), count the spawns standing within 25 of a hull floor with the current placement, and with each model mirrored. Ordinary fixtures change in this change only if mirroring clearly wins (more than 1.5 times as many). Otherwise the finding is recorded. See open point 1.

## Risks / Trade-offs

- [The 8,192 test misses a zone-space piece that sits near its origin] → The spawn-height census per zone (spawns more than 150 above the ground) shows any place still missing, and the change records it for every converted zone, not only Midgard's.
- [Dropping door nodes removes gates people expect to see closed] → Only in home realms; the change is provisional, and `frontiers-and-keeps` owns real doors.
- [A mirrored second bake doubles a big model's vertices] → Only for the zone-space pieces, a few dozen models in all. Their originals are no longer instanced, and the converter does not bake an unused model.
- [Mularn's stable master still fails] → Then the flood says why: inside a building's hull, or not reachable. The fix is narrowed to that NPC's case, and recorded.

## Migration Plan

Re-convert the outdoor zones: `go run ./cmd/worldconv -only outdoor`, or `propconv -zone N` for 54, 55, 56, 151, 152, 153, 155, 182, 184, 185 and every zone with a border keep (100, 101, 103, 105, 111 at least). Restart the server. No world store change. Rollback: revert the code and re-convert.

## Open Questions

1. Are ordinary fixtures mirrored? Measured during implementation (decision 6). The decision rule is set here, so whichever way it comes out does not change the tasks.
