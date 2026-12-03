# Design: stock-icons-followups

## Abilities

- `dbimport` keeps `ability.IconID` (a new column on the store's ability data, or a small
  `ability_icon(key, icon)` table) and the server sends it as `ic` on the sheet's ability rows
  (`Ability` in the protocol: an added field) and the quickbar's ability entries.
- `uiconv` adds the reached rows to `iconMap` under a fourth key, `abil`, mapping an ability's
  icon to itself, so the browser's `resolveIcon` needs no new path: `{ k: 'abil', n, fb }`.
  (Alternatively a reference with `k: 'icon'` read straight from `iconMap.icon`; pick one when
  applying.)
- `ABILITY_ICON` stays as the fallback.

## Pet effects

`petIcons(effects)` returns `spellIconRef(r.ic, <kind picture>)`; `win.setIcon` already takes a
reference.

## Proving it

- A scratch server (another port, a copy of `world.db`, a fresh `players.db`, an admin password
  in the environment), a character levelled with `/gm level`, and its specs trained at the class
  trainer, so the STYLES window, a caster's SPELLS window and the quickbars show their real rows.
- A screenshot of the game's client from a player who has it, for the badge places and borders;
  if none is available, say so in the proofs and leave the places as read.
