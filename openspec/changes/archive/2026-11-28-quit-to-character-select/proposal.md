# Proposal: quit-to-character-select

## Why

A player asked on 2026-11-28 for the stock way out of the game: in DAoC you type `/q`, your
character sits, and after some seconds you are back at the character selection. Here there was no
`/quit`; the only way out was closing the tab, which leaves the character in the world for the
disconnect grace if they were fighting.

## What Changes

- `/quit` and `/q` in chat: refused in combat and while dead; otherwise the character sits and a
  20 second countdown runs, told at 15, 10 and 5 seconds.
- Standing up (moving, jumping, attacking, casting, being hit) or a fight starting calls it off.
- When it runs out the server saves the character and sends a new `quit` message; the client closes
  the connection and goes to `login.html`, the character selection.
- A rule book entry, `rules-quitting`, provisional: Allakhazam's command list gives `/quit` or `/q`
  (and `/QTD` straight to desktop), no timer; the 20 seconds and the sitting are the project's, from
  the player's description of the stock client.

## Impact

- `internal/server/rules/quitting.go`, `internal/server/world/quit.go`, the command table, `standUp`.
- Protocol: the `quit` message (additive), documented in `docs/protocol.md`.
- `web/net.js`, `web/viewer.js`.
