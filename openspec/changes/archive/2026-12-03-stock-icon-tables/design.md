# Design: stock-icon-tables

## How it was found

`gamedata.mpk` holds `icons.csv` (5,350 rows, named: "short sword", "chain hauberk", "Two Fists",
"Backstab"), and `objects.csv`, `styles.csv` and `spells.csv` each have an Icon column. Drawing the
store's numbers through each candidate path and looking at the result settled it:

- items: model as sheet number gave spell and combat pictures; model -> `objects.csv` Icon as
  sheet number gave the same; model -> `objects.csv` -> `icons.csv` gave boots, bolts, a horse for
  a mount, gems for runes, shields and hammers, each matching its item.
- styles: number -> `styles.csv` Icon as sheet number was wrong; through `icons.csv` the axe, hammer,
  hand-to-hand and Critical Strike lines each draw their own pictures.
- spells: the database Icon through `icons.csv` directly was random; through `spells.csv` first
  the Augmentation buffs draw consistent green pictures (a fist for strength, a ward for shields).
  The database's Icon and ClientEffect differ for 127 of 1,691 spells; the Icon is sent, with the
  ClientEffect when the Icon is 0.

## Decisions

- **The lookup is the client's job.** The server keeps sending the database's numbers, as a DOL
  server does; only the browser reads the install's tables.
- **Kept small.** Only `icons.csv` rows some lookup reaches are written; the layout grows by
  about 190 KB.
- **Overlays.** A border is cell `borderId` of `brdr_0`'s top row (32-pixel frames with a
  transparent middle). A badge is the 10-pixel cell `id` of `wgsm_0`, already drawn in place
  within its cell, put at its edge place: up left (0,0), up (11,0), up right (22,0), right (22,11),
  down right (22,22), down (11,22), left (0,11). The places were read from the column names; that
  each badge sits right was checked by eye, not against the game's client.
- **Fallback.** A reference `{k, n, fb}` carries the picture by kind, drawn when the tables are
  absent (an older conversion, no install) or the number is not in them.
- **Sheets.** The sheets stay as `uiconv` already picked them (classic spell sheets, later item and
  weapon art); `icons.csv` names cells and both packs number them alike.

## Proofs

- `TestParseIconMap` (made-up rows), and the icon cases in `web/uiwin.test.mjs` (the lookup,
  fallbacks, border and badge places).
- In the browser on a scratch server (port 8790, a copy of `world.db`, a new level 35 Skald):
  the pack shows the starting leather pieces, the axe and the round shield with the install's own
  pictures, and the Battlesongs spell shows its own. Midgard style lines and spell lines drawn from
  the converted layout show weapon pictures with their badges and the spell lines' own art.
- Not checked against the live game's client side by side.
