// The inventory, drawn over the stock paper doll (skin1/pperdoll.bmp, 192 by
// 448): worn items on the doll, the pack as five pages of eight picked by the
// sack tabs, and the money along the bottom. The install has no layout file
// for this window, so the positions below were measured from the art.

import { text, icon, itemIcon } from './uiwin.js';

// The server's worn slots: 40 weapon, 41 shield, 42 torso, 43 legs, 44 arms,
// 45 feet, 46 hands, 47 head, 48 the bow, 49 to 52 the quiver. The art has a cell
// for the bow; the quiver slots sit in a row across the empty middle of the doll.
export const WORN_SLOTS = {
  40: { x: 15, y: 235, w: 32, h: 32, name: 'Right hand' },
  41: { x: 58, y: 235, w: 32, h: 32, name: 'Left hand' },
  42: { x: 6, y: 36, w: 32, h: 32, name: 'Torso' },
  43: { x: 6, y: 195, w: 32, h: 32, name: 'Legs' },
  44: { x: 6, y: 76, w: 32, h: 32, name: 'Arms' },
  45: { x: 155, y: 195, w: 32, h: 32, name: 'Feet' },
  46: { x: 155, y: 76, w: 32, h: 32, name: 'Hands' },
  47: { x: 155, y: 36, w: 32, h: 32, name: 'Helm' },
  48: { x: 148, y: 235, w: 32, h: 32, name: 'Ranged' },
  49: { x: 24, y: 130, w: 30, h: 30, name: 'Quiver 1' },
  50: { x: 60, y: 130, w: 30, h: 30, name: 'Quiver 2' },
  51: { x: 96, y: 130, w: 30, h: 30, name: 'Quiver 3' },
  52: { x: 132, y: 130, w: 30, h: 30, name: 'Quiver 4' },
};
// The pack is forty slots in five pages of eight, one page per sack tab.
export const PACK_SLOTS = 40;
export const PAGE_SLOTS = 8;
const TAB_Y = [295, 320, 347, 371, 396]; // sack tab centres on the art

// bagCell places pack slot i on the page it belongs to: one row of eight, as the
// art draws them. The art's icon boxes are 16 pixels at x 12, 17 apart from y 278
// (measured from skin1/pperdoll.bmp); the row runs on to the right for the name.
export const ROW_ICON = 16;
export const ROW_PITCH = 17;
export function bagCell(i) {
  const k = i % PAGE_SLOTS;
  return { page: Math.floor(i / PAGE_SLOTS), x: 12, y: 278 + k * ROW_PITCH, w: 152, h: ROW_ICON };
}

// DOLL_BOTTOM is where the doll ends on the art: above it, a drop that misses
// every cell still lands on the doll.
export const DOLL_BOTTOM = 270;

// dollDrop says what a pack item dropped on worn slot toSlot does: 'move' when
// the slot is one the item's kind can go in (the player chose it: a left hand,
// a quiver slot), 'auto' when it isn't, so the server wears it where it belongs.
// The server checks both; this only picks which to ask for.
export function dollDrop(it, toSlot) {
  if (!it) return 'auto';
  const ty = it.ty || 0;
  const fits =
    (it.k === 'armour' && it.w === toSlot) ||
    (it.k === 'shield' && toSlot === 41) ||
    (it.k === 'weapon' && ty === 13 && toSlot === 48) ||
    (it.k === 'weapon' && ty !== 13 && toSlot === 40) ||
    (it.k === 'weapon' && ty === 11 && toSlot === 41) ||
    (ty === 40 && toSlot >= 49 && toSlot <= 52);
  return fits ? 'move' : 'auto';
}

// dropAction says what a drag from slot from does when let go: on cell to (or
// null for none), on the doll or not. 'move' and 'auto' as dollDrop says, 'out'
// for a pack item let go outside the window (on a player, on the trade window:
// the HUD decides), null for nothing.
export function dropAction(from, to, it, onTheDoll) {
  if (from < PACK_SLOTS && to !== null && to >= PACK_SLOTS) return dollDrop(it, to);
  if (to !== null) return to !== from ? 'move' : null;
  if (from >= PACK_SLOTS) return null;
  return onTheDoll ? 'auto' : 'out';
}

// COIN_UNITS are the copper in one coin of each money label, mithril first.
export const COIN_UNITS = [100000000, 1000000, 10000, 100, 1];
export const COIN_NAMES = ['Mithril', 'Platinum', 'Gold', 'Silver', 'Copper'];

// coins splits an amount in copper into the five denominations of the game:
// mithril, platinum, gold, silver, copper.
export function coins(c) {
  const out = [];
  let rest = Math.max(0, Math.floor(c));
  for (const unit of COIN_UNITS) {
    out.push(Math.floor(rest / unit));
    rest %= unit;
  }
  return out;
}

