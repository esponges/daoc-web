# Findings (measured 2026-11-30)

## Zone-space pieces: spawns more than 150 above the ground

All spawns, and walking ones (without flag 32, flying: biting insects, mygga, griffons, crater cicadas).

| zone | before | after, all | after, walking |
| --- | --- | --- | --- |
| 54 | 2 of 263 (0.8%) | 2 (0.8%) | |
| 55 | 3 of 449 (0.7%) | 0 | |
| 151 Aegir's Landing | 120 of 941 (12.8%) | 52 (5.5%) | 4 (0.4%) |
| 152 Gripklosa Mountains | 45 of 1135 (4.0%) | 39 (3.4%) | |
| 153 Delling Crater | 163 of 1054 (15.5%) | 69 (6.5%) | 5 (0.5%) |
| 155 Munin Sound | 81 of 1410 (5.7%) | 75 (5.3%) | 21 (1.5%) |

None of the ones left stands over any drawn geometry. Trollheim's way out arrives at z 6970; the ground there was 6425 and is now 6971.

Seen in the viewer: Aegirhamn (deck, docks and cliffs meeting the shore), Knarr (the village on its canals), Delling Crater (the rim in its hollow). In play, a character stands on Aegirhamn's dock among its merchants.

## Doors

- Region alone would also have opened the relic keeps, frontier keeps, gate forts and mile forts of zones 11-15, 111-115 and 210-214, which share the home regions. They are told by name.
- House doors in the realms' own lands are left out too (Knarr's pieces, the barbarian halls, Hibernian huts and taverns).
- **Gna Faste was never sealed.** There is no keep there. Its one house with a merchant inside has an open doorway, which a walker passes from every approach; only the census's coarse flood missed it, the house being turned 45 degrees.

## Svasud Faste

With the doors gone, every service is reached from outside the keep and from the courtyard. The bind row itself lies in a closed pocket of the keep's walls (440 places), so a release there trapped the player. The server now stands a boxed-in player outside it (`world/unstick.go`); seen live: "Gatetest was boxed in in zone 111 at (44251, 62107, 5736); set at (44216, 62142, 5736)".

## The walk

The planned check (a 12,000-place flood) failed towns that are fine. `walkFlood` steps four ways and keeps one place per 50-unit cell, whatever the storey: it missed rotated doorways and the way down from Jordheim's clerk, and large towns outran it. The census walks eight ways, keeps places per 25 units and per storey, and goes on until every service is reached (limit 150,000). (How it picks its next place changed later; see "Aegirhamn".) `walkFlood` is unchanged: the interiors' recorded landings depend on it.

Mularn's stable master passes.

## Jordheim

The old census checked only that a floor lay under each service. Walking to them on the drawn geometry, 15 of 97 could not be reached. The cause was not stairs: each stranded service stood in a house whose floor lay within 80 units of the city's, at almost the same height, and its doorway was shut. (A "206 rise" traced earlier was a drop from a platform, not the way in. Making curtains passable on the drawn geometry gave 10, a stop-gap since removed.)

Services out of reach, walked from the clerk:

| walked on | radius | door nodes | out of reach |
| --- | --- | --- | --- |
| drawn | 32 | kept | 15 |
| drawn | 24 | kept | 10 |
| drawn | 20 | kept | 8 |
| collision meshes | 32 | kept | 10 |
| collision meshes | 24 | kept | 3 (one hall, `jord07`) |
| collision meshes | 20 | kept | 3 |
| collision meshes | 24 | left out | **0** |

**The other interiors.** All 13 Midgard interiors have a mesh for every piece (but 2 tiny ones in zone 226). On the meshes the dungeons stand a few more creatures on a floor (Nisse's Lair 202 against 200, Iarnvidiur's 421 against 420, Trollheim 559 against 558; Cursed Tomb 198 against 199), but Cursed Tomb's way in then reaches 49 places and no way out: a strip with no floor parts them. So dungeons stay on the drawn geometry.

**Radius.** 24, from 32, everywhere. Jordheim's doorways are about 64 clear. The smaller walker turned up one older fault: the indoor ledge's single-axis move was not checked against walls, and a creature in Tuscaran Glacier ended 1.5 into one. It is checked now.

**A client fault, older than this change.** The viewer sought an indoor floor from the height it drew last, so a move up to another floor left the character and camera in empty space (seen after a teleport into the city). It now seeks from the server's height.

Seen in play: through a house doorway with a curtain and down onto the ground outside, the client's height agreeing with the server's at each step.

## Aegirhamn

3 services stayed out of reach after the zone-space fix, and nothing was wrong with them. They stand about 6,000 units from the town's bindstone, and of the 60,000 places a walk from each takes in, all but a few hundred are the town's too. A walk spreading evenly from the bindstone used up its 150,000 places over open country first. The census now goes on from the place nearest a service still wanted. That reaches all of them, and the whole census takes about 40 seconds, from 3 to 6 minutes.

**Result: 24 of 24 places ready**, the 22 towns and the 2 lone bindstones.

## Handedness of ordinary fixtures

Spawns standing more than 25 above the terrain, not flying, with a hull floor within 25: as placed / with each model mirrored.

| town | such spawns | as placed | mirrored |
| --- | --- | --- | --- |
| Aegirhamn, zone 151 (zone-space pieces not mirrored again) | 97 | 77 | 76 |
| Mularn, zone 100 | 34 | 1 | 1 |
| Vasudheim, 102 | 65 | 28 | 23 |
| Huginfel, 103 | 53 | 31 | 31 |
| Fort Atla, 104 | 44 | 8 | 5 |
| Galplen, 105 | 23 | 3 | 5 |
| Bjarken, 152 | 30 | 24 | 22 |
| Knarr, 155 | 75 | 33 | 33 |
| Hagall, 156 | 7 | 6 | 6 |

Without zone 151: 134 against 126. Mirroring does not win (the rule asked for more than 1.5 times), so ordinary fixtures are unchanged and no task is added.
