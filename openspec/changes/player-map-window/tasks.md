# Tasks

## 1. Server and protocol

- [x] 1.1 `GroupMember` gains optional `x`,`y` (same-zone members only); documented in `docs/protocol.md`; protocol test for the fields and their omission.
- [x] 1.2 `groups.go` fills them and re-sends a changed position at most once per second while grouped; server test: two members in one zone see each other's position, a member in another zone has none.

## 2. Client

- [x] 2.1 `mapwin.js`: `worldToMap` (zone units to picture pixels, north up) and `shade` (atlas + heights to a canvas), with `mapwin.test.mjs` fixing a known point and heading.
- [x] 2.2 Window: picture, own arrow with facing, group marks with names, zoom by wheel and +/-, follow the player when zoomed, "no map" for interiors and zones without heightmap.
- [x] 2.3 `chrome.js`: enable `ToggleMap` and drop it from `MENU_WHY`; `ui.js`: wire the button, the `M` key (checking for a binding clash), remembered position.
- [x] 2.4 `net.js`: keep member positions from `group` messages.
- [x] 2.5 Plain panel fallback when `web/data/ui/` is absent.

## 3. Check

- [x] 3.1 `go test -short ./...` and every `web/*.test.mjs`.
- [ ] 3.2 In the browser: open the map in two or three outdoor zones and one interior, with and without `web/data/ui/`; confirm the arrow points where the character faces and a grouped second character appears.
- [ ] 3.3 Update the README/CLAUDE.md change list; `openspec validate player-map-window`.
