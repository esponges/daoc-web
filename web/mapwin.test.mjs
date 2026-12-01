import assert from 'node:assert/strict';
import { worldToMap, viewRect, markAt, zoomBy, shade, membersOnMap, MAP_PX } from './mapwin.js';
import { MENU_WHY } from './chrome.js';

const E = 65536;

// north is up: the zone's y grows southward, row 0 is the north edge
assert.deepEqual(worldToMap(0, 0, E, 1024), [0, 0]);
assert.deepEqual(worldToMap(E / 2, E / 4, E, 1024), [512, 256]);
// a point north of the character is above it, east is to the right
{
  const rect = viewRect(32768, 32768, 1, E, MAP_PX);
  const me = markAt(32768, 32768, rect, E, MAP_PX, 300);
  const north = markAt(32768, 30000, rect, E, MAP_PX, 300);
  const east = markAt(36000, 32768, rect, E, MAP_PX, 300);
  assert.ok(north[1] < me[1] && north[0] === me[0], 'north is up');
  assert.ok(east[0] > me[0] && east[1] === me[1], 'east is right');
}

// whole zone at 1x; zoomed it follows the player, kept inside the picture
assert.deepEqual(viewRect(100, 100, 1, E, 1024), { sx: 0, sy: 0, side: 1024 });
{
  const r = viewRect(32768, 32768, 4, E, 1024);
  assert.equal(r.side, 256);
  assert.equal(r.sx, 512 - 128);
  const mid = markAt(32768, 32768, r, E, 1024, 300);
  assert.deepEqual(mid, [150, 150], 'the player stays in the middle');
  const edge = viewRect(0, 0, 8, E, 1024);
  assert.deepEqual([edge.sx, edge.sy], [0, 0]);
  assert.equal(markAt(60000, 60000, r, E, 1024, 300), null, 'out of view is not drawn');
}

// zoom steps stay between whole zone and an eighth
assert.equal(zoomBy(1, -1), 1);
assert.equal(zoomBy(1, 1), 2);
assert.equal(zoomBy(8, 1), 8);
assert.equal(zoomBy(4, -1), 2);

// shading: flat ground keeps the atlas colour; ground falling toward the
// north-west is lit, rising toward it is dark
{
  const grid = 8, cell = 256, atlasPx = 8, size = 8;
  const atlas = new Uint8ClampedArray(atlasPx * atlasPx * 4).fill(100);
  const flat = shade({ heights: new Uint16Array(grid * grid).fill(500), grid, cell, atlas, atlasPx, size });
  assert.equal(flat[(4 * size + 4) * 4], 100);
  const slope = (f) => { const h = new Uint16Array(grid * grid); for (let y = 0; y < grid; y++) for (let x = 0; x < grid; x++) h[y * grid + x] = 500 + f(x, y); return h; };
  const bright = shade({ heights: slope((x, y) => (x + y) * 40), grid, cell, atlas, atlasPx, size });
  const dark = shade({ heights: slope((x, y) => -(x + y) * 40 + 600), grid, cell, atlas, atlasPx, size });
  const at = (a) => a[(4 * size + 4) * 4];
  assert.ok(at(bright) > 100 && at(dark) < 100, 'lit from the north-west: ' + at(bright) + ' / ' + at(dark));
  assert.equal(flat[3], 255);
}

// who is marked: in this zone with a position, not yourself, not gone
assert.deepEqual(membersOnMap([
  { name: 'Me', you: true, zone: 105, x: 1, y: 1 },
  { name: 'Sigrid', zone: 105, x: 0, y: 0 },
  { name: 'Far', zone: 100, x: 5, y: 5 },
  { name: 'Away', zone: 105 },
  { name: 'Out', zone: 105, x: 1, y: 1, gone: true },
], 105).map((m) => m.name), ['Sigrid']);

// the MAP button is no longer greyed
assert.equal(MENU_WHY.ToggleMap, undefined);
console.log('mapwin ok');
