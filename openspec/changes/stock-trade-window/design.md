# Design: stock-trade-window

## Context

- **Server** (`world/trade.go`): a trade is two players, each with pack slots, money and an `ok` flag. `TradeOp` handles `open` / `add` / `remove` / `money` / `accept` / `cancel`. Any change clears both `ok`. `commitTrade` moves everything in one store transaction. `checkTrade` runs each tick and cancels on range (512), death, combat or logout. `money` currently sets the offer to `cu`.
- **Protocol:** `trade` gives `with`, `mine` and `theirs` (`{items, mo, ok}`, items as in `inv`, each with its pack `slot`). `tradeclose` gives `done` and `why`.
- **Client:**
  - `web/social.js` `createTrade` is the plain panel. `ui.js` opens the pack next to it, and while a trade is open, a pack click sends `add`.
  - `web/pack.js` handles drags. A drop that misses every cell, and isn't on the doll, is ignored today. The money labels along the bottom are display-only.
  - Picking is in `viewer.js`'s click handler: a ray from the eye goes through the pixel, then `pickNPC` runs over `remote.views` players. `createUI` is built inside the viewer and gets callbacks as options.
- **Stock art:** `skin1/trade.png` is 384×256, with no XML layout, so positions are measured from the art as `pack.js` does for the doll. Measured from the art:
  - the title strip: y 0–18, close box at the top right
  - left pane: x 4–180, y 20–212
  - right pane: x 200–376
  - five money boxes under each pane: y ~222–236, coin pictures at y ~244
  - an empty middle strip between the money rows: x ~165–220, y 212–256
- **Stock chooser:** `value_chooser` (`ValueChooser`, 128×96) is in the converted layout. It has a title label "Choose Quantity", `value_item_title` (brit9), left and right arrow buttons, a `value_chooser_qty` scalar, and ACCEPT and CANCEL.
- **Delve routing:** `net.delve(from, what, pic, el)` routes the answer to the item summary window when the stock UI is there.

## Goals / Non-Goals

**Goals:**
- the trade flow in `specs/player-trade`
- the window and chooser in `specs/stock-ui-windows`
- the plain panel kept working as the fallback

**Non-Goals:**
- Combine and Repair buttons (spellcraft, alchemy, repair for others)
- dropping items on NPCs
- giving money without a trade
- a ghost of coins following the cursor: the chooser adds straight to the open trade, with no drop step
- changing the trade range, the 10-item limit or the commit rules

## Decisions

**1. The accept wait lives on the server.**
- `trade` gains `waitUntil` (zone time). It is set to `now + TradeWait` (3 s) when the trade opens and on every change that clears the accepts.
- `accept` before it is refused with `err` code `trade`.
- `sendTrade` adds `wait` (milliseconds left, `omitempty`) to `Trade`.
- When the wait ends, the server sends `trade` again, so both windows light without a client clock. A per-trade `relit` flag is checked in `checkTrade`, which already runs each tick.
- *Why the server:* it decides everything (CLAUDE.md), and a client-only timer would let a modified client accept a swap made a moment before.
- *Alternative:* the client counts down `wait`. That is kept only for the plain panel's countdown text. The light still follows the server's resend.
- `TradeWait` is a named constant in `world/trade.go`, marked provisional with the manual as its source. It isn't a formula, so it gets no `rules-*` entry.

**2. Opening by a drop: the client sends two requests.**
- On a drop on a player, the client sends `open` with that player's id, then `add` with the slot once the first `trade` message naming that player arrives. It does this through a one-shot pending slot in `ui.js`.
- If a trade with that player is already open, it sends `add` straight away. If one with someone else is open, it sends nothing and writes "You are already trading."
- *Why:* no protocol change. A refused `open` comes back as `err` `trade` and clears the pending slot.
- *Alternative:* `open` with an extra slot. Rejected: `slot` 0 is a valid pack slot, and the field is `omitempty`, so it would need a new field. The gain is small.

