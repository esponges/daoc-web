// The map: the zone as seen from above, drawn from the zone's own converted
// ground picture (atlas.png) shaded by its heightmap, with the character, their
// facing and their group marked. Nothing is stored; the picture is made in the
// page. North is up, as on the compass: the zone's y grows southward, so row 0
// of the picture (and of the atlas and heightmap) is the north edge.

import { frame } from './uiwin.js';

export const MAP_PX = 1024; // the picture's side, in pixels
export const ZOOMS = [1, 2, 4, 8]; // whole zone to an eighth of it
const VIEW = 300; // the window's picture, in pixels

// worldToMap is where a zone position falls on a square picture `size` wide.
export function worldToMap(x, y, extent, size) {
  return [(x / extent) * size, (y / extent) * size];
}

// viewRect is the part of the picture shown: the whole at zoom 1, otherwise
// 1/zoom of it centred on (cx, cy) and kept inside the picture.
export function viewRect(cx, cy, zoom, extent, size) {
  const side = size / zoom;
  const [px, py] = worldToMap(cx, cy, extent, size);
  const clamp = (v) => Math.max(0, Math.min(size - side, v - side / 2));
  return { sx: clamp(px), sy: clamp(py), side };
}

// markAt is where a zone position lands in a view of `viewPx` pixels showing
// `rect` of the picture; null when it is out of view.
export function markAt(x, y, rect, extent, size, viewPx) {
  const [px, py] = worldToMap(x, y, extent, size);
  const u = (px - rect.sx) / rect.side, v = (py - rect.sy) / rect.side;
  if (u < 0 || u > 1 || v < 0 || v > 1) return null;
  return [u * viewPx, v * viewPx];
}

export function zoomBy(zoom, dir) {
  const i = Math.max(0, Math.min(ZOOMS.length - 1, ZOOMS.indexOf(zoom) + dir));
  return ZOOMS[i];
}

// shade makes the picture's pixels (RGBA, size x size): each is the atlas's
// colour (atlas is atlasPx square, RGBA) lit from the north-west by the slope
// of the heightmap (grid x grid samples of `cell` units, heights in units).
export function shade({ heights, grid, cell, atlas, atlasPx, size }) {
  const out = new Uint8ClampedArray(size * size * 4);
  const H = (x, y) => heights[Math.min(grid - 1, Math.max(0, y)) * grid + Math.min(grid - 1, Math.max(0, x))];
  for (let j = 0; j < size; j++) {
    const gy = Math.min(grid - 1, Math.floor((j / size) * grid));
    const ay = Math.min(atlasPx - 1, Math.floor((j / size) * atlasPx));
    for (let i = 0; i < size; i++) {
      const gx = Math.min(grid - 1, Math.floor((i / size) * grid));
      const ax = Math.min(atlasPx - 1, Math.floor((i / size) * atlasPx));
      const dx = (H(gx + 1, gy) - H(gx - 1, gy)) / (2 * cell);
      const dy = (H(gx, gy + 1) - H(gx, gy - 1)) / (2 * cell);
      // the light comes from the north-west: ground that falls toward it is bright
      const lit = Math.max(0.55, Math.min(1.45, 1 + 1.6 * (dx + dy)));
      const a = (ay * atlasPx + ax) * 4, o = (j * size + i) * 4;
      out[o] = atlas[a] * lit;
      out[o + 1] = atlas[a + 1] * lit;
      out[o + 2] = atlas[a + 2] * lit;
      out[o + 3] = 255;
    }
  }
  return out;
}

// buildPicture draws an outdoor zone's picture into a canvas from its loaded
// atlas image and heightmap.
export function buildPicture(doc, { heights, grid, cell, atlasImg, atlasPx }) {
  const src = doc.createElement('canvas');
  src.width = src.height = atlasPx;
  const sc = src.getContext('2d');
  sc.drawImage(atlasImg, 0, 0, atlasPx, atlasPx);
  const atlas = sc.getImageData(0, 0, atlasPx, atlasPx).data;
  const out = doc.createElement('canvas');
  out.width = out.height = MAP_PX;
  const px = shade({ heights, grid, cell, atlas, atlasPx, size: MAP_PX });
  out.getContext('2d').putImageData(new ImageData(px, MAP_PX, MAP_PX), 0, 0);
  return out;
}

// membersOnMap are the group members to mark: in this zone, with a position,
// not yourself.
export function membersOnMap(group, zone) {
  return (group || []).filter((m) => !m.you && !m.gone && m.zone === zone && m.x !== undefined && m.y !== undefined);
}

