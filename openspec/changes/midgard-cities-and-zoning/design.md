# Design

## Context

See proposal.md for why. What we measured on 2026-11-29 decides the approach:

- **The install fit is too coarse.** `internal/interior/fit.go` searches for an origin that puts the `ZONEJUMP.csv` box centres and `lights.csv` lights within one 128-unit cell of geometry. The box centres sit mid-air (boxes run from 8000 to 8256), and lights stand off walls, so the score is flat over a few hundred units. For Jordheim, the fit's origin (23436, 23997, 8111) holds 0 of the 10 gate boxes' bottoms on a floor.
- **The world store pins it down.** The world store's 200 Jordheim spawns and 4 arrivals mostly stand on the street. A search over the 8 axis symmetries and a ±1500-unit grid finds one sharp winner. It is the identity orientation (the install fit's orientation is right), and with a shift of about (+365, −190, −115) it stands 190 of 204 points. The next best orientation stands 114.
- **Height alone is not enough.** Lowering Jordheim 110 without moving it sideways still leaves three of four arrivals over holes.
- **The install's gate boxes agree on height** (−110 to −120) but say nothing about the ground position: their bottoms lie on broad street floors.
- **Every interior measured is off, each by its own amount**, by 100–550 units: Spindelhalla 13→403 of 433, Trollheim 11→511 of 1,087, Varulvhamn 8→351, Nisse's Lair 10→174, Iarnvidiur's Lair 13→365, Tuscaran Glacier 3→246. There is no shared offset to correct once.
- **Prototype code is in the working tree**, uncommitted: `internal/server/world/align.go` and `align_test.go`, `cmd/interiorconv/align.go` (the `-align` and `-world` flags), `jordheim_test.go`, `clerkBinds` in `bind.go`, and `NotClassicStock` with its use in `npc.go` and `shop.go`. Jordheim's output on disk is aligned. Backups of the other interiors' JSON were not taken: re-running `worldconv -only interiors` rebuilds them.

## Goals / Non-Goals

**Goals:** every Midgard interior's creatures and arrivals stand on its floors; Jordheim playable end to end; a census that says, per Midgard town, whether it is ready and why not.

**Non-Goals:** fixing holes inside a block's own geometry. Changing the install fit itself. Albion's and Hibernia's towns: their interiors are aligned by the same pass, but their towns are not checked.

## Decisions

1. **Align to the world store after the install fit, as a separate step on the written output.** The shift is a translation of every instance, so moving `props.json` instances, `zone.json` origin and bounds is exact and cheap. Running it alone (`-align`) means a re-import doesn't need a re-conversion.
   *Alternatives:* make the install fit finer. Rejected: the install's points don't constrain the ground position (measured). Shift at server load time. Rejected: the viewer would draw a different place from the one the server walks.
2. **Score by feet on a floor, within 25 units.** Search coarsely over ±800 on the ground (step 50) and ±400 in height (step 40), all together, then finely (10 and 5), and take the middle of the ties. Searching height first at zero ground shift failed the synthetic test, where nothing stands on a floor until the ground shift is right. Cost: about 22k evaluations per zone over the binned floors, a few seconds for Trollheim's 1,087 points.
3. **Accept a shift only when it gains at least max(5, points/10).** This makes the pass idempotent (a second run finds about 0 and leaves the output alone) and stops a sparse zone (Darkspire, Demonic Prison with one spawn) from being moved on noise. The manifest keeps the cumulative shift plus before and after counts, for the panel and the census.
4. **The world store is the authority over the install for where things stand.** Its positions come from the live game, where creatures stood on the real geometry. The entrances and lights move with the geometry. The install fit placed them on it together, so they agree with the geometry and not with the world store. Measured: after a geometry-only shift, the viewer's start from Spindelhalla's entrance box stood on top of the entrance hall's roof (1 of 69 points around it had a roof overhead).
5. **Clerk bind points are added at catalog load, not at import.** Friends' existing stores get them with no re-import. The rule is general: any zone with a `RoyalTreasuryClerk` and no bind point. It is marked provisional because no source places the stones.
6. **Not-classic stock is keyed by stock list.** These shops are plain `GameMerchant` by class, so the class-type list cannot see them. The kind is decided once, when the NPC is built (`npcKind`, then the stock list). The answer reuses the not-classic line. The parity census adds the lists to its not-classic section.
7. **Towns are found from the data, not a hand list.** Bind points of realm 2 plus clusters of service NPCs (5 or more within 2,000 units) in Midgard regions 100, 101 and 151, merged when within 2,000. Each town is checked on these points: bind (nearest bind within its radius), services on a floor (outdoors: terrain or scenery floor within 60; indoors: interior floor within reach), no not-classic shop open, and ways in (for interiors: every arrival lands and runs 600). It lives in `cmd/parity` and a real-data Go test, so the README number comes from a tool.
8. **Real-data tests skip without data and fail on stale output.** `jordheim_test.go` and the new interior arrival test skip when the store or the conversion is absent. They fail when the conversion is not aligned, and the failure message names the fix (`interiorconv -align -zone N`).

## Risks / Trade-offs

- [A shift that stands most spawns can still be wrong for a dungeon whose spawns cluster on one level] → The census also checks that every arrival runs 600 into the zone. A zone that gains less than half its points is reported, not hidden.
- [Holes inside a block remain (the Jordheim street map shows a few)] → The town check names any service NPC left with no floor within reach. Holes are a follow-up for `interior-layout`, not this change.
- [Bindstone Clerk position is a guess at the stone] → Provisional status, and the bind radius of 750 covers the plaza around it.
- [Re-import changes spawns, so alignment drifts] → The alignment is idempotent. `worldconv` re-runs it, and the README's first-run recipe orders `dbimport` before the interiors.

## Migration Plan

1. Land the code. Then, once per install: `go run ./cmd/dbimport` (if not done), then `go run ./cmd/worldconv -only interiors` (or `go run ./cmd/interiorconv -align -zone N` per interior). Restart the gameserver.
2. Rollback: re-run `interiorconv -zone N` without a world store (`-world ""`) to get the install fit back. The bind and shop changes revert with the code.

## Open Questions

- Which Shrouded Isles zones count as Midgard towns for the census (Aegirhamn is certain)? The data-driven list will answer it. It does not change the approach.
