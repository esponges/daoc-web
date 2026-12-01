## Context

`ToggleMap` exists in the stock menu bar and the character window layouts, but `chrome.js` greys it ("The map is not built yet"). The install has no per-zone map pictures: `maps/` holds `no_map.png` and `z163.png`, and `isles/*map.png` and `map_icons.png` are realm overview art and icon sheets. The stock layout has no map window template (only the button events). Each outdoor zone already ships `atlas.png` (the ground colour in heightmap row order, `atlas row 0 = heightmap row 0`) and `heights.u16`, which the viewer loads in `loadOutdoor`.

## Goals / Non-Goals

**Goals:** a map for every character, from data we already convert; position, facing, group members, zoom; plain fallback.
**Non-Goals:** the realm war map, region or realm overview maps, NPC/monster dots, pings, waypoints, interiors' floor plans.

## Decisions

1. **Draw the picture client-side from `atlas.png` + `heights.u16`.** The atlas is already a top-down ground colour; a hillshade from the heightmap (light from the north-west) multiplied in gives relief. Drawn once per zone into an offscreen canvas at up to 1024 px, then scaled for zoom. Alternative: a converter step writing `map.png` per zone: rejected, it adds a conversion run over every zone for no gain, and the data is already loaded in the page.
2. **Orientation.** The viewer's heightmap rows run along zone Y; north up matches the compass, which the `world-orientation` spec already checks. The mapping from zone units to picture pixels is one pure function (`worldToMap`) with a test fixed to a known point and heading, so the "north up" claim is checked, not assumed.
3. **Window is built-in, with the stock frame.** No stock template exists, so the window is our own element framed with the stock window chrome when `web/data/ui/` is present (as the zone picker does) and the plain panel otherwise; both share one drawing routine. Interiors show the stock `no_map.png` when available.
4. **Group positions travel on the existing `group` message** as optional `x`,`y` for same-zone members. The server already builds `InRange` from positions; the same pass fills the fields. Group messages are re-sent when membership changes, so positions would go stale: the server SHALL also re-send a changed position at most once per second while grouped, bundled with the existing vitals refresh if there is one, otherwise a 1 s timer per grouped player. The map draws the latest it has.
5. **Zoom** steps by powers of two from whole zone (1x) to 8x, centred on the player when above 1x; the wheel and +/- buttons change it. `M` toggles the window. Window position is remembered with the other movable windows.

## Risks / Trade-offs

- Atlas colour may look flat in dense forest; the hillshade carries the shape. Check by eye in a few zones.
- Group position traffic: at most 7 members at 1 Hz per player, small JSON.
- `M` may collide with an existing binding: check `keyboard` actions and the key handler before binding; the stock keyboard data names the key for `ToggleMap`.
- Zones whose atlas is absent fall back to "no map".

## Open Questions

None blocking. Marking NPCs (as the stock map does for the target) can follow later.
