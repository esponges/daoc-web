# Parity census

How much of classic 1.65 Midgard the server implements, measured against the community database by `go run ./cmd/parity`. Counts and names only; the rules are in `openspec/specs/rules-*` and `internal/server/rules`.

## Summary

```
Midgard (regions 100, 101, 151): 29932 placements
  Creature spell types    15 of  15 implemented (2585 of 2585 placements x spells)
  Class spell types       73 of  73 implemented (987 of 987 spells)
  Style features          13 of  14 implemented (1382 of 1383 styles)
  Abilities               27 of  30 implemented (97 of 100 grants)
  Creature kinds          34 of 110 implemented (29206 of 29932 placements, 16 kinds not classic)
  quests                 0, none implemented
  keep doors             432, none implemented
  keeps                  79, none implemented
  relics                 6, none implemented
  battlegrounds          5, none implemented
  quests not classic     81 (an XP Item collection quest: an NPC pays experience for a creature's drop)
  levelling gear         0 gaps in 10 bands
  later servers' stock   15 lists, 5 merchants (not classic)
  quests                 24 authored quest files
  loot                   31 creatures with named drops (928 placements), 46 XP items only (not classic), 323 empty links, 3 name-only tables, 35 one-time drop creatures; 29004 placements on the fallback roll
  towns                  24 of 24 ready
  interior creatures     2767 of 3859 creatures on a floor at their height, in 13 interiors
  rules: 28 documented, 74 reference, 59 provisional (46 searched, no source)
```

## Creature spell types

| name | placements x spells | implemented |
| --- | --- | --- |
| DirectDamage | 744 | yes |
| SpeedDecrease | 372 | yes |
| OffensiveProc | 334 | yes |
| DamageOverTime | 307 | yes |
| Mesmerize | 300 | yes |
| BaseArmorFactorBuff | 155 | yes |
| Bolt | 133 | yes |
| Heal | 46 | yes |
| StrengthConstitutionBuff | 44 | yes |
| StrengthBuff | 38 | yes |
| Lifedrain | 37 | yes |
| Stun | 37 | yes |
| StrengthDebuff | 21 | yes |
| DexterityDebuff | 11 | yes |
| DirectDamageNoVariance | 6 | yes |

## Class spell types

