# Tasks: item-info-windows

## 1. Server: summary lines

- [x] 1.1 Add `Mini []string \`json:"mi,omitempty"\`` to `protocol.DelveInfo`. Add a protocol test that an old-shape message still decodes and `mi` round-trips.
- [x] 1.2 In `world/delve.go` `itemInfo`, build at most seven short lines:
  - level
  - DPS and speed, AF and absorption, or shield size
  - quality
  - condition
  - damage type or armour kind
  - the first bonus
  - poisoned
- [x] 1.3 World tests: a held weapon and a held armour piece give the expected `mi`; spells and styles give none. Every path in `Zone.Delve` sends exactly one `delveinfo` or one `err`.
- [x] 1.4 Document `mi` under "Delve" in `docs/protocol.md`.

## 2. Client: routing delve replies

- [x] 2.1 Add `createDelveRouter()` to `web/delve.js`: `push(dest)`, and `next()` on each `delveinfo` or `err` with code `delve`, defaulting to `'log'`. Node tests cover:
  - ordered replies
  - a refusal between two delves
  - a spell delve between two item delves
- [x] 2.2 In `ui.js`, route `delveinfo` through it. Pack and doll right-clicks push `'window'` only when the stock item info window exists; everything else pushes `'log'`.

## 3. Client: MiniInfo and Info windows

- [x] 3.1 New `web/iteminfo.js` with pure `miniLines(info)` (label index per line, capped at seven) and `infoText(info)`, plus node tests.
- [x] 3.2 `createStockItemInfo(doc, data, { mover, colorFor })` builds both windows from `MiniInfo` and `Info` with `buildWindow`, hidden:
  - name con-coloured in label 0
  - large icon from the inventory item's `itemIcon`
  - REPAIR, CRAFT, SALVAGE and the use list not drawn
  - the frame grown to fit the INFO row
  - close buttons hide each window
- [x] 3.3 `show(info, item, anchor)`: opens or refills MiniInfo beside the anchor on first open (clamped to the screen, then remembered by the mover), and refills Info if it is open. INFO opens Info with the title and every `ln` line.
- [x] 3.4 Wire it in `ui.js` only when `stock` is present. The fallback keeps writing to the log.
- [x] 3.5 Add sample MiniInfo and Info windows to `web/uidemo.html`.

## 4. Client: drop on the doll

- [x] 4.1 Add a pure `dollDrop(item, toSlot)` to `web/pack.js` (`'move'` or `'auto'`), with node tests: armour on its own slot or another, a weapon on the right hand, left hand and boots, a shield on the left hand, arrows on a quiver slot.
- [x] 4.2 In the drag `up` handler, a pack-sourced drop on a worn cell uses `dollDrop`. A drop on the doll area outside any cell (y < 270) gives `'auto'`. Add `onAutoEquip(from)` and map it to `net.equip(from, -2)` in `ui.js`.
- [x] 4.3 Update the cell tooltips to mention dropping on the doll.

## 5. Verify

- [x] 5.1 `go test ./...` and `node --test web/`.
- [ ] 5.2 In the browser, with the converted UI:
  - right-click a pack item and a worn item: MiniInfo shows the right icon, name colour and lines
  - INFO opens Info, and it scrolls
  - both close
  - right-clicking a second item refills both
  - spells still delve to the log
- [ ] 5.3 In the browser: drop a sword on the doll's background while wearing another (swap into the source slot); drop a helm on the boots slot; drop bread (refusal shown); drop a left-hand axe on the left hand.
- [ ] 5.4 Move `web/data/ui/` aside: the plain pack delves to the log and nothing errors. Put it back.