// createStockPack builds the inventory window. Items are moved by dragging;
// a click uses one (equips a pack item, takes a worn one off) and a
// shift-click destroys it. The server decides every one of them.
//   onMove(from, to)  one slot dropped on another
//   onUse(slot)       click on a pack item
//   onDestroy(slot)   shift-click
//   onUnequip(slot)   click on a worn item
//   onDelve(slot, el) right-click on an item, worn or in the pack (el: its cell)
//   onAutoEquip(slot) a pack item dropped on the doll, to be worn where it belongs
//   onDropOut(slot, x, y)  a pack item let go outside the window, at a screen point
//   onCoin(i)         a click on money label i (0 mithril .. 4 copper)
export function createStockPack(doc, data, { onMove, onUse, onDestroy, onUnequip, onDelve, onAutoEquip, onDropOut, onCoin } = {}) {
  const art = data.art('skin1/pperdoll.bmp');
  const root = doc.createElement('div');
  Object.assign(root.style, { position: 'relative', width: (art ? art.w : 192) + 'px', height: (art ? art.h : 448) + 'px', display: 'none' });
  if (art) {
    root.style.backgroundImage = `url("${art.url}")`;
    root.style.imageRendering = 'pixelated';
  }
  root.style.userSelect = 'none';
  root.style.touchAction = 'none';
  let page = 0;
  let items = new Map();
  let open = false;

  const cells = new Map(); // slot -> element
  const cell = (slot, x, y, w, h) => {
    const e = doc.createElement('div');
    Object.assign(e.style, { position: 'absolute', left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
    e.dataset.slot = String(slot);
    root.appendChild(e);
    cells.set(slot, e);
    return e;
  };
  for (const [s, r] of Object.entries(WORN_SLOTS)) cell(Number(s), r.x, r.y, r.w, r.h).title = r.name;
  for (let i = 0; i < PACK_SLOTS; i++) {
    const b = bagCell(i);
    cell(i, b.x, b.y, b.w, b.h).style.overflow = 'hidden';
  }

  const tabs = TAB_Y.map((y, p) => {
    const t = doc.createElement('div');
    Object.assign(t.style, { position: 'absolute', left: '170px', top: y - 11 + 'px', width: '20px', height: '22px', cursor: 'pointer' });
    t.title = `Pack ${p + 1}`;
    t.addEventListener('click', () => {
      page = p;
      layoutPage();
    });
    root.appendChild(t);
    return t;
  });

  // The five money labels (M P G S C) along the bottom; values sit beside them.
  const moneyXs = [34, 73, 112, 151, 188];
  const moneyEls = moneyXs.map((x) => {
    const holder = doc.createElement('div');
    Object.assign(holder.style, { position: 'absolute', left: x - 30 + 'px', top: '428px', width: '28px', height: '14px', pointerEvents: 'none' });
    root.appendChild(holder);
    return holder;
  });
  // A click on a coin (its value and its label) offers that coin in a trade.
  moneyXs.forEach((x, i) => {
    const hit = doc.createElement('div');
    Object.assign(hit.style, { position: 'absolute', left: x - 30 + 'px', top: '424px', width: '38px', height: '22px', cursor: 'pointer' });
    hit.title = COIN_NAMES[i];
    hit.addEventListener('click', () => onCoin?.(i));
    root.appendChild(hit);
  });

  function layoutPage() {
    for (let i = 0; i < PACK_SLOTS; i++) cells.get(i).style.display = Math.floor(i / PAGE_SLOTS) === page ? 'block' : 'none';
    tabs.forEach((t, p) => (t.style.outline = p === page ? '1px solid #ffd76a' : 'none'));
  }

  // --- dragging ---
  let drag = null;
  const slotAt = (x, y) => {
    const e = doc.elementFromPoint ? doc.elementFromPoint(x, y) : null;
    const c = e && e.closest ? e.closest('[data-slot]') : null;
    return c && root.contains(c) ? Number(c.dataset.slot) : null;
  };
  // onDoll says whether a screen point is on the doll, above the pack rows.
  const onDoll = (x, y) => {
    if (!root.getBoundingClientRect) return false;
    const r = root.getBoundingClientRect();
    return x >= r.left && x < r.right && y >= r.top && y < r.top + DOLL_BOTTOM;
  };
  function press(slot, ev) {
    if (!items.has(slot)) return;
    // Without this the browser starts its own text or image drag, which
    // swallows the pointer events a drop needs.
    ev.preventDefault();
    drag = { slot, x: ev.clientX, y: ev.clientY, ghost: null };
    const move = (e) => {
      if (!drag) return;
      if (!drag.ghost && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4) {
        drag.ghost = icon(doc, data, itemIcon(items.get(slot)));
        Object.assign(drag.ghost.style, { position: 'fixed', pointerEvents: 'none', zIndex: 40, opacity: '0.85' });
        doc.body.appendChild(drag.ghost);
      }
      if (drag.ghost) {
        drag.ghost.style.left = e.clientX - 16 + 'px';
        drag.ghost.style.top = e.clientY - 16 + 'px';
      }
    };
    const up = (e) => {
      doc.removeEventListener('pointermove', move);
      doc.removeEventListener('pointerup', up);
      doc.removeEventListener('pointercancel', up);
      const d = drag;
      drag = null;
      if (!d) return;
      if (e.type === 'pointercancel') {
        if (d.ghost) d.ghost.remove();
        return;
      }
      if (d.ghost) {
        d.ghost.remove();
        const to = slotAt(e.clientX, e.clientY);
        // On the doll: this slot if it can go there, else where it belongs.
        const act = dropAction(d.slot, to, items.get(d.slot), to === null && onDoll(e.clientX, e.clientY));
        if (act === 'move') onMove?.(d.slot, to);
        else if (act === 'auto') onAutoEquip?.(d.slot);
        else if (act === 'out') onDropOut?.(d.slot, e.clientX, e.clientY);
      } else if (e.shiftKey) onDestroy?.(d.slot);
      else if (d.slot >= PACK_SLOTS) onUnequip?.(d.slot);
      else onUse?.(d.slot);
    };
    doc.addEventListener('pointermove', move);
    doc.addEventListener('pointerup', up);
    doc.addEventListener('pointercancel', up);
  }
  for (const [slot, e] of cells) {
    e.addEventListener('pointerdown', (ev) => { if (ev.button === 2) return; press(slot, ev); });
    e.addEventListener('contextmenu', (ev) => {
      if (ev.preventDefault) ev.preventDefault();
      if (items.has(slot)) onDelve?.(slot, e);
    });
  }

  // render takes the server's inventory: items with slot, nm, n, k, d, w, line.
  function render(inv) {
    items = new Map((inv.items || []).map((it) => [it.slot, it]));
    for (const [slot, e] of cells) {
      e.textContent = '';
      const it = items.get(slot);
      if (!it) {
        e.style.cursor = 'default';
        e.title = slot >= PACK_SLOTS ? WORN_SLOTS[slot].name : '';
        continue;
      }
      e.style.cursor = 'grab';
      e.title = it.nm + (it.d ? ' — ' + it.d : '') + (slot >= PACK_SLOTS ? '\nclick: take off · right-click for more information' : '\nclick or drop on the doll: equip · shift-click: destroy · right-click for more information');
      if (slot < PACK_SLOTS) {
        // A pack row: the icon at half size in the art's box, then the name and the count.
        const pic = icon(doc, data, itemIcon(it));
        Object.assign(pic.style, { transform: `scale(${ROW_ICON / 32})`, transformOrigin: '0 0', pointerEvents: 'none' });
        e.appendChild(pic);
        const label = it.nm + (it.n > 1 ? ' x' + it.n : '');
        const t = text(doc, data, 'arial9', label, 'rgb(255,255,255)');
        t.style.left = ROW_ICON + 6 + 'px';
        t.style.top = '2px';
        t.style.pointerEvents = 'none';
        e.appendChild(t);
        if (it.ps > 0) {
          const p = text(doc, data, 'arial9', String(it.ps), 'rgb(120,230,90)');
          p.style.left = '136px';
          p.style.top = '2px';
          p.style.pointerEvents = 'none';
          e.appendChild(p);
        }
        continue;
      }
      e.appendChild(icon(doc, data, itemIcon(it)));
      if (it.ps > 0) {
        // A poisoned weapon: the hits its poison has left, in green in the corner.
        const t = text(doc, data, 'arial9', String(it.ps), 'rgb(120,230,90)');
        t.style.left = '20px';
        t.style.top = '2px';
        t.style.pointerEvents = 'none';
        e.appendChild(t);
      }
      if (it.n > 1) {
        const t = text(doc, data, 'arial9', String(it.n), 'rgb(255,255,255)');
        t.style.left = '2px';
        t.style.top = '20px';
        t.style.pointerEvents = 'none';
        e.appendChild(t);
      }
    }
    coins(inv.mo || 0).forEach((v, i) => {
      moneyEls[i].textContent = '';
      if (v > 0) {
        const t = text(doc, data, 'arial9', String(v), 'rgb(255,255,255)');
        t.style.pointerEvents = 'none';
        moneyEls[i].appendChild(t);
      }
    });
  }

  layoutPage();
  return {
    el: root,
    render,
    get isOpen() {
      return open;
    },
    toggle() {
      open = !open;
      root.style.display = open ? 'block' : 'none';
      return open;
    },
    freeSlot() {
      for (let i = 0; i < PACK_SLOTS; i++) if (!items.has(i)) return i;
      return -1;
    },
    showPage(p) {
      page = p;
      layoutPage();
    },
  };
}
