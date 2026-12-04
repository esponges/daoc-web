# Design: npc-talk-windows

## 1. Which stock window

The offer uses `interact` (text area `1000`, `HasHotspots`), which `web/talk.js` already draws. The install also has `new_quest` with Accept, Decline and reward icons; it is not used, because the offer here is prose with a clickable phrase.

## 2. The highlighted phrase

Quest `offer` text may hold one `[phrase]`. The client draws it highlighted and a click sends the existing `quest` / `accept` operation. Text without a phrase gets a closing line, "Will you [help]?", so the 
existing quest files work unchanged. No new quest field, and no multi-step conversation.

When the same talk already shows a greeting (trainer, healer), the offer follows it in the same window.

The plain fallback panel highlights the same phrase and keeps its Accept and Decline buttons.

## 3. Closing with distance

Three new server messages, in the style of `trainclose`: `questofferclose`, `healclose`, `craftclose`. Each is checked every tick with `inReach`, like `checkTrainer`. The offer remembers the giver NPC. `craftclose` is sent only for a window a master opened; the player's own window (Y) is left alone.

## 4. Reward choice

`journal` resends `questreward` for a quest waiting on a choice. Today the message is sent once, so a close button alone would strand the reward.