| name | spells | implemented |
| --- | --- | --- |
| DirectDamage (Bonedancer, Mystic, Runemaster, Shaman, Skald, Spiritmaster, Thane) | 100 | yes |
| Heal (Bonedancer, Healer, Seer, Shaman, Spiritmaster) | 75 | yes |
| DamageOverTime (Bonedancer, Shadowblade, Shaman) | 56 | yes |
| DamageAdd (Bonedancer, Healer, Mystic, Runemaster, Seer, Shaman, Skald, Spiritmaster, Thane) | 46 | yes |
| Mesmerize (Bonedancer, Healer, Mystic, Runemaster, Shadowblade, Skald, Spiritmaster) | 44 | yes |
| SpeedDecrease (Bonedancer, Healer, Mystic, Runemaster, Shadowblade, Shaman, Skald, Spiritmaster) | 40 | yes |
| StrengthConstitutionBuff (Bonedancer, Healer, Hunter, Mystic, Runemaster, Seer, Shaman, Spiritmaster, Thane) | 40 | yes |
| SummonMinion (Bonedancer, Mystic, Runemaster, Spiritmaster) | 36 | yes |
| DexterityQuicknessBuff (Bonedancer, Healer, Hunter, Seer, Shaman, Spiritmaster) | 30 | yes |
| Bolt (Runemaster, Shaman) | 29 | yes |
| BaseArmorFactorBuff (Bonedancer, Healer, Hunter, Mystic, Runemaster, Seer, Shaman, Spiritmaster) | 26 | yes |
| DamageShield (Healer, Seer, Shaman, Spiritmaster) | 26 | yes |
| DamageSpeedDecrease (Bonedancer, Mystic, Runemaster, Spiritmaster) | 24 | yes |
| Lifedrain (Bonedancer, Mystic, Runemaster, Spiritmaster) | 21 | yes |
| SpeedEnhancement (Healer, Hunter, Runemaster, Seer, Shaman, Skald) | 20 | yes |
| CombatSpeedBuff (Healer, Seer, Shaman, Spiritmaster) | 16 | yes |
| CombatSpeedDebuff (Bonedancer, Healer, Mystic, Runemaster, Shadowblade, Spiritmaster) | 16 | yes |
| HealthRegenBuff (Healer, Seer, Shaman, Skald) | 16 | yes |
| DirectDamageWithDebuff (Bonedancer, Mystic, Runemaster, Spiritmaster) | 15 | yes |
| Stun (Healer) | 14 | yes |
| Disease (Shadowblade, Shaman) | 13 | yes |
| OffensiveProc (Shadowblade, Spiritmaster) | 13 | yes |
| StrengthConstitutionDebuff (Bonedancer, Mystic, Runemaster, Shadowblade, Spiritmaster) | 12 | yes |
| StrengthDebuff (Bonedancer, Mystic, Runemaster, Shadowblade, Spiritmaster) | 12 | yes |
| Charm (Hunter) | 10 | yes |
| Bladeturn (Bonedancer, Mystic, Runemaster, Spiritmaster) | 8 | yes |
| DexterityDebuff (Bonedancer, Mystic, Runemaster, Spiritmaster) | 8 | yes |
| StrengthBuff (Healer, Seer, Shaman) | 8 | yes |
| UnbreakableSpeedDecrease (Shadowblade) | 8 | yes |
| Confusion (Bonedancer, Mystic, Runemaster, Spiritmaster) | 7 | yes |
| ConstitutionBuff (Healer, Seer, Shaman) | 7 | yes |
| DexterityQuicknessDebuff (Bonedancer, Mystic, Runemaster, Spiritmaster) | 7 | yes |
| LifeTransfer (Bonedancer, Mystic, Runemaster, Spiritmaster) | 7 | yes |
| AblativeArmor (Bonedancer, Mystic, Runemaster, Spiritmaster) | 6 | yes |
| BodyResistDebuff (Bonedancer, Mystic, Runemaster, Spiritmaster) | 6 | yes |
| DexterityBuff (Healer, Seer, Shaman) | 6 | yes |
| Resurrect (Healer, Seer, Shaman, Spiritmaster) | 6 | yes |
| SavageCrushResistanceBuff (Savage) | 6 | yes |
| SavageDPSBuff (Savage) | 6 | yes |
| SavageEvadeBuff (Savage) | 6 | yes |
| SavageParryBuff (Savage) | 6 | yes |
| SavageSlashResistanceBuff (Savage) | 6 | yes |
| SavageThrustResistanceBuff (Savage) | 6 | yes |
| Amnesia (Healer) | 5 | yes |
| ArmorAbsorptionBuff (Bonedancer, Mystic, Runemaster, Spiritmaster) | 5 | yes |
| BodyResistBuff (Healer, Seer, Shaman, Skald) | 5 | yes |
| ColdResistBuff (Healer, Seer, Shaman, Skald) | 5 | yes |
| EnduranceRegenBuff (Healer, Seer, Shaman) | 5 | yes |
| EnergyResistBuff (Healer, Seer, Shaman, Skald) | 5 | yes |
| HeatResistBuff (Healer, Seer, Shaman, Skald) | 5 | yes |
| MatterResistBuff (Healer, Seer, Shaman, Skald) | 5 | yes |
| Nearsight (Bonedancer, Mystic, Runemaster, Spiritmaster) | 5 | yes |
| PowerRegenBuff (Healer) | 5 | yes |
| SavageCombatSpeedBuff (Savage) | 5 | yes |
| SpiritResistBuff (Healer, Seer, Shaman, Skald) | 5 | yes |
| SummonHunterPet (Hunter) | 5 | yes |
| SummonSpiritFighter (Spiritmaster) | 5 | yes |
| AcuityBuff (Healer, Seer, Shaman) | 4 | yes |
| CureNearsightCustom (Healer, Seer, Shaman) | 4 | yes |
| SummonCommander (Bonedancer) | 4 | yes |
| Taunt (Savage) | 4 | yes |
| ColdResistDebuff (Runemaster) | 3 | yes |
| EnergyResistDebuff (Bonedancer, Mystic, Runemaster, Spiritmaster) | 3 | yes |
| HeatResistDebuff (Runemaster) | 3 | yes |
| MatterResistDebuff (Runemaster) | 3 | yes |
| SavageEnduranceHeal (Savage) | 3 | yes |
| SpiritResistDebuff (Bonedancer, Mystic, Runemaster, Spiritmaster) | 3 | yes |
| SpreadHeal (Healer, Seer, Shaman) | 3 | yes |
| CureDisease (Healer, Seer, Shaman) | 2 | yes |
| CureMezz (Bonedancer, Healer, Mystic, Runemaster, Spiritmaster) | 2 | yes |
| CurePoison (Healer, Seer, Shaman) | 2 | yes |
| FatigueConsumptionDebuff (Shadowblade) | 2 | yes |
| MesmerizeDurationBuff (Spiritmaster) | 2 | yes |

