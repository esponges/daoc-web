# Proposal: stock-trade-window

## Why

Trading works on the server, but it doesn't feel like the game. Today the trade is a plain HTML panel with a number box for copper, and it opens only with `/trade`. The 1.65-era manual ("Secure Trading", Mythic's *Dark Age of Camelot* manual, 2004) describes a different flow. You drag an item onto the other player's image to open the trade. You put money in by clicking a coin denomination and picking an amount with arrows. Both players press Accept, and a small light above Accept shows when the trade can be finalised. A timer restarts whenever an object is added or replaced, which resets the light. The install ships the window's art (`data/skin1/trade.bmp`, already converted to `skin1/trade.png`) and the quantity chooser (`value_chooser`, "Choose Quantity").

## What Changes

- **Opening a trade by dragging.** Dropping a pack item on another player's figure in the world opens a trade with them and puts the item in your offer. If a trade with them is already open, the item is just added. `/trade` with a target still works, as the manual's command list gives it.
- **The stock trade window.** With the converted interface, the trade is drawn over `skin1/trade.png`. Your offer is in the left pane and theirs is in the right. Each item is a row with a small icon, its name and its count, up to 10 per side. Under each pane, the five money boxes show mithril, platinum, gold, silver and copper. Between the two money rows sit the Accept and Cancel buttons and the accept light. The title bar reads "Trade with <name>", the close button cancels the trade, and the window moves and remembers where it was.
- **Adding and removing items.** A pack item dropped on the trade window is added to your offer. A click on a pack item while trading still adds it, too. Dragging one of your offered items out of the window takes it back, and so does a click on it.
- **Offering money the stock way.** With a trade open, a click on a coin in the pack's money row opens the stock Choose Quantity window for that denomination. Its arrows change the amount by 1, or by 10 with shift, up to what you hold. ACCEPT adds that amount to your offer. Money only goes up during a trade. To offer less, cancel and start again, since the manual gives no way to take coins back.
- **The accept wait and the light.** Any change to either offer clears both accepts, as it does today. It also starts a short wait, during which the server refuses Accept. The light is out during the wait and lit after it. The `trade` message gains an additive field with the time the wait has left. This field gets a new requirement in `player-trade`. The manual doesn't give the wait's length, so it is **provisional at 3 seconds**.
- **Right-click shows either side's items.** A right-click on any item in either pane opens the item summary window, which the manual mentions as Shift-I. The server answers a new delve source, `trade`.
- **Fallback.** Without `web/data/ui/`, the plain panel stays. It gains the wait (Accept greyed with a countdown) and the drop-on-player opening.

Out of scope: crafter Combine/Repair through the trade window (spellcrafting and alchemy combining aren't built yet), giving items to NPCs by dragging, and dropping money on a player without an open trade.

## Capabilities

### New Capabilities
_None._

### Modified Capabilities
- `player-trade`: opening by dropping an item on a player; adding items by dropping them on the window; money is only added to an offer; the accept wait after every change.
- `stock-ui-windows`: the trade window drawn from the skin's `trade` art; the Choose Quantity window for money; right-click on trade items opens the item summary window.

## Impact

- **Server:**
  - `internal/server/world/trade.go`: the money op refuses to lower an offer, and the accept wait.
  - `internal/server/world/delve.go`: the `trade` source.
  - `internal/server/protocol`: `Trade.Wait`.
  - `docs/protocol.md`, plus world and protocol tests.
- **Client:**
  - a new `web/tradewin.js` (stock window and value chooser, with pure helpers under node tests)
  - `web/pack.js` (drops outside the window, coin clicks)
  - `web/viewer.js` (finding the player under a screen point)
  - `web/social.js` (plain panel wait)
  - `web/ui.js` (wiring)
  - `web/uidemo.html` (sample window)
- **Compatibility:** the protocol changes are additive. The `money` op keeps its name and field. Today's client only ever sends the full amount, and it moves to sending the new total, so the server treating `cu` as the new total that may not drop below the current offer keeps both working.
