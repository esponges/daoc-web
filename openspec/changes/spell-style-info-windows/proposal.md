# Proposal: spell-style-info-windows

## Why

- `item-info-windows` made a right-click on a pack or worn item open the stock summary window (`MiniInfo`), with an INFO button for the full details (`Info`). Spells and styles still write theirs to the chat log, where combat lines push them away.
- A buff or debuff on you has only a hover tooltip with its name. Nothing says how much it gives or who cast it. Abilities can't be asked about at all: a right-click on one in a quickbar does nothing, although its tooltip promises more information.

## What Changes

- With the converted interface, a right-click opens the same summary window, with the same INFO button, on:
  - a **spell**: Spells window, quickbars, and the buffs listed in the Concentration window
  - a **style**: Styles window and quickbars
  - an **ability**: Skills window and quickbars
  - an **effect**: a buff or debuff in your effects row or in the pet window
  - an **item** in a shop, on a corpse or in the vault, which still goes to the log today
- The server sends summary lines (`mi`) for spells and styles too. A style's details also gain its opening ("after a parry", "from behind"), and a spell's effect is put in words ("Strength +44") instead of the database's type name.
- `delve` gains two sources, `ability` and `effect`. Each entry of the effects lists gains a number, `id`, to ask about it by. All of this is additive.
- Without the converted interface, all of these write to the chat log, including the new ability and effect details.

Not included: cancelling a buff from the effects row, summaries on hover, and asking about effects on your target or group members.

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `stock-ui-windows`: every right-click for details opens the summary window; what the summary holds for a spell, style, ability and effect.
- `game-hud`: the effects row answers a right-click.
- `pets`: so do the pet window's effects.

## Impact

- Server: `internal/server/world/delve.go`, `effects.go` and `pets.go`, `internal/server/protocol`, `docs/protocol.md`, with protocol and world tests.
- Client: `web/iteminfo.js`, `delve.js`, `ui.js`, `viewer.js` (effects row), `quickbars.js`, `charwin.js`, `conc.js`, `petwin.js`, `shop.js`, `loot.js`, `vault.js`, `uidemo.html`.
- No rule changes: the windows only describe what the server already does.
- Archive `item-info-windows` first. Both changes modify "Right-click delves", and this one's text builds on that one's.