## Style features

| name | styles | implemented |
| --- | --- | --- |
| growth damage | 341 | yes |
| to-hit bonus | 280 | yes |
| proc spell | 264 | yes |
| defence bonus | 132 | yes |
| chain: after a style | 130 | yes |
| opening: anytime | 102 | yes |
| opening: from behind | 28 | yes |
| opening: after a block | 26 | yes |
| opening: after a parry | 26 | yes |
| opening: from the side | 25 | yes |
| opening: after an evade | 18 | yes |
| opening: from the front | 7 | yes |
| stealth opener | 3 | yes |
| opening: after result 3 | 1 | no: searched 2026-11-23: no source says what opens Aurora Borealis (the data gives it the parry code with no defence requirement) |

## Abilities

| name | grants | implemented |
| --- | --- | --- |
| Evade (Berserker, Hunter, Midgard Rogue, Savage, Shadowblade, Skald, Warrior) | 17 | yes |
| MidArmor (Berserker, Bonedancer, Healer, Hunter, Midgard Rogue, Mystic, Runemaster, Savage, Seer, Shadowblade, Shaman, Skald, Spiritmaster, Thane, Viking, Warrior) | 10 | yes |
| Critical Shot (Hunter) | 9 | yes |
| Protect (Berserker, Skald, Thane, Warrior) | 8 | yes |
| Shield (Berserker, Healer, Savage, Seer, Shadowblade, Shaman, Skald, Thane, Viking, Warrior) | 8 | yes |
| Safe Fall (Shadowblade) | 5 | yes |
| Berserk (Berserker) | 4 | yes |
| Guard (Thane, Warrior) | 4 | yes |
| Weaponry: Staves (Berserker, Bonedancer, Healer, Hunter, Midgard Rogue, Mystic, Runemaster, Savage, Seer, Shadowblade, Shaman, Skald, Spiritmaster, Thane, Viking, Warrior) | 4 | yes |
| Penetrating Arrow (Hunter) | 3 | yes |
| Weaponry: Thrown (Berserker, Shadowblade, Warrior) | 3 | yes |
| Charge (Berserker, Savage) | 2 | yes |
| Intercept (Thane, Warrior) | 2 | yes |
| Rapid Fire (Hunter) | 2 | yes |
| Weaponry: Axes (Berserker, Savage, Shadowblade, Skald, Thane, Viking, Warrior) | 2 | yes |
| Weaponry: Hammers (Berserker, Healer, Savage, Seer, Shaman, Skald, Thane, Viking, Warrior) | 2 | yes |
| Weaponry: Swords (Berserker, Hunter, Midgard Rogue, Savage, Shadowblade, Skald, Thane, Viking, Warrior) | 2 | yes |
| Call of a thousand storms (Thane) | 1 | no: searched 2026-11-23: no source names it; the data grants it at level 51, above the level 50 this world goes to |
| Camouflage (Hunter) | 1 | yes |
| Climb Walls (Shadowblade) | 1 | no: this world has no climbable walls |
| Danger Sense (Shadowblade) | 1 | yes |
| Detect Hidden (Shadowblade) | 1 | yes |
| Distraction (Shadowblade) | 1 | yes |
| Engage (Thane, Warrior) | 1 | yes |
| Enhanced Evade (Berserker, Savage) | 1 | no: searched 2026-11-23: no source says what it did or that 1.65 had it; the data grants it at 35 in a light tank line |
| QuickCast (Bonedancer, Runemaster, Spiritmaster) | 1 | yes |
| Weaponry: Composite Bows (Hunter) | 1 | yes |
| Weaponry: Hand to Hand (Savage) | 1 | yes |
| Weaponry: Left Axes (Shadowblade) | 1 | yes |
| Weaponry: Spears (Hunter) | 1 | yes |

