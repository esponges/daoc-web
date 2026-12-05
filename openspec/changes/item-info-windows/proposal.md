# Proposal: item-info-windows

## Why

- Right-clicking an item in the pack or on the paper doll writes its delve into the chat log. The stock client opens a small summary window there instead (`MiniInfo`): the name in its con colour, the big icon, the level and a few key numbers. Its INFO button opens the full `Info` window. Both templates are already in the converted layout, and both have a close button.
- To wear a pack item, the player has to drop it on exactly the right worn slot, or click it. In the stock client, dropping it anywhere on the doll wears it, and the item that was there goes back to the pack.

## What Changes

- A right-click on an item in the pack or on the doll opens the stock `MiniInfo` window by the cursor. It shows the item's name in its con colour, its large icon, and up to seven short lines: level, damage and speed or armour factor and absorption, quality, condition and so on. Its INFO button opens the stock `Info` window, titled with the item's name and holding every delve line. Each window closes with its close button. Right-clicking another item replaces what both windows show. Only one of each is open at a time.
- The server's `delveinfo` gains an additive field `mi`, holding the short summary lines. The full `ln` lines don't change, and other clients ignore the new field.
- Dropping a pack item on the doll wears it in its proper slot. The doll means anywhere on it: its background, or a worn slot the item doesn't fit. If that slot was already in use, the worn item swaps into the pack slot the new one came from. A drop on a worn slot the item does fit still moves it there, as it does today (left hand, quiver slots).
- Spells, styles, shop and loot rows still delve to the chat log, and so does everything when the converted interface is absent. The plain pack panel doesn't change.

## Capabilities

### Modified Capabilities
- `stock-ui-windows`: right-click on a pack or worn item opens MiniInfo and Info instead of writing to the log. Both windows join the list of windows built from their own templates.
- `game-hud`: a pack item dropped anywhere on the paper doll is worn, swapping out what was there.

## Impact

`internal/server/world/delve.go` (summary lines), `internal/server/protocol` (`DelveInfo.Mini`), `docs/protocol.md`, a protocol or world test. On the client: a new `web/iteminfo.js`, `web/pack.js` (doll drop, right-click hook), `web/ui.js` (wiring) and `web/uidemo.html` (sample windows). No new messages, and the swap needs no server change: `equip` with `to = -2` already auto-equips and swaps.
