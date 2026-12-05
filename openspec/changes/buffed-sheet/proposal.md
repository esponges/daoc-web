# Proposal

## Why

Buffing is how Midgard groups play, and today the sheet hides most of it. On a scratch server a level 50 Shaman buffed themselves:

| Self-buff | Before | After |
|---|---|---|
| Power of the Deep (STR/CON 69) | STR 100, CON 103, HP 930 | STR 162, CON 165, HP 1154 (capped at +62) |
| Might of the Viking (STR 44), on top | STR 162 | STR 162, so it added nothing |
| Vision of the Deep (acuity 52) | PIE 115 | PIE 167 |
| Guardian's Lesser Protection (AF 52) | AF 23 | AF 75 |
| Cavern Unity (matter 24%) | Matter blank | Matter blank |

There are three problems:
1. The server keeps only the strongest buff on each stat, under one cap of 1.25 × level. In 1.65, single-stat buffs (strength, constitution, dexterity, acuity) and two-stat buffs from a specialisation line (strength/constitution, dexterity/quickness) stack. Each kind has its own cap.
2. The `stats` message carries no resists, so the stock window's nine resist fields stay empty.
3. Nothing shows which stats a spell is changing. The stock client paints a buffed value green and a debuffed value red.

While tracing the resists, two more gaps turned up:
- A player's melee resists (crush, slash and thrust from race and items) are never put on their combatant, so they do nothing in melee.
- Resist debuffs lower creatures' resists but never players'.

## What Changes

- **Buff stacking:** single-stat buffs and two-stat buffs add together. Single-stat buffs are capped at 1.25 × level and two-stat buffs at 1.875 × level. Within one kind, the strongest still counts.
- **Spec armour buffs:** `SpecArmorFactorBuff` is applied. It stacks with the base armour buff under its own cap of 1.875 × level. In the data only Albion lines carry it, so this gets ahead of the Albion realm work and does nothing for Midgard today.
- **Player resists, one source of truth:** a player's resist to each of the nine damage types is race + items + resist buffs − resist debuffs, capped as the rules say. Spell damage, melee damage and the sheet all use this same number. Melee now applies race and item resists to crush, slash and thrust.
- **Resists on the sheet:** the `stats` message gains the nine resists. The stock attributes window fills its resist fields, and the plain sheet lists them. Additive protocol change.
- **Stat colours:** the `stats` message gains what spells add to or take from each stat and each resist. The stock window's colour adapters (`stats_<stat>_color`, `stats_<resist>_color`) show green when spells raise a value and red when they lower it. The value keeps its normal colour otherwise. The plain sheet does the same.
- **Sheet re-sent on change:** the sheet is re-sent when a resist buff or resist debuff lands or ends. Today it is re-sent only for stat and armour effects.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `player-spellcasting`: the stat buff clause of "Spell types of the first slice" changes from "the strongest counts" to stacking by kind, and spec armour buffs join the list. "The armour-factor buff cap" gains the specialisation cap.
- `rules-spell-effects`: buff categories and their caps ("Constitution, dexterity and acuity buffs"), and resist debuffs on players ("Stat and resist debuffs lower what they name").
- `rules-melee`: a player's melee resist comes from race, items and Savage buffs.
- `character-sheet`: the attributes window shows resists and colours stats and resists that spells change, with the plain sheet doing the same.

## Impact

- **Server:**
  - `internal/server/rules`: buff categories and caps, plus their table tests and registry entries.
  - `internal/server/world`: `pcasting.go` (`buffBonuses`), `sheet.go` (`recalc`, `statsMsg`, `combatant`), `effects.go` (`spellResist`, `effectsChanged`, effect kinds), `debuffs.go`.
- **Protocol:** new fields on `stats` in `internal/server/protocol` and `docs/protocol.md`, with a protocol test.
- **Client:** `web/charwin.js` (`attributesView`, resist and colour adapters), the plain sheet (`web/sheet.js`), and node tests.
- **Balance:** fully buffed melee characters get stronger stats than they do today, and players take less melee damage once their race resists count. Both match 1.65.
