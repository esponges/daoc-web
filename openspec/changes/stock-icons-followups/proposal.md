# Proposal: stock-icons-followups

## Why

`stock-icon-tables` (archived 2026-12-03) draws items, styles, spells and the player's effects
through the install's icon tables, as the game's client does. A few pictures are still chosen by
hand, and part of the result was not seen in play. This change is the plan for what is left, kept
for reference until it is picked up.

## What is left

1. **Abilities.** The community database's `ability.sql` has an `IconID` that is a row of
   `icons.csv` directly, with no first table (Sprint 409 is the row named "sprint", picture 1602
   on `skl_1600`; Protect 411, Intercept 410, Berserk 479). Today the quickbar draws abilities
   from a hand-picked `ABILITY_ICON` and the character sheet draws none. Guard and Engage were not
   found by name in the dump and need a look. `specialization.sql` has an `Icon`, but every row
   checked is 0: specs keep no picture.
2. **Pet effects.** `web/petwin.js` `petIcons` still draws a buff or debuff picture by kind,
   though the pet's `fx` carries `ic` like the player's effects.
3. **Seen in play.** Trained styles in the STYLES window and on the quickbars, and a caster's spell
   book, were only drawn from the converted layout, not in the real windows; and the badge places
   (read from `icons.csv`'s column names) were not compared with the game's client.
4. **Misses.** 7 Midgard or all-realm items do not resolve (model 0, and model 2133, which
   `objects.csv` names but whose `icons.csv` row has no sheet here); they fall back to the picture
   by kind. Look whether a sheet is missing from the conversion or the rows are simply empty.
5. **Other windows.** Check that every window that shows an item, style or spell draws it through
   `itemIcon`, `styleIcon` or `spellIconRef`: trade, crafting (with `stock-craft-and-quest-windows`),
   delve, and the merchant's sell list.

## Out of scope

- The ToA gem art in `wglg_100`.
- Realm abilities and master levels (not 1.65 Midgard).
