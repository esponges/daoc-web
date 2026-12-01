## Why

Every character should have a map. The menu bar's MAP button (`ToggleMap`) is greyed with "The map is not built yet", and a player who leaves a town has nothing to tell them where they are in the zone. The install holds no per-zone map pictures (its `maps/` holds only `no_map.png` and `z163.png`; `isles/*map.png` are realm overview art), so the picture has to be drawn from our own converted zone data.

## What Changes

- A map window opened by the menu bar's MAP button and the `M` key, for every character (not an admin tool).
- The picture is drawn in the browser from the zone's converted `atlas.png` (top-down ground colour) shaded by `heights.u16`; north up, matching the compass. Nothing new is converted and no picture is stored.
- Marks on the map: your position and facing, your group members who are in the zone, and the zone's name. Zoom in and out with the wheel or +/- buttons; the map follows you when zoomed.
- Interiors and zones without a heightmap show the stock `no_map.png` ("no map for this place") and still list the zone name.
- Built-in plain panel when `web/data/ui/` is absent; the stock frame and buttons when it is present.
- Additive protocol change: `group` members gain optional `x`, `y` (zone units) when in the same zone.

## Capabilities

### New Capabilities
- `player-map`: the map window: what it draws, its marks, zoom, and its fallbacks.

### Modified Capabilities
- `groups`: the group message carries each in-zone member's position so the map can mark them.
- `hud-chrome`: the MAP button is enabled and opens the map window.

## Impact

- `web/`: new `mapwin.js` (+ `mapwin.test.mjs`), `chrome.js` (enable `ToggleMap`), `ui.js` (window wiring, `M` key), `net.js` (store member positions).
- `internal/server/protocol`, `internal/server/world/groups.go`: optional member `x`,`y`; `docs/protocol.md`.
- No converter changes, no committed game data. Out of scope: the realm war map (`ShowWarMap`), world/region overview maps, NPC and monster dots, map pings.
