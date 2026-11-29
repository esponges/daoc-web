# Proposal

## Why

The town census (`midgard-cities-and-zoning`, archived 2026-11-29) finds 22 Midgard towns and calls 9 not ready. Looking into them on 2026-11-29 turned up three real conversion faults and one rule that is too strict:

- **Zone-space scenery is drawn outside its zone.** Some fixtures stand at (0, 0) and carry whole pieces of a place authored in zone coordinates: Aegirhamn (`NAegirhamn01`–`03`), Knarr's pieces, all of Delling Crater, the Gripklosa Mountains' "Trollheim Entrance", and pieces in seven other zones. Their vertices have y negated (Aegirhamn's run from −48,421 to −41,574 while its townspeople stand at y ≈ 44,000), so placed as-is they are drawn and collided outside the zone. Aegirhamn's 38 townspeople and Knarr's 2 stand on structures that are not there. Aegir's Landing has 121 spawns more than 150 above the terrain, Delling Crater 166 and Munin Sound 81, against fewer than 25 in a mainland zone. Trollheim's way out arrives 545 above the ground.
- **Border keep gates are walls.** Svasud Faste's bindstone and portal stand inside a border keep (`n-borderkeep1.nif`). That NIF's `door001` and `door002` nodes (gate leaves and a portcullis) each carry collision meshes, so the keep is sealed, and Gna Faste the same way.
- **The rule asked for a bindstone the game never placed.** The install's own scenery places a "Bindstone" model wherever the community data has a bind row, and places none at Audliten, Nalliten, Fort Veldon, Gna Faste or the East Svealand hamlet. Those places have no bindstone in the game, so "no bind point" there is right, not a defect. The install does place two bindstones that the community data lacks, one in the Vale of Mularn and one in East Svealand.
- **Mularn's stable master** stands 206 units below the heightmap in the data. The server sets him on the ground, so whether a player can reach him is what should be checked, not his imported height.

## What Changes

- `propconv` places zone-space fixtures (a fixture at X = Y = 0 whose model lies in zone space) by their own coordinates, with y negated. This fixes Aegirhamn, Knarr, Delling Crater, the Trollheim Entrance, and the other realms' pieces of the same kind. Their hulls and floors become collision like any other.
- In home-realm border keeps the gates stand open: the door nodes' meshes are neither drawn nor collided. Keep doors that open and close belong to `frontiers-and-keeps`.
- Bind points are added where the install places a bindstone and the community data has no bind row within 750 units. Their source is the install's own placement.
- The town census requires a bind point only where the install places a bindstone in or beside the town. It checks services where the server places them, as reachable from the town's walkable ground.
- With these fixes all 22 Midgard towns are ready. The census test's list of known exceptions goes away, and the README and parity report say 22 of 22.

## Capabilities

### New Capabilities
- (none)

### Modified Capabilities
- `town-readiness`: binding is required where the game places a bindstone; services are checked where the server places them, from the town's walkable ground; the not-ready report counts NPCs rather than naming them.
- `zone-fidelity`: zone-space fixtures are placed in zone coordinates; home-realm border keep gates stand open.
- `starting-zone-safety`: bind points come from the install's bindstones where the community data has none.

## Impact

- **Code:** `cmd/propconv` and `internal/scenery` (fixture placement, door nodes, collision), `internal/server/world` (bind points from the install, the town checks, `towns_test.go`), `cmd/parity`.
- **Data:** every outdoor zone with zone-space fixtures or border keeps must be re-converted with `worldconv -only outdoor` or `propconv -zone N`. The zones known so far are 54, 55, 56, 151, 152, 153, 155, 182, 184 and 185, plus those with border keeps. The world store is unchanged.
- **Side effects, measured:** Delling Crater's and the Gripklosa Mountains' creatures should stand on their crater and entrance. Trollheim's way out should stop arriving in mid-air.
- **Out of scope:** keep doors in the frontiers, and doors elsewhere. Whether ordinary fixtures are mirrored is only checked here (design, open point 1), not changed, unless the check shows they are.
