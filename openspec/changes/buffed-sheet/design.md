# Design

## Context

- `Player.buffBonuses` (`world/pcasting.go`) folds every `effBuff` into one per-stat maximum. `recalc` (`world/sheet.go`) then caps that at `rules.BuffStatCap` (1.25 × level). The armour buff takes the strongest value under `BuffAFCap` (2 × level).
- `SpecArmorFactorBuff` has no effect kind, so it is never applied. The imported data has it only on Albion lines.
- `Zone.spellResist` (`world/effects.go`) computes a player's resist as race + items + resist buffs. It subtracts resist debuffs only for NPCs. Nothing calls it for the sheet.
- The player's melee `Combatant.Resists` is filled only by Savage buffs (`savageBuffs`). Race and item crush/slash/thrust resists never reach melee.
- `effectsChanged` calls `recalc` only while `hasBuff` is true. `hasBuff` covers buff, debuff, disease and absorb kinds, but not resist or resist-debuff kinds. `recalc` sends `stats` only when the message differs from the last one sent.
- The stock `StatsAttributes` layout already has `stats_<stat>` and `stats_<stat>_color`, and `stats_<resist>` and `stats_<resist>_color` (thrust, crush, slash, heat, cold, matter, energy, spirit, body). These are `ScalarLabelDef`s with a `ColorAdapter`. `uiwin`'s `setText(name, value, color)` already takes a colour.

## Goals / Non-Goals

**Goals:**
- One resist function per player feeds spell damage, melee and the sheet.
- The stats the sheet shows are exactly the stats combat uses, which they already are, plus the resists.

**Non-Goals:**
- Item bonus caps beyond what `rules.Modified` already does.
- Realm-ability or champion-level resist sources (not 1.65).
- Showing other players' resists.
- Colours for hit points, armour factor or weapon skill. The layout has no colour adapter for them.

## Decisions

1. **Buff kinds live in `rules`.** A function will name each stat buff type's kind (single-stat or two-stat) and say what it adds. Caps will be `BaseBuffCap(level) = level*5/4`, which keeps today's `BuffStatCap`, and `SpecBuffCap(level) = level*15/8`. `buffBonuses` returns the strongest per stat for each kind, and `recalc` caps each kind before adding. A single combined cap was rejected because it is the bug.
   - **Acuity counts as a single-stat buff.** This is DOLSharp's category for `AcuityBuff`, even though the Shaman's acuity buffs sit in a spec line. Apply confirms it against DOLSharp and OpenDAoC-Core. If they disagree, the rule is marked provisional in `rules-spell-effects`, and the spec scenario (which only exercises a level-20 single buff) still holds.
2. **Spec armour buffs get their own kind.** They use the same effect kind as stat buffs, but their own slot in `buffBonuses`: `afBase` and `afSpec`, capped separately (2 × level and 1.875 × level) and summed into `sheet.buffAF`. Armour is applied per location as it is today.
3. **`playerResist(p, damageType)` is the single source.** It is race + items + `ResistBuffBonus` + Savage resist buffs (crush, slash, thrust) − `resistDebuff`. `spellResist` calls it for players. `combatant()` fills `cb.Resists` for crush, slash and thrust from it, replacing the Savage-only fill. `statsMsg` calls it for all nine types. The 70% spell cap stays where spells apply it. The sheet shows the uncapped total, as the stock client shows the raw sum.
4. **Protocol: three new optional fields on `stats`.**
   - `resists`: nine ints in a fixed order, documented in `docs/protocol.md`: crush, slash, thrust, heat, cold, matter, energy, spirit, body.
   - `statMod`: eight ints, the net amount spells add after caps (debuffs negative), in the order of `stats`.
   - `resistMod`: nine ints, the same for resists.

   Each is omitted when all zeros, except `resists`, which is always sent. Old clients ignore them. Sending the per-value net change, rather than a computed colour, keeps colour choice in the client and lets the plain sheet reuse it.
5. **Re-send triggers.** `effectsChanged` will recalc whenever the player has, or just lost, any effect that changes the sheet. That means adding the resist and resist-debuff kinds to that check, and the Savage resistance kind, which melee resists now read. `sameStats` still suppresses identical sends.
6. **Client.**
   - `attributesView` gains `resists` (strings) and `statColour`/`resistColour` (`'green'`, `'red'` or `''`), computed from the sign of the mod.
   - `charwin` fills `stats_<resist>` and passes the colour through `setText`. An empty colour restores the label's template colour.
   - The plain sheet (`sheet.js`) adds a resists block and a CSS class for each colour.
   - Colours: if the converted layout defines named green and red text colours, use them. Otherwise use plain green `rgb(0,255,0)` and red `rgb(255,0,0)`.

## Risks / Trade-offs

- **Melee gets harder on mobs, softer on players.** Race resists start counting in melee, so players take a few percent less damage. → This matches 1.65. Mention it to the players.
- **Buffed characters get much stronger.** Stacking raises a fully buffed level-50 melee character's STR/CON/DEX/QUI by up to about 155 instead of 62. → This is the intended 1.65 balance. The table tests pin the caps.
- **Wrong acuity category.** → Decision 1 confirms it against the sources. It changes one cap only.
- **The `setText` colour reset depends on the label keeping its template colour.** → Add a uiwin node test that setting `''` restores the template colour.

## Open Questions

- The exact RGB the stock client uses for buffed and debuffed values. This only changes the two colour constants.