// createMapWindow builds the window, on the stock frame when the converted
// interface is there and as a plain panel when not.
//   source  { name, extent, canvas } for an outdoor zone (canvas: the shaded
//           picture) or { name } for a place without a map; or a function
//           returning one, called when the window is first drawn
//   noMap   url of the stock "no map" picture, when there is one
export function createMapWindow(doc, data, { source, noMap, mover } = {}) {
  const stock = !!(data && data.tpl);
  const root = doc.createElement('div');
  root.className = stock ? '' : 'panel map';
  const W = VIEW + 24, H = VIEW + 70;
  let open = false, zoom = 1, last = null, group = [], zone = 0;
  const title = doc.createElement('div');
  const cv = doc.createElement('canvas');
  cv.width = cv.height = VIEW;
  const mk = (txt, fn) => {
    const b = doc.createElement('button');
    b.textContent = txt;
    b.addEventListener('click', fn);
    return b;
  };
  const bar = doc.createElement('div');
  const label = doc.createElement('span');
  bar.append(mk('-', () => setZoom(-1)), label, mk('+', () => setZoom(1)));
  const body = doc.createElement('div');
  body.append(title, cv, bar);
  Object.assign(body.style, { color: '#fff', font: '12px sans-serif' });
  if (stock) {
    Object.assign(root.style, { position: 'fixed', width: W + 'px', height: H + 'px', zIndex: 14, display: 'none' });
    Object.assign(body.style, { position: 'absolute', left: '12px', top: '10px', width: VIEW + 'px', font: '12px sans-serif', color: '#fff', textShadow: '0 1px 1px #000' });
    root.append(frame(doc, data, 'dlg_sm_title_noresize', W, H));
  }
  root.append(body);
  // the picture is made the first time the window opens, not at load
  let made = null;
  const getSource = () => (made ||= (typeof source === 'function' ? source() : source) || {});
  title.textContent = 'Map';
  const ctx = cv.getContext('2d');
  let noMapImg = null;
  if (noMap) { noMapImg = new Image(); noMapImg.src = noMap; noMapImg.onload = () => draw(); }

  function setZoom(dir) { zoom = zoomBy(zoom, dir); draw(); }
  const show = () => {
    if (stock) root.style.display = open ? 'block' : 'none';
    else root.classList.toggle('open', open);
    if (open) draw();
  };

  function draw() {
    label.textContent = ' ' + zoom + 'x ';
    ctx.clearRect(0, 0, VIEW, VIEW);
    ctx.fillStyle = '#10161c';
    ctx.fillRect(0, 0, VIEW, VIEW);
    const src = getSource();
    title.textContent = src.name || 'Map';
    if (!src.canvas) {
      if (noMapImg && noMapImg.complete && noMapImg.naturalWidth) ctx.drawImage(noMapImg, 0, 0, VIEW, VIEW);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText('No map for this place', VIEW / 2, VIEW / 2);
      return;
    }
    const { extent, canvas } = src;
    const me = last || { x: extent / 2, y: extent / 2, yaw: 0 };
    const rect = viewRect(me.x, me.y, zoom, extent, MAP_PX);
    ctx.drawImage(canvas, rect.sx, rect.sy, rect.side, rect.side, 0, 0, VIEW, VIEW);
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'left';
    for (const m of membersOnMap(group, zone)) {
      const p = markAt(m.x, m.y, rect, extent, MAP_PX, VIEW);
      if (!p) continue;
      ctx.fillStyle = '#7cf';
      ctx.beginPath();
      ctx.arc(p[0], p[1], 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillText(m.name, p[0] + 6, p[1] + 4);
    }
    const p = markAt(me.x, me.y, rect, extent, MAP_PX, VIEW);
    if (p) {
      // an arrow pointing the way the character faces: yaw 0 is north (up)
      ctx.save();
      ctx.translate(p[0], p[1]);
      ctx.rotate(me.yaw);
      ctx.fillStyle = '#ff4';
      ctx.strokeStyle = '#000';
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(5, 6);
      ctx.lineTo(0, 3);
      ctx.lineTo(-5, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  const win = {
    el: root,
    get isOpen() { return open; },
    // update takes the character's pose ({x, y, yaw} in zone units and radians) and group
    update(me, g, zoneId) {
      last = me; group = g || []; zone = zoneId;
      if (open) draw();
    },
    toggle(on = !open) { open = on; show(); },
    get zoom() { return zoom; },
    zoomBy: setZoom,
  };
  cv.addEventListener('wheel', (e) => { e.preventDefault(); setZoom(e.deltaY < 0 ? 1 : -1); }, { passive: false });
  if (mover && stock) mover.makeMovable(root, 'map', 0, null);
  return win;
}
