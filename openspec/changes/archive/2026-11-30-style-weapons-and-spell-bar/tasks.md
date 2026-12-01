# Tasks

## 1. Styles

- [x] 1.1 `rules.StyleWeaponOK` and `StyleWeaponNeeds`, table tests for the five scenarios, registry entry `melee.style-weapon`
- [x] 1.2 `computeBar` uses it; locked `bar` entries carry `nd`; a server test with a Savage's claws
- [x] 1.3 The styles window shows `nd` for a locked style
- [x] 1.4 `docs/protocol.md`: `nd`

## 2. Spell bar

- [x] 2.1 The stock spell bar shades a hit-point spell by hit points
- [x] 2.2 The server sends `recast` when a spell with a recast lands; protocol doc and a test
- [x] 2.3 Both spell bars darken a recasting slot and count down; a node test of the pure part
- [x] 2.4 Check in the browser with a Savage
  - Done 2026-11-30 with a test Savage at level 20: with the axe and shield both Hand to Hand styles read "needs a hand to hand weapon in each hand" (the Styles window cuts the line off); with a claw in each hand they are usable and on the quickbar. Nails of Kelgor (13 hit points, 5 s recast) cost health, was never shaded red with 0 power, and its slot darkened with a countdown for 5 s. Tasks 1.1-2.3 were built in d3d33c3; the protocol notes (1.4, 2.2) were missing and are added.
