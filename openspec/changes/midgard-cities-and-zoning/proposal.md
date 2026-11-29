# Proposal

## Why

Midgard's capital is not playable. Jordheim (zone 120, region 101) is reached only by zoning, and all four ways in (two from the Vale of Mularn, two from East Svealand) set the player over a hole or under the city. Measured on 2026-11-29, 8 of Jordheim's 200 townspeople stand on its floor. You cannot `/bind` there, and four Atlas-server shops in it sell level-51 dungeon drops for a gold or two. The cause of the first problem reaches past Jordheim. `interiorconv` ties every city and dungeon to zone coordinates from the install alone (`internal/interior/fit.go`, 128-unit cells), and the result is off by 100 to 550 units against the world store. Spindelhalla stands 13 of 433 creatures on a floor, Trollheim 11 of 1,087, Varulvhamn 8 of 487. Midgard's towns outdoors work, but nothing checks that each one's services, bindstone and ways in work. We want 1.65 played with friends, and a capital nobody can walk into, and dungeons whose creatures stand off the floor, block that.

## What Changes

- Align every converted city and dungeon to the world store. Find the shift that stands the most spawns and arrivals on the floor, apply it to the written geometry (instances, origin, bounds) and record it in the manifest. `interiorconv` does this after converting, and `interiorconv -align` does it alone to existing output. `worldconv` runs it for every interior. When there is no world store it is skipped and says so. The install fit stays the first step.
- Check every zone exit into and out of a Midgard interior both ways. The arrival stands on a floor with the place open before it, and the exit stands where a walker can reach it.
- Give the capitals a bind point when the community data's row for them lies outside the city (Jordheim, Tir na Nog). Put it at the city's Bindstone Clerk and mark it provisional.
- Close the later servers' shops that are plain merchants by class but sell what 1.65 never sold: the Atlas orb shops, the "World" shops and the launch-reward merchant. They are marked not classic by stock list, answer with the not-classic line, and are counted in the parity census.
- Add a census and test of Midgard's towns. For each town (Jordheim and every outdoor town with a bindstone or a cluster of services), check that its services answer, that a Midgardian can bind there, and that its ways in and out work. The result goes in the parity report and the README.
- Show in the viewer's developer panel how an interior was aligned. Document alignment in the README and `docs/formats.md` ("Cities and dungeons").

Prototype code for the alignment, the clerk bind, the not-classic stock and a Jordheim real-data test is already in the working tree from the investigation. This change adopts it, finishes it and specifies it.

## Capabilities

### New Capabilities
- `town-readiness`: what makes a Midgard town or city ready to play (services answer, binding works, ways in and out work, no later-server shops trade), and the census that checks every one.

### Modified Capabilities
- `interior-layout`: interiors are aligned to the world store's spawns and arrivals after the install fit, and the manifest records it.
- `zone-travel`: every way into a Midgard interior sets the player on its floor, and every way out can be walked into.
- `starting-zone-safety`: a city whose imported bind row is unusable binds at its Bindstone Clerk.
- `npc-interaction`: the not-classic list also covers merchants by stock list.
- `interior-viewing`: the developer panel shows the alignment.
- `server-npcs`: creatures in a city or dungeon start on the floor at their own height and keep to it while they roam, and the census counts those that cannot.

## Impact

- Code: `internal/server/world` (`align.go`, `bind.go`, `npc.go`, `shop.go`, tests), `internal/importer/notclassic.go`, `cmd/interiorconv` (`align.go`, flags), `cmd/worldconv` (runs the alignment, reports it), `cmd/parity` (stock lists, towns), `web/interior.js` (panel line).
- Data: converted output under `web/data/zoneN/` changes (gitignored). Every interior needs one `interiorconv -align` run, or a `worldconv` run, after the world store is imported. Order: `dbimport`, then the interiors.
- No protocol change. No world store schema change: bind points are added at catalog load, so existing stores keep working.
- Out of scope: Albion's and Hibernia's towns (alignment still applies to their interiors). Where exactly Jordheim's bindstone stands, which no adopted source gives. Dungeon content beyond standing on the floor.
