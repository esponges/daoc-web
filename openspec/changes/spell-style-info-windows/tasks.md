# Tasks: spell-style-info-windows

## 1. Protocol

- [x] 1.1 Add `id` to `EffectView`, and the `delve` sources `ability` (`id` is the ability's name) and `effect` (`id` is the effect's number as text). Verify: a protocol test round-trips both, and an effects message without `id` still decodes.
- [x] 1.2 Update "Delve", `effects` and `pet` in `docs/protocol.md`, including that spells and styles now send `mi`.

## 2. Server: descriptions

- [x] 2.1 Add `effectText(spell)` and use it in `spellInfo`. Verify: a table test for stat, armour, resist, speed, haste, regeneration, damage over time and control types, and a test that every type the server acts on is worded without its raw type name.
- [x] 2.2 Fill `mi` for spells, in the design's order. Verify: world tests for a damage spell, a timed buff and a song, each at most seven lines.
- [x] 2.3 Add the opening to a style's `ln` and fill its `mi`. Verify: world tests for a parry style, a positional style and a chain style.
- [x] 2.4 Number effects when first sent, for players and pets, and answer `from: "effect"` from the player's own effects, then their pet's. Verify: world tests for another player's buff, stealth, resurrection sickness, a pet's buff, an ended effect (refused) and another player's pet (refused).
- [x] 2.5 Add the ability texts and answer `from: "ability"`. Verify: world tests for Guard II in any letter case and an ability the character lacks (refused), and a test that every ability the server acts on has a text.
- [x] 2.6 Extend the test that every delve gets exactly one `delveinfo` or one `err` to the new sources.
- [x] 2.7 Let loot be asked about from as far as it can be taken (450 units): it used the shorter distance for talking to an NPC, so an open loot window could refuse. Verify: a world test at both sides of the limit.

## 3. Client: windows and routing

- [x] 3.1 Change `show` in `web/iteminfo.js` to take an icon reference and an anchor rectangle. Move the pack and doll to it. Verify: `iteminfo.test.mjs` and `pack.test.mjs`.
- [x] 3.2 Pass the clicked rectangle through the lists' and trees' `onContext` and each window's `onDelve`.
- [x] 3.3 In `ui.js`, send a target with every delve: spells, styles and abilities (windows and quickbars), concentration rows, shop, loot and vault. Verify: node tests that each `onDelve` gives the right source, id and picture.

## 4. Client: new places to right-click

- [x] 4.1 Abilities: the Skills window's list, the quickbars and the plain sheet. Add the right-click hint to their tooltips.
- [x] 4.2 The effects row in `viewer.js`: stock icons and plain badges. The browser's own menu never shows.
- [x] 4.3 The pet window's effects, stock and plain, and the Concentration window's rows, stock and plain.
- [x] 4.4 Add a sample spell, style, ability and effect to `/uidemo.html?w=items`.

## 5. Verify

- [x] 5.1 `go test ./...` and the node tests in `web/`.
- [x] 5.2 In the browser, `/uidemo.html?w=items`: the longest lines fit or are shortened.
- [x] 5.3 In the browser on a scratch server: right-click a spell, style and ability from their windows and the quickbars; a buff and a debuff in the effects row; a concentration buff; a pet's buff; a shop, loot and vault item. Each shows the right picture and lines, INFO opens and refills, and nothing goes to the log.
- [x] 5.4 Shift+Right-click still clears a quickbar slot, and a right-click on an effect doesn't turn the camera.
- [x] 5.5 On a scratch server whose `web/` copy has no `data/ui/`: spell, style, ability, effect, concentration buff, pet buff, shop and vault item write to the log and nothing errors. (Loot there was not clicked: its request is unchanged and the server side has a test.)
