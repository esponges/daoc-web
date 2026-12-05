# Tasks

## 1. Buff kinds and caps (rules)

- [x] 1.1 Read DOLSharp and OpenDAoC-Core for the buff category of `AcuityBuff` and for the single-stat and two-stat caps; record what they say in the `rules-spell-effects` sources, and in README → "The rule book" if a new source is used. If they disagree on acuity, mark that rule provisional. Verify: the spec and README name the source.
- [x] 1.2 In `internal/server/rules`, add the buff kind of each stat buff type and the caps `BaseBuffCap` (1.25 × level, today's `BuffStatCap`) and `SpecBuffCap` (1.875 × level). Add `SpecArmorFactorBuff` with its cap of 1.875 × level next to `BuffAFCap`. Verify: table tests cover every numbered scenario of "Single-stat and two-stat buffs have their own caps" and "The armour-factor buff cap", and `go test ./internal/server/rules` passes.
- [x] 1.3 Register the new rules (`spell.buff-kinds`, `spell.player-resist`, `melee.player-resist`) and update the requirement text of `spell.buff`, `spell.buff-af` and `spell.buff-cda`. Verify: `go run ./cmd/parity` counts them.

## 2. Stacking on the sheet (world)

- [x] 2.1 Make `buffBonuses` return the strongest buff per stat for each kind, plus base and spec armour. Have `recalc` cap each kind on its own and add them. Give `SpecArmorFactorBuff` the buff effect kind and make it castable (`ImplementedSpell`). Verify: a world test in which a level 50 caster holds a 44-point strength buff and a 69-point strength/constitution buff gets STR +113 and CON +69, and the existing `TestBuffsRaiseTheSheetAndExpire` still passes.
- [x] 2.2 Add a world test that a base armour buff and a spec armour buff stack under their two caps, and that the effect leaves the sheet when it ends. Verify: `go test ./internal/server/world` passes.

## 3. One resist per player (world)

- [x] 3.1 Add `playerResist(p, damageType)`: race + items + resist buffs + Savage resistance buffs − resist debuffs. Use it from `spellResist` for players. Verify: a world test in which a resist debuff on a player lowers the resist a spell meets ("Resist debuff on a player").
- [x] 3.2 Fill the player combatant's crush, slash and thrust `Resists` from `playerResist` in place of the Savage-only fill. Verify: a world test for "Race and item resist" (slashing blow 100 → 92) and that the existing Savage resistance tests still pass.
- [x] 3.3 Make `effectsChanged` recalc the sheet when resist, resist-debuff or Savage-resistance effects come or go. Verify: a world test that a stats message with the new resist is sent when a resist buff lands, and again when it ends.

## 4. Protocol

- [x] 4.1 Add `resists` [9], `statMod` [8] and `resistMod` [9] to `protocol.Stats` and fill them in `statsMsg`. `resists` is always sent; the two mod fields are omitted when all zeros. Verify: a protocol test checks the JSON field names and order and that a buffed player's `statMod` matches the capped buff, and `go test ./internal/server/...` passes.
- [x] 4.2 Document the three fields, the resist order and the sign of the mods under `stats` in `docs/protocol.md`. Verify: the doc lists the order crush, slash, thrust, heat, cold, matter, energy, spirit, body.

## 5. Client

- [x] 5.1 Extend `attributesView` with resists and with a colour (`'green'`, `'red'` or `''`) for each stat and resist, taken from the sign of the mods. Verify: `charwin.test.mjs` cases for buffed, debuffed, equal buff and debuff, items-only and no-mod sheets.
- [x] 5.2 In `createStockCharWindows`, fill the nine `stats_<resist>` adapters and pass the colours through `setText`. Confirm that an empty colour restores the label's template colour. Verify: a uiwin or charwin node test for the reset, and `/uidemo.html` or a live session shows the resists and a green buffed stat in Chrome.
- [x] 5.3 Plain sheet (`web/sheet.js`): add a resists block and green/red marking. Verify: `sheet.test.mjs`, and in Chrome with `web/data/ui/` moved away the `C` sheet shows the resists and colours without errors.

## 6. End-to-end check

- [x] 6.1 On a scratch server (copy of `server/data`, a throwaway admin password, port 8778), as the level 50 Shaman: cast the strength/constitution buff, then the single-stat strength buff, the acuity buff, the armour buff and a matter resist buff. Verify in the stock attributes window: strength rises by both buffs, the buffed values are green, Matter shows race + 24, and when the buffs are cancelled the values return to normal and lose their colour. Stop the server and delete the copy afterwards.

## Workflow follow-up

- Archive with `/opsx:archive` once reviewed, so the deltas sync into `openspec/specs/`.