## Creature kinds

| name | placements | implemented |
| --- | --- | --- |
| DOL.GS.GameNPC | 28412 | yes |
| DOL.GS.GameMerchant | 324 | yes |
| DOL.GS.GameGuard | 197 | yes |
| DOL.GS.Scripts.Myling | 194 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.Keeps.GuardFighter | 139 | no: a keep guard: owned by the frontiers-and-keeps change |
| DOL.GS.NightSpawn | 71 | yes |
| DOL.GS.Scripts.ShiveringPresence | 51 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.Keeps.GuardArcher | 49 | no: a keep guard: owned by the frontiers-and-keeps change |
| DOL.GS.GameHastener | 27 | not classic: a hastener: a speed boost on request |
| DOL.GS.Keeps.GuardCommander | 26 | no: a keep guard: owned by the frontiers-and-keeps change |
| DOL.GS.Blacksmith | 23 | yes |
| DOL.GS.GameStableMaster | 23 | yes |
| DOL.GS.QueenMajorAdd | 22 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.GameHealer | 18 | yes |
| DOL.GS.Scripts.OFAssistant | 18 | not classic: a teleporter's assistant |
| DOL.GS.Scripts.LiveTeleporter | 15 | not classic: a teleporter: Live-era travel the horse routes replace |
| DOL.GS.Enchanter | 14 | no: an item service: whether 1.65 had it is unsettled; spawns as a plain creature |
| DOL.GS.StripeAdd | 13 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.ZritZritAdd | 13 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.Keeps.FrontierHastener | 11 | not classic: a hastener: a speed boost on request |
| DOL.GS.GameVaultKeeper | 9 | yes |
| DOL.GS.OonaUndeadSoldier | 9 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.Keeps.GuardStaticArcher | 8 | no: a keep guard: owned by the frontiers-and-keeps change |
| DOL.GS.RainbowSpriteWhite | 8 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.Trainer.BerserkerTrainer | 8 | yes |
| DOL.GS.Trainer.BonedancerTrainer | 8 | yes |
| DOL.GS.Trainer.HealerTrainer | 8 | yes |
| DOL.GS.Trainer.HunterTrainer | 8 | yes |
| DOL.GS.Trainer.RunemasterTrainer | 8 | yes |
| DOL.GS.Trainer.ShadowbladeTrainer | 8 | yes |
| DOL.GS.Trainer.ShamanTrainer | 8 | yes |
| DOL.GS.Trainer.SkaldTrainer | 8 | yes |
| DOL.GS.Trainer.SpiritmasterTrainer | 8 | yes |
| DOL.GS.Trainer.ThaneTrainer | 8 | yes |
| DOL.GS.Trainer.WarriorTrainer | 8 | yes |
| DOL.GS.Keeps.GuardCorpseSummoner | 7 | no: a keep guard: owned by the frontiers-and-keeps change |
| DOL.GS.Keeps.GuardLord | 7 | no: a keep guard: owned by the frontiers-and-keeps change |
| DOL.GS.RainbowSpriteBlue | 7 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.RainbowSpriteTan | 7 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.Trainer.SavageTrainer | 7 | yes |
| DOL.GS.RainbowSpriteGreen | 6 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.Recharger | 5 | no: an item service: whether 1.65 had it is unsettled; spawns as a plain creature |
| DOL.GS.Trainer.SeerTrainer | 5 | yes |
| DOL.GS.Trainer.VikingTrainer | 5 | yes |
| DOL.GS.DPSDummy | 4 | not classic: a test dummy: a developer's target |
| DOL.GS.Trainer.MysticTrainer | 4 | yes |
| DOL.GS.GameBountyMerchant | 3 | not classic: a bounty merchant: a later reward shop |
| DOL.GS.MidgardSITeleporter | 3 | not classic: a teleporter: Shrouded Isles travel the horse routes replace |
| DOL.GS.Scripts.OFTeleporter | 3 | not classic: a teleporter: Origin Fantasy convenience travel |
| DOL.GS.SnarlsAdd | 3 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.Trainer.RogueTrainer | 3 | yes |
| DOL.GS.AlchemistsMaster | 2 | yes |
| DOL.GS.ArmorCraftingMaster | 2 | yes |
| DOL.GS.EmblemNPC | 2 | yes |
| DOL.GS.FletchingMaster | 2 | yes |
| DOL.GS.GuildRegistrar | 2 | yes |
| DOL.GS.HitbackDummy | 2 | not classic: a test dummy: a developer's target |
| DOL.GS.Keeps.GuardMerchant | 2 | no: a keep guard: owned by the frontiers-and-keeps change |
| DOL.GS.Loken | 2 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.Scripts.OFMerchantHome | 2 | not classic: a home merchant of the Origin Fantasy server |
| DOL.GS.Scripts.Recharger | 2 | no: an item service: whether 1.65 had it is unsettled; spawns as a plain creature |
| DOL.GS.TailoringMaster | 2 | yes |
| DOL.GS.WeaponCraftingMaster | 2 | yes |
| DOL.GS.AccountVaultKeeper | 1 | not classic: an account vault: shared storage across characters |
| DOL.GS.Alina | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.Basilius | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.Boligar | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.ChiefTarek | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.Cronk | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.Dalgo | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.DaySpawn | 1 | yes |
| DOL.GS.EffectNPC | 1 | not classic: an effect carrier: a scripted visual, not a creature |
| DOL.GS.GiantLemer | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.GlacierGiant | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.Goretooth | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.HealDummy | 1 | not classic: a test dummy: a developer's target |
| DOL.GS.Hugi | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.MidGjalpinulva | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.Mortufoghus | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.NameRegistrar | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.Njessi | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.Oona | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.QueenMajor | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.RaumarikRevenant | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.RoyalTreasuryClerk | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.Runil | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.ScoutArgyle | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.Scripts.AtlasTrainer | 1 | not classic: a trainer of the Atlas server: a convenience service |
| DOL.GS.Scripts.InlandTeleporter | 1 | not classic: a teleporter: Live-era travel the horse routes replace |
| DOL.GS.Shredclaw | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.SimpleTeleporter | 1 | not classic: a teleporter: Live-era travel the horse routes replace |
| DOL.GS.Snarls | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.SpellCraftingMaster | 1 | yes |
| DOL.GS.Steinolf | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.Stripe | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.Trainer.MidgardRogueTrainer | 1 | yes |
| DOL.GS.Ulfketill | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.Valmak | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.Vasrem | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.WrethOfWinterArachite | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.WrethOfWinterCrab | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.WrethOfWinterIce | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.WrethOfWinterJotun | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.WrethOfWinterLich | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.WrethOfWinterOgre | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.WrethOfWinterRaumarik | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.WrethOfWinterScorp | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.WrethOfWinterSpider | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.Yar | 1 | no: behaviour unsourced: spawns as a plain creature |
| DOL.GS.ZritZrit | 1 | no: behaviour unsourced: spawns as a plain creature |