**3. Finding the player under a point.**
- The viewer's ray code moves into a helper `rayAt(clientX, clientY)`.
- `createUI` gets `playerAt(x, y)`, which returns the `{id, name}` of a living other player the ray hits (`pickNPC` over `remote.views` players), or null.
- `pack.js` gains `onDropOut(slot, x, y)`, called for a pack-slot drop that hits no cell, isn't on the doll and isn't on the trade window.
- `ui.js` asks the trade window first (`tradeWin.contains(x, y)` gives `add`), then `playerAt`.

**4. Money is a new total, never lower.**
- The client sends `money` with `cu` set to its current offer plus the chosen amount.
- The server refuses `cu` below the side's current money ("You cannot take money back; cancel the trade instead.") and above what the player holds (as today).
- This keeps the message as it is. Today's client never lowers its offer, so it keeps working.

**5. `web/tradewin.js`, the stock window.**
- `createStockTrade(doc, data, { onOp, onDelve, mover })` builds the window over the art, hidden.
- Its pure helpers are tested in node:
  - `tradeRows(side)`: the label and icon of each row
  - `paneAt(x, y)`: which pane a point in the window falls in
  - `lightOn(m)`: false while `wait > 0`
  - `chooserMax(money, offered, unit)`
- **Rows:**
  - 10 rows of 16 px icons at a 18 px pitch inside each pane, with the name in `arial9` as the pack draws it.
  - Your rows can be dragged out (`remove`) or clicked (`remove`).
  - Right-click on any row calls `onDelve(side, slot, el)`.
- **Money:** `coins(mo)` from `pack.js` goes into the five boxes under each pane.
- **Buttons:**
  - Accept and Cancel are stock `button_large` sprites stacked in the middle strip, using `button()` from `uiwin.js`.
  - The light is a small lit or unlit image above Accept. Since `trade.bmp` has none, it uses the layout's `green_full_small` / `green_back_small` status pieces.
  - The other side's accept tints their money row with the art's highlight colour, and the title reads "Trade with Bjorn — accepted".
- **Moving:** the window is `makeMovable(root, 'trade', 18)`. The close box (top right, 16×16) sends `cancel`.
- `contains(x, y)` reports whether a screen point falls in the window.

**6. The chooser.**
- `createValueChooser(doc, data, { mover })` uses `buildWindow(doc, data, 'value_chooser')`.
- `open({ title, max, onAccept })` sets `value_item_title` to the denomination name, and the arrows step ±1 (Shift ±10) within 0..max.
- `pack.js` gains `onCoin(i)` for a click on money label `i` (0 is mithril, 4 is copper). `ui.js` opens the chooser only while a trade is open. Its unit is `[1e8, 1e6, 1e4, 100, 1][i]`.

**7. The `trade` delve source.**
- `Delve` with `from: "trade"`, `id: "mine"|"theirs"` and `slot` (the offering player's pack slot) looks up that player's item if the slot is in their current offer. Otherwise it gives the usual refusal.
- The client passes the row's icon and element to `net.delve`, so the summary window opens beside the row.

## Risks / Trade-offs

- **Pane layout comes from memory:** your offer on the left is from memory of the old client, and the manual's picture can't be read here. → It is one constant in `tradewin.js` (`MINE = 0`), checked against a screenshot if one turns up.
- **The wait's length is a guess:** 3 s is provisional. → One constant. The spec names it provisional, so a source can change it later.
- **No light in the art:** borrowing a status piece for the light may look off. → Check it in the browser against the art. Fall back to a 6 px circle drawn in the skin's gold if it clashes.
- **Picking players behind a window:** a drop over a window that covers a player hits the window, not the player. `elementFromPoint` decides first, which matches the stock client's top-most-wins.

## Migration Plan

None. The protocol additions are additive, and old clients keep working. The server's refusal to lower money affects no existing client path.
