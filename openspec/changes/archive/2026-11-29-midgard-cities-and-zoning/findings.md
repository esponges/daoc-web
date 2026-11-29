# Findings

## Alignment of every interior (2026-11-29)

`go run ./cmd/worldconv -only interiors` with the world store present converted 282 zones with no problems (8 minutes). Midgard's interiors, as world points (spawns and arrivals) standing on a floor before → after, and the shift applied:

| zone | interior | before | after | of | shift |
| --- | --- | --- | --- | --- | --- |
| 120 | Jordheim | 8 | 190 | 204 | 365, −190, −115 |
| 125 | Spindelhalla | 14 | 411 | 434 | 250, 90, −60 |
| 126 | Vendo Caverns | 3 | 147 | 171 | 239, 170, 162 |
| 127 | Varulvhamn | 8 | 353 | 488 | −150, −100, −120 |
| 128 | Cursed Tomb | 59 | 197 | 222 | 130, −300, −10 |
| 129 | Nisse's Lair | 10 | 185 | 369 | −123, 135, 166 |
| 150 | Trollheim | 11 | 516 | 1,088 | 250, 200, 95 |
| 160 | Tuscaran Glacier | 3 | 251 | 385 | 123, 158, −332 |
| 161 | Iarnvidiur's Lair | 16 | 369 | 510 | −300, −95, −105 |

Nyttheim (149), Midgard's Darkspire (188), Glashtin Forges (189) and Abandoned Mines (226) have no spawns or arrivals in the world store, so they keep the install fit.

**Below half:** Trollheim, at 516 of 1,088 (47%). Its layout is already known to leave pieces out (94 of 138 exits and lights fit; README, "Interiors are reached through their exits"), and the creatures standing in the missing pieces have no floor at any shift. Nisse's Lair is at the line (185 of 369). Both are listed here, as task 1.4 allows, and are left to an `interior-layout` follow-up on the missing pieces.

**Other realms, for the record:** most interiors improved the same way (Tir na Nog 1 → 105 of 109, City of Camelot 2 → 36 of 46). Three were left alone because no shift in range was worth it: Darkness Falls (21 of 705; its best in range, 640/600/355, sits at the search edge), Caer Sidi (0 of 130) and the Burial Grounds (0 of 4). These are outside Midgard and outside this change.

## Ways in and out (2026-11-29, task group 2)

`TestMidgardInteriorWays` walks every way into a Midgard interior the way a player does: a flood over a 50-unit grid, each step taken in ticks with sliding, voids and falls. After alignment alone, five ways in stranded the player:

| interior | from | problem | fix |
| --- | --- | --- | --- |
| Spindelhalla | Myrkwood Forest | a dais whose ledges (119–371 high) counted as walls | indoor ledges can be fallen off (up to 1,000) |
| Cursed Tomb | Gotar | arrival in a pit 236 below the floor around it, behind lintels 91 up that counted as walls at a blocking height of 170 | blocking height 90; landing 50 away |
| Nisse's Lair | East Svealand | arrival in a pit 191 below | landing 50 away |
| Trollheim | Gripklosa Mountains | arrival and exit where the layout leaves a piece out | landing 1,300 away; exit moved to it |
| Tuscaran Glacier | Delling Crater | the same | landing 1,650 away; exit moved to it |

The arrival weight (ten spawns per arrival) changed no Midgard shift: every arrival that can stand on a floor already did at the spawns' shift.

The outdoor side lands on the ground everywhere. Trollheim's way out arrives 545 above the Gripklosa Mountains' ground and Tuscaran's 208 above Delling Crater's, and the server sets both down on it.

## Creatures at their height (task 2.3)

The server now sets an interior creature on the floor nearest its imported height, within 60 above or below; with none it keeps its height. Share on a floor at their height: Jordheim 94%, Spindelhalla 97%, Cursed Tomb 90%, Vendo Caverns 86%, Iarnvidiur's Lair 83%, Varulvhamn 76%, Tuscaran Glacier 68%, Nisse's Lair 54%, Trollheim 51%. The ones under 90% are where the layout leaves pieces out; `TestMidgardInteriorCreatures` holds each to what it reached. In a simulated minute no creature changed storey (250) or ended inside a wall.