## Levelling gear

Midgard merchants (placements) selling Warrior gear in each five-level band. **none** marks a gap: a band where a Warrior needs that kind and no merchant sells it. Gaps are reported, not filled.

| band | 1h axe | 1h hammer | 1h sword | 2h axe | 2h hammer | 2h sword | shield | studded | chain |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1-5 | 17 | 9 | 21 | 11 | 11 | 11 | 13 | 26 | 19 |
| 6-10 | 17 | 9 | 21 | 11 | 11 | 11 | 13 | 26 | 22 |
| 11-15 | 17 | 9 | 21 | 11 | 11 | 11 | 13 | 26 | 22 |
| 16-20 | 17 | 9 | 21 | 11 | 11 | 11 | 13 | 26 | 22 |
| 21-25 | 17 | 9 | 21 | 11 | 11 | 11 | 13 | 22 | 15 |
| 26-30 | 7 | 7 | 7 | 9 | 9 | 9 | 13 | 5 | 6 |
| 31-35 | 2* | 2* | 2* | 2* | 2* | 2* | 8* | 5* | 1* |
| 36-40 | 2* | 2* | 2* | 2* | 2* | 2* | 8* | 5* | 1* |
| 41-45 | 2* | 2* | 2* | 2* | 2* | 2* | 8* | 5* | 1* |
| 46-50 | 2* | 2* | 2* | 2* | 2* | 2* | 8* | 5* | 1* |

