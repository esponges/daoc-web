# Proposal: stock-icon-tables

## Why

Reported 2026-12-03 by the player: icons still do not match the stock ones; some do, most do not.
They asked how servers built on DOL (Uthgard and the like) map icons.

They do not map them. A DOL server sends the database's own numbers: an item's `Model`, a style's
`Icon` and a spell's `Icon` (in classic data the same as its `ClientEffect`). The game's client
turns each into a picture through tables in `gamedata.mpk` that this project never read:

| sent | table | column | gives |
| --- | --- | --- | --- |
| item model | `objects.csv` | Icon (3) | a row of `icons.csv` |
| style number | `styles.csv` | Icon (2) | a row of `icons.csv` |
| spell icon | `spells.csv` | Icon (2) | a row of `icons.csv` |
| row | `icons.csv` | baseIconId (2), borderId (3), seven badge places (4-10) | the picture on the sheets, a frame from `brdr_0`, small badges from `wgsm_0` |

The 2026-10-19 look tried the numbers as sheet numbers, found a few that fit by chance, and settled
on pictures picked by kind. Against the store, the chain resolves 34,518 of 34,545 items (all of
the merchant stock), every one of the 1,199 styles and 1,175 of the 1,176 Midgard line spells.

## What changes

- `internal/gamedata` reads the four tables (`Icons`, `ParseIconMap`).
- `uiconv` writes them to the layout as `iconMap` (only rows that are reached) and converts
  `brdr_0` and `wgsm_0`, listed as `iconParts`. The BMP reader learns 32-bit pixels with alpha.
- The browser draws an item by its model, a style by its number and a spell or effect by its
  icon, with the border and badges over the picture. The pictures by kind stay as the fallback
  when the tables are absent or do not know a number, and the level-coloured frame on spells is
  drawn only then.
- The server sends a spell's `ClientEffect` as its `ic` when its `Icon` is 0.
- No protocol fields are added: `m`, `icon` and `ic` were already sent. `docs/protocol.md`,
  the README and CLAUDE.md say what they mean now.

## Out of scope

- Ability and realm ability icons (`skl_1600`): the server sends no number for them yet.
- The ToA gem art in `wglg_100`.
