# Design: item-info-windows

## Context

- `web/pack.js` handles right-click with `onDelve(slot)`, and `ui.js` turns that into `net.delve('inv', { slot })`. Every `delveinfo` reply goes through `delveEntries` into the chat log. The message carries no request id. Replies come back in order on the one socket, and a refused delve comes back as `err` with `code` `delve`.
- `pack.js` drag: `slotAt` finds the `[data-slot]` cell under the pointer. A drop on another cell sends `onMove(from, to)`, which becomes `net.equip(from, to)`. A drop anywhere else is ignored.
- Server: `MoveItem` already swaps when the target worn slot is in use, and checks fit, class and left hand. `equip` with `to = -2` calls `AutoEquip`, which looks up `wornSlot` and calls `MoveItem`. So "drop on the doll swaps" needs no server change.
- The converted layout has `MiniInfo` (144×114, `dlg_sm_title_noresize`) and `Info` (300×448, resizable). Both have `CloseButton=true`.
  - MiniInfo: label 0 (`brit9`, the name, at 5,10); a large icon at 4,24; labels 1–3 beside the icon (39,24 / 35 / 46); labels 4–7 below (5,57 to 5,90). It also has INFO at 6,111, REPAIR, CRAFT, SALVAGE, and a use list.
  - Info: an `info_title` label and a `generic_textarea`.
- `buildWindow(doc, data, id, opts)` in `uiwin.js` builds a stock window by its id and gives access to its controls. The mover in `uimove.js` handles dragging and remembers positions.

## Goals / Non-Goals

**Goals:**
- Right-click on a pack or worn item opens MiniInfo. INFO opens Info. Both close, and both are reused for the next item.
- A drop on the doll wears the item, swapping out what was there.
- Fallback: without `web/data/ui/` nothing changes (log delve, plain pack).

**Non-Goals:**
- REPAIR, CRAFT, SALVAGE and the use list in MiniInfo. Repair and salvage are separate mechanics, and the buttons stay hidden until they're built.
- Summary windows for spells, styles, shop or loot rows. These stay in the log. They're easy to add later with the same module.
- A drop from the vault or a quiver window onto the doll.

## Decisions

**1. The server writes the summary lines (`mi`).** `itemInfo` in `world/delve.go` gains a short list, at most seven lines of at most about 22 characters, matching the label widths:
- `Level 12`
- a weapon's `DPS 4.2  Spd 3.7`, or armour's `AF 14  Abs 10%` (a shield gives its size)
- `Quality 85%`
- `Condition 92%`
- then the damage type or armour kind, the first bonus line, and `Poisoned` if it is.

Lines 1–3 go beside the icon and the rest below it.
- *Why the server:* it owns the item facts. `ln` is prose made for the log, and parsing it back on the client would tie the two together.
- *Alternative:* build the summary from `ln` on the client. Rejected, as above.

`mi` is additive and has `omitempty`. It is filled only for items, never spells or styles. It goes in `docs/protocol.md`, with a world test for a weapon and an armour piece.

**2. Routing replies: a FIFO of where each delve goes.** Since `delveinfo` carries no id, `ui.js` keeps a queue of destinations, `'window'` or `'log'`. Each `net.delve` pushes one, and each `delveinfo` or `err` with code `delve` shifts one. The queue lives in a small pure helper (`createDelveRouter`) with node tests: ordered replies, a refusal in the middle, a spell delve between two item delves.
- *Alternative:* add a request id to `delve` and `delveinfo`. That is additive too, but it touches the server for something order already guarantees.

**3. A new `web/iteminfo.js`.** `createStockItemInfo(doc, data, { mover, colorFor })` builds both windows hidden and returns `show(info, item, anchor)`, `close()` and `isOpen`.
- `show` fills MiniInfo. The name goes in label 0, con-coloured. The icon comes from the item's `itemIcon` (the inventory item, looked up by slot, so the icon follows the `iconMap` rule). `mi` lines go in labels 1–7. It also keeps the full message for INFO.
- If Info is open, `show` refills it too.
- REPAIR, CRAFT, SALVAGE and the use list aren't drawn, and the window is cut just below the INFO row.
- Placement: the first open goes beside the anchor cell, kept on screen with `clampToScreen`. After that, the window stays where the player left it, and is remembered through the mover like other windows.
- The module exports pure helpers for tests: `miniLines(info)` (the label each line goes to) and `infoText(info)`.

**4. Doll drop in `pack.js`.** In the drag `up` handler, when the drag started from a pack slot (`< PACK_SLOTS`):
- A drop on a worn cell goes through a pure helper, `dollDrop(item, toSlot)`, which returns `move` or `auto`. It returns `move` when the cell is a place the item's kind can go, and `auto` otherwise:
  - armour: its own `w`
  - a weapon: right hand, left hand or ranged
  - a shield: the left hand
  - arrows and bolts (`ot` 43–46 or kind `misc` in the quiver range): the quiver slots
- `move` sends `onMove(from, to)` as today. The server still refuses a weapon its class can't hold in that hand.
- A drop inside the doll area that isn't a cell also gives `auto`. The doll area is the root above the first pack row, y < 270.
- `auto` sends `onAutoEquip(from)`. `ui.js` maps it to `net.equip(from, -2)`, and the server picks the slot and swaps.
- A drag from a worn slot keeps today's behaviour.
- *Alternative:* send every doll drop as auto-equip. Rejected: it would break the left hand and the four quiver slots, where the player chooses.

## Risks / Trade-offs

- **MiniInfo height.** The template says 114, but INFO sits at y 111. The stock client must grow the window when the buttons show. We draw it 144×136 by stretching the nine-slice frame, and check it in the browser against `/uidemo.html`.
- **Summary contents are our own choice.** The install's XML names the adapters (`mini_info_string0`–`7`) but not what goes in them. The lines above are a reasonable reading of the 1.65 window, and are easy to change on the server.
- **Queue drift.** If the server ever answered a delve twice or not at all, the queue would misroute. Every path in `Zone.Delve` sends exactly one `delveinfo` or one `err`, and a test pins that.
- **`dollDrop` hints.** The client only chooses between "this slot" and "you pick". The server checks both, so a wrong hint costs at worst a refusal message instead of an auto-equip.