## Later servers' stock lists

Merchants that are plain merchants by class but sell a later server's stock; they answer with the not-classic line.

| list | merchants | why |
| --- | --- | --- |
| OrbsAlbionArmor | 0 | an Atlas orb shop: a later server's currency |
| OrbsAlbionMagical | 0 | an Atlas orb shop: a later server's currency |
| OrbsAlbionWeapons | 0 | an Atlas orb shop: a later server's currency |
| OrbsHiberniaArmor | 0 | an Atlas orb shop: a later server's currency |
| OrbsHiberniaMagical | 0 | an Atlas orb shop: a later server's currency |
| OrbsHiberniaWeapons | 0 | an Atlas orb shop: a later server's currency |
| OrbsMidgardArmor | 1 | an Atlas orb shop: a later server's currency |
| OrbsMidgardMagical | 1 | an Atlas orb shop: a later server's currency |
| OrbsMidgardWeapons | 1 | an Atlas orb shop: a later server's currency |
| OrbsRespec | 0 | an Atlas orb shop: a later server's currency |
| Orbshiberniaweapons | 0 | an Atlas orb shop: a later server's currency |
| WorldAlbionMerchant | 0 | an Atlas server shop: dungeon drops sold over the counter |
| WorldHiberniaMerchant | 0 | an Atlas server shop: dungeon drops sold over the counter |
| WorldMidgardMerchant | 1 | an Atlas server shop: dungeon drops sold over the counter |
| launch_rewards_merchant | 1 | a launch-reward merchant of a later server |

## Loot

Midgard's creatures by the loot the data gives them (openspec `rules-loot`), counted by name; the last row counts placements.

| kind | count |
| --- | --- |
| creatures with named drops | 31 |
| their placements | 928 |
| XP items only (not classic) | 46 |
| linked only to empty tables | 323 |
| name-only tables | 3 |
| creatures with a one-time drop | 35 |
| placements on the fallback roll | 29004 |

## Quests

24 quests are authored in server/quests (the data quests are counted above).

## Towns

Midgard's towns, found from the world store's bind points and service NPCs, and whether each is ready to play (openspec `town-readiness`).

