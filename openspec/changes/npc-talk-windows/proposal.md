# Proposal: npc-talk-windows

## Why

- A quest offer opens in a plain panel, beside the stock talk window that trainers and healers use. It has no highlighted phrase to click, no close button, and it stays open however far the player walks. The `npc-interaction` spec already says quests are offered in the talk window.
- Walking away closes the merchant, trainer, vault and smith windows, but not the quest offer, the healer's talk or the craft window a master opened.
- The quest panel and the craft panel have no close button, and the plain loot panel has only "Take all".

## What Changes

- A quest offer is shown in the stock `interact` window, after the NPC's own words. The phrase that accepts it is highlighted in the prose and clickable. A Close button turns it down for now.
- The server tells the client to close the quest offer, the healer's talk and the master's craft window when the player leaves the NPC's reach, dies, or the NPC goes away.
- The quest journal, craft and loot panels get a close button.
- A reward choice stays open at any distance (it is already earned). If closed, the journal can open it again.

## Capabilities

### Modified Capabilities
- `quests`: how an offer is shown and accepted; a closed reward choice can be reopened.
- `npc-interaction`: NPC windows close with distance and by choice.

## Impact

`internal/server/world` (quests, services, crafting, zone), `internal/server/protocol`, `docs/protocol.md` (new messages only), `web/talk.js`, `web/quest.js`, `web/craft.js`, `web/loot.js`, `web/ui.js`, `web/net.js`.

The stock Quest Journal, Craft and reward windows stay in `stock-craft-and-quest-windows`; the offer moves here.
