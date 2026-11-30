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

The planned check (a 12,000-place flood) failed towns that are fine. `walkFlood` steps four ways and keeps one place per 50-unit cell, whatever the storey: it missed rotated doorways and the way down from Jordheim's clerk, and large towns outran it. The census walks eight ways, keeps places per 25 units and per storey, and goes on until every service is reached (limit 150,000). It takes about 6 minutes when some are not reached, so `-short` skips it. `walkFlood` is unchanged: the interiors' recorded landings depend on it.

Mularn's stable master passes.

## Jordheim

The old census checked only that a floor lay under each service. Walking to them: 15 of 97 could not be reached. Curtains tied back in doorways accounted for 5 (the curtain's triangles left a gap narrower than a walker). Leaving out the city pieces' door nodes changed nothing, and was not kept. **10 remain**, on platforms or floors at z 8000 and 8220: on one traced path a walker would have to rise 206 in one step, so it can be walked down and not up. Not looked further into.

## Aegirhamn

**3 remain** (two near (41900-42500, 43800-43900) at z 3500, one on the deck at (42992, 43388)): a walk of 150,000 places comes within 244 to 924 of them. Not looked into.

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