| town | zone | services | bind points | ready |
| --- | --- | --- | --- | --- |
| Haggerfel | Vale of Mularn | 24 | 1 | yes |
| Mularn | Vale of Mularn | 25 | 2 | yes |
| Fort Veldon | Vale of Mularn | 14 | 0 | yes |
| Svasud Faste | Vale of Mularn | 0 | 1 | yes |
| Vale of Mularn (12179, 16749) | Vale of Mularn | 0 | 1 | yes |
| East Svealand (4011, 22855) | East Svealand | 14 | 1 | yes |
| Audliten | East Svealand | 12 | 0 | yes |
| East Svealand (4418, 52770) | East Svealand | 10 | 0 | yes |
| Vasudheim | East Svealand | 28 | 1 | yes |
| East Svealand (40312, 21128) | East Svealand | 0 | 1 | yes |
| Huginfel | West Svealand | 21 | 3 | yes |
| Nalliten | Gotar | 8 | 0 | yes |
| Fort Atla | Gotar | 43 | 1 | yes |
| Galplen | Myrkwood Forest | 27 | 1 | yes |
| Gna Faste | Myrkwood Forest | 11 | 0 | yes |
| West Skona | Skona Ravine | 1 | 2 | yes |
| Svasud Faste | Uppland | 6 | 1 | yes |
| Malmohus (54722, 11898) | Malmohus | 0 | 1 | yes |
| Jordheim | Jordheim | 97 | 1 | yes |
| Aegir's Landing (44941, 44220) | Aegir's Landing | 44 | 1 | yes |
| Dyrfjell | Aegir's Landing | 17 | 1 | yes |
| Bjarken | Gripklosa Mountains | 27 | 3 | yes |
| Hagall | Faraheim | 31 | 1 | yes |
| Knarr | Munin Sound | 22 | 1 | yes |

## Creatures in the interiors

Spawns with a floor within 60 units of their height; the rest keep their imported height, where the converted layout leaves a piece out.

| interior | spawns | on a floor | without | aligned |
| --- | --- | --- | --- | --- |
| Jordheim | 200 | 192 | 8 | yes |
| Spindelhalla | 433 | 420 | 13 | yes |
| Vendo Caverns | 170 | 147 | 23 | yes |
| Varulvhamn | 487 | 368 | 119 | yes |
| Cursed Tomb | 221 | 199 | 22 | yes |
| Nisse's Lair | 368 | 200 | 168 | yes |
| Nyttheim | 0 | 0 | 0 | yes |
| Trollheim | 1087 | 558 | 529 | yes |
| Tuscaran Glacier | 384 | 263 | 121 | yes |
| Iarnvidiur's Lair | 509 | 420 | 89 | yes |
| Midgard's Darkspire | 0 | 0 | 0 | yes |
| Midgard's Glashtin Forges | 0 | 0 | 0 | yes |
| Midgard's Abandoned Mines | 0 | 0 | 0 | yes |

## Rules

