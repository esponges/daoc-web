# Tasks: stock-trade-window

## 1. Server: the accept wait, money and the trade delve

- [x] 1.1 Add `Wait int64 \`json:"wait,omitempty"\`` (milliseconds) to `protocol.Trade`. Add a protocol test that an old-shape `trade` still decodes and `wait` round-trips.
- [x] 1.2 In `world/trade.go`:
  - add `TradeWait` (3 s, a provisional constant citing the manual)
  - add `waitUntil` and `relit` to `trade`
  - set the wait on open and on every change that clears the accepts
  - refuse an early `accept` with "The trade has just changed. Look it over before accepting."
  - `sendTrade` fills `wait`
  - `checkTrade` resends `trade` once when the wait ends

  World tests: accept during the wait is refused and the accept stays clear; accept after the wait goes through; a change restarts the wait; one resend at expiry.
- [x] 1.3 `money` refuses `cu` below the side's current offer with "You cannot take money back; cancel the trade instead." World test: 2 gold then 1 gold is refused, and 2 gold then 2 gold 50 silver is accepted.
- [x] 1.4 Add the `trade` source to `Zone.Delve`: `id` `mine`/`theirs` and `slot`, answered only when that slot is in that side's current offer. World tests: delving the other side's offered item works; delving a slot not offered, or with no trade open, gives the refusal.
- [x] 1.5 `docs/protocol.md`: document `wait`, the money rule, the `trade` delve source and the open-then-add drop flow under "Trade" and "Delve". Check with `go test ./internal/server/...`.

## 2. Client: the plain panel and opening by a drop

- [x] 2.1 `web/social.js`:
  - `tradeView` gains `wait` and `canAccept`
  - the plain panel greys Accept and shows "Accept in N s" while `wait > 0`
  - its money box sends the current offer plus what was typed

  Node tests in `web/social.test.mjs` cover the wait and the money total.
- [x] 2.2 `web/viewer.js`: pull the click ray into `rayAt(x, y)` and pass `playerAt(x, y)` (a living other player, as `{id, name}`, or null) to `createUI`. Check that click-targeting still works in the browser.
- [x] 2.3 `web/pack.js`:
  - add `onDropOut(slot, x, y)` for a pack drop that hits no cell and isn't on the doll
  - add `onCoin(i)` for a click on money label `i`

  Node tests with a fake document: a drop off the window calls `onDropOut`, and a drop on the doll still auto-equips.
- [x] 2.4 `web/ui.js`: route a drop:
  - on the trade window: `add`
  - on a player you're trading with: `add`
  - on another player with no trade: `open`, then `add` with a pending slot when the first `trade` names them, cleared on `err` `trade`
  - on a player while trading with someone else: "You are already trading."

  Do the same for the plain pack's cells. Check it in the browser with two clients (two tabs, two characters).

## 3. Client: the stock trade window and chooser

- [x] 3.1 Add `web/tradewin.js` with the pure helpers `tradeRows`, `paneAt`, `lightOn` and `chooserMax`, with node tests:
  - rows capped at 10
  - a point in each pane and in the middle strip
  - the light off while waiting
  - the chooser max with part of the money already offered
- [x] 3.2 Add `createStockTrade(doc, data, { onOp, onDelve, mover })` over `skin1/trade.png`:
  - item rows (icon, name, count), with drag-out or click to remove and right-click to delve
  - five coin boxes per side, from `coins()`
  - `button_large` Accept and Cancel, the light, and the other side's accepted mark
  - the title, a movable title strip, the close box sending `cancel`, and `contains(x, y)`
- [x] 3.3 Add `createValueChooser(doc, data, { mover })` from `value_chooser`:
  - the denomination title
  - ±1 arrows, ±10 with Shift, clamped to 0..max
  - ACCEPT calls back with the amount; CANCEL closes

  Node test of the clamping through the pure helper.
- [x] 3.4 Wire it in `web/ui.js`:
  - the stock window replaces the plain panel when `stock` is present
  - the pack's `onCoin` opens the chooser only while trading, and ACCEPT sends `money` with offer + amount × unit
  - right-click on a trade row goes through `net.delve('trade', …)` to the item summary window
- [x] 3.5 Add a sample trade window (two offers, one side accepted, the light out) and the chooser to `web/uidemo.html`. Look at both in the browser against the art, and adjust the measured positions until the rows, coin boxes and buttons sit in the art's boxes.

## 4. Integration

- [x] 4.1 Run the full trade in the browser with two characters:
  - open by dropping an item on the other player
  - add an item by dropping it on the window
  - add gold through the chooser
  - watch the light go out and come back after each change
  - delve the other side's item
  - accept on both sides, and check that the items and money moved
- [x] 4.2 Fallback: move `web/data/ui/` aside temporarily and run the same trade with the plain panel (drop on a player, countdown on Accept). Put the folder back.
- [x] 4.3 Run `go test ./...` and the node tests (`node --test web/`). Run `openspec validate stock-trade-window --strict`.

## Workflow follow-up

- Archive the change after review, syncing `player-trade` and `stock-ui-windows`.