| rule | status |
| --- | --- |
| ability.berserk | provisional |
| ability.charge | provisional |
| ability.danger-sense | provisional |
| ability.distraction | provisional |
| ability.engage | reference |
| ability.gained | documented |
| ability.guard | reference |
| ability.intercept | reference |
| ability.protect | reference |
| ability.quickcast | provisional |
| ability.target | reference |
| archery.abilities | provisional |
| archery.damage | provisional |
| archery.draw | provisional |
| archery.range | provisional |
| cast.decision | provisional |
| cast.heal | provisional |
| cast.interrupt | reference |
| cast.time | reference |
| character.class | reference |
| character.class-hunter | provisional |
| character.class-midgard | provisional |
| character.class-shadowblade | provisional |
| character.class-spiritmaster-bonedancer | provisional |
| character.class-thane-skald | provisional |
| character.creation | documented |
| character.endurance | provisional |
| character.health-regen | provisional |
| character.hit-points | reference |
| character.item-stats | documented |
| character.level-stats | documented |
| character.race-stats | documented |
| conc.end | provisional |
| conc.hold | reference |
| conc.pool | reference |
| condition.effectiveness | reference |
| condition.repair-price | provisional |
| condition.start | reference |
| condition.warning | provisional |
| condition.wear | provisional |
| crafting.quality | provisional |
| crafting.skill | provisional |
| crafting.success | provisional |
| crafting.time | provisional |
| creature.armour | reference |
| creature.blows | reference |
| creature.defences | documented |
| creature.hit-points | reference |
| creature.level-one | reference |
| creature.resists | documented |
| creature.stats | reference |
| creature.swing | reference |
| death.constitution | reference |
| death.healer | documented |
| death.loss | reference |
| death.pray | reference |
| death.release | reference |
| death.return | reference |
| experience.con | documented |
| experience.creature-value | documented |
| experience.group-grey | provisional |
| experience.group-share | provisional |
| experience.group-split | provisional |
| experience.kill | documented |
| experience.table | documented |
| falling.damage | provisional |
| falling.safe-fall | provisional |
| falling.water | provisional |
| ground.target | provisional |
| guild.form | provisional |
| guild.ranks | provisional |
| loot.generic | provisional |
| loot.money | provisional |
| loot.name-only | reference |
| loot.named | reference |
| loot.onetime | documented |
| loot.realm | reference |
| loot.xp-items | reference |
| los.cast | reference |
| los.cost | provisional |
| los.creature | reference |
| los.visible | provisional |
| melee.armour | documented |
| melee.base-damage | documented |
| melee.block | documented |
| melee.creature-proc | reference |
| melee.critical | reference |
| melee.evade | documented |
| melee.left-hand | provisional |
| melee.location | reference |
| melee.miss | documented |
| melee.miss-bonuses | reference |
| melee.order | reference |
| melee.parry | documented |
| melee.player-resist | reference |
| melee.style-cost | reference |
| melee.style-damage | documented |
| melee.style-spell | reference |
| melee.style-weapon | reference |
| melee.swing-speed | documented |
| melee.weapon-proc | reference |
| melee.weapon-skill | reference |
| movement.jump | provisional |
| movement.sprint | provisional |
| movement.swim | provisional |
| pet.charm | provisional |
| pet.level | reference |
| pet.minions | reference |
| poison.apply | reference |
| power.cost | reference |
| power.pool | reference |
| power.regen | provisional |
| quitting.delay | provisional |
| resting.seated | provisional |
| rez.sickness | reference |
| rez.spare | documented |
| rez.wait | reference |
| savage.buffs | provisional |
| savage.endurance-heal | provisional |
| savage.health-cost | documented |
| savage.taunt | provisional |
| spec.abilities | documented |
| spec.items | documented |
| spec.migration | documented |
| spec.points | reference |
| spec.training | documented |
| spell.area | provisional |
| spell.bolt-block | reference |
| spell.buff | reference |
| spell.buff-af | provisional |
| spell.buff-cda | reference |
| spell.buff-kinds | reference |
| spell.control-debuffs | reference |
| spell.damage | reference |
| spell.damage-add | reference |
| spell.damage-over-time | reference |
| spell.debuffs | reference |
| spell.haste | provisional |
| spell.heal | reference |
| spell.health-regen | provisional |
| spell.hit | reference |
| spell.life-transfer | reference |
| spell.lifedrain | reference |
| spell.mesmerize | reference |
| spell.mez-duration | provisional |
| spell.player-resist | reference |
| spell.regen-buffs | reference |
| spell.resist | reference |
| spell.resist-buff | reference |
| spell.slow | reference |
| spell.speed-enhancement | reference |
| spell.stun | reference |
| spell.wards | reference |
| start.town | documented |
| start.unsafe | provisional |
| stealth.detection | provisional |
| stealth.speed | reference |
| task.limits | provisional |
| task.reward | provisional |
| time.day-length | reference |
| time.night | reference |
