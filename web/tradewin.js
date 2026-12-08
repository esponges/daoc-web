// The trade window and the money chooser, the stock way.
//
// The trade is drawn over the classic skin's art (skin1/trade.bmp, 384 by 256),
// which the install has no layout file for: the positions below were measured
// from the art. Your offer is in the left pane and theirs in the right, each
// item a row of a small icon and its name; the five coin boxes under each pane
// hold that side's money, mithril to copper. Accept, Cancel and the accept light
// sit in the strip between the two money rows. Mythic's manual ("Secure
// Trading") describes the light: it comes on when the trade can be finalised,
// and goes out whenever an offer changes. The server keeps that wait.
//
// Money is offered through the stock Choose Quantity window (value_chooser): a
// click on a coin in the pack opens it for that denomination.

import { text, icon, itemIcon, button, buildWindow, paint } from './uiwin.js';
import { coins, COIN_UNITS, COIN_NAMES } from './pack.js';

export const TRADE_W = 384;
export const TRADE_H = 256;
export const MAX_ROWS = 10;
// MINE is the pane your own offer is drawn in: 0 left, 1 right.
export const MINE = 0;
// The two panes' insides, measured from the art.
export const PANES = [
  { x: 6, y: 23, w: 160, h: 186 },
  { x: 203, y: 23, w: 160, h: 186 },
];
// Rows inside a pane: 16 pixel icons, 18 apart, from 3 pixels in.
export const ROW_PITCH = 18;
export const ROW_ICON = 16;
const ROW_TOP = 3;
// The coin boxes under each pane: 28 by 13, 32 apart, mithril first.
export const COIN_BOX_X = [3, 222];
const COIN_BOX_Y = 224, COIN_BOX_W = 28, COIN_PITCH = 32;
// The middle strip between the money rows: the light, Accept and Cancel.
const LIGHT = { x: 162, y: 212, w: 56, h: 3 };
const ACCEPT_Y = 217, CANCEL_Y = 235, BUTTON_X = 161;
// The title strip and the close box drawn in the art's top right corner.
const TITLE_STRIP = 18;
const CLOSE = { x: 368, y: 0, w: 16, h: 16 };

// tradeRows is one side of a trade as rows: at most ten, each with the pack
// slot it came from, its label and the item (for its icon).
export function tradeRows(side) {
  return ((side && side.items) || []).slice(0, MAX_ROWS).map((it) => ({
    slot: it.slot,
    label: it.nm + (it.n > 1 ? ' x' + it.n : ''),
    item: it,
  }));
}

// paneAt says which side a point in the window (window pixels) falls on: 'mine',
// 'theirs', or null outside both panes.
export function paneAt(x, y) {
  for (let i = 0; i < PANES.length; i++) {
    const p = PANES[i];
    if (x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h) return i === MINE ? 'mine' : 'theirs';
  }
  return null;
}

// lightOn says whether the accept light is lit: the wait after the last change
// is over and you have not accepted yet.
export function lightOn(m) {
  return !!m && !(m.wait > 0) && !(m.mine && m.mine.ok);
}

// chooserMax is the most coins of one unit the chooser lets you add: the whole
// coins your money not yet offered makes.
export function chooserMax(money, offered, unit) {
  const free = Math.max(0, Math.floor(money || 0) - Math.max(0, Math.floor(offered || 0)));
  return unit > 0 ? Math.floor(free / unit) : 0;
}

// stepAmount moves the chooser's amount by one, or ten with shift, kept to 0..max.
export function stepAmount(amount, dir, shift, max) {
  return Math.max(0, Math.min(max, amount + dir * (shift ? 10 : 1)));
}

// templatePiece reads where a HorizontalResizeImageTemplate's repeat sits in its
// texture: what the light is painted from.
function templatePiece(data, name) {
  const tpl = data.tpl && data.tpl('HorizontalResizeImageTemplate', name);
  const child = (n, t) => (n && n.c ? n.c.find((c) => c.t === t) : undefined);
  const tex = child(tpl, 'Texture');
  const at = child(tex, 'Repeat') || child(tex, 'Left');
  if (!at) return null;
  const num = (n, t) => Number(child(n, t)?.x || 0);
  return { tex: child(tex, 'TextureName')?.x, sx: num(at, 'X'), sy: num(at, 'Y'), sh: Number(child(tpl, 'Height')?.x || 3) };
}

const abs = (doc, x, y, w, h) => {
  const e = doc.createElement('div');
  Object.assign(e.style, { position: 'absolute', left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
  return e;
};

// createStockTrade builds the trade window, hidden.
//   onOp(op, extra)            a request for the server: remove, accept, cancel
//   onDelve(side, slot, el)    right-click on a row: side 'mine' or 'theirs'
//   mover                      the window mover, to drag it and remember where
export function createStockTrade(doc, data, { onOp, onDelve, mover } = {}) {
  const art = data.art('skin1/trade.bmp');
  const root = abs(doc, 0, 0, TRADE_W, TRADE_H);
  Object.assign(root.style, { position: 'fixed', left: '50%', top: '120px', marginLeft: -TRADE_W / 2 + 'px', zIndex: 16, display: 'none', userSelect: 'none', touchAction: 'none' });
  if (art) Object.assign(root.style, { backgroundImage: `url("${art.url}")`, imageRendering: 'pixelated' });
  root.dataset.window = 'trade';
  mover?.makeMovable(root, 'trade', TITLE_STRIP);

  const title = abs(doc, 10, 3, 340, 14);
  title.style.pointerEvents = 'none';
  root.appendChild(title);
  const close = abs(doc, CLOSE.x, CLOSE.y, CLOSE.w, CLOSE.h);
  Object.assign(close.style, { cursor: 'pointer' });
  close.dataset.nodrag = '1';
  close.title = 'Cancel the trade';
  close.addEventListener('click', () => onOp?.('cancel'));
  root.appendChild(close);

  const panes = PANES.map((p) => {
    const e = abs(doc, p.x, p.y, p.w, p.h);
    e.style.overflow = 'hidden';
    e.dataset.nodrag = '1';
    root.appendChild(e);
    return e;
  });
  const coinBoxes = COIN_BOX_X.map((x0) => COIN_UNITS.map((_, i) => {
    const e = abs(doc, x0 + i * COIN_PITCH, COIN_BOX_Y, COIN_BOX_W, 13);
    e.style.pointerEvents = 'none';
    e.title = COIN_NAMES[i];
    root.appendChild(e);
    return e;
  }));
  // The other side's accept: a soft gold edge round their coin row.
  const theirMark = abs(doc, COIN_BOX_X[1 - MINE] - 2, COIN_BOX_Y - 2, 4 * COIN_PITCH + COIN_BOX_W + 4, 17);
  Object.assign(theirMark.style, { boxShadow: '0 0 0 1px rgba(255,215,106,.9), 0 0 6px rgba(255,215,106,.6)', pointerEvents: 'none', display: 'none' });
  root.appendChild(theirMark);
  const myMark = abs(doc, COIN_BOX_X[MINE] - 2, COIN_BOX_Y - 2, 4 * COIN_PITCH + COIN_BOX_W + 4, 17);
  Object.assign(myMark.style, { boxShadow: '0 0 0 1px rgba(255,215,106,.9), 0 0 6px rgba(255,215,106,.6)', pointerEvents: 'none', display: 'none' });
  root.appendChild(myMark);

  // The light: the skin's small green bar, lit or dark.
  const light = abs(doc, LIGHT.x, LIGHT.y, LIGHT.w, LIGHT.h);
  light.style.pointerEvents = 'none';
  root.appendChild(light);
  const lit = templatePiece(data, 'green_full_small'), dark = templatePiece(data, 'green_back_small');
  const setLight = (on) => {
    const p = on ? lit : dark;
    if (p && p.tex) paint(light, data, { tex: p.tex, sx: p.sx, sy: p.sy, sw: LIGHT.w, sh: p.sh, dw: LIGHT.w, dh: LIGHT.h });
    else light.style.background = on ? 'rgb(90,220,90)' : 'rgb(20,50,20)';
    light.title = on ? 'The trade can be accepted' : 'The trade has just changed';
  };

  const accept = button(doc, data, 'button_large', BUTTON_X, ACCEPT_Y, () => onOp?.('accept'), 'ACCEPT');
  const cancel = button(doc, data, 'button_large', BUTTON_X, CANCEL_Y, () => onOp?.('cancel'), 'CANCEL');
  root.append(accept, cancel);

  // A row of your own dragged out of the window, or clicked, is taken back.
  const ownRow = (row, e) => {
    e.style.cursor = 'grab';
    e.addEventListener('pointerdown', (ev) => {
      if (ev.button === 2) return;
      ev.preventDefault();
      const x0 = ev.clientX, y0 = ev.clientY;
      let ghost = null;
      const move = (m) => {
        if (!ghost && Math.hypot(m.clientX - x0, m.clientY - y0) > 4) {
          ghost = icon(doc, data, itemIcon(row.item));
          Object.assign(ghost.style, { position: 'fixed', pointerEvents: 'none', zIndex: 40, opacity: '0.85' });
          doc.body.appendChild(ghost);
        }
        if (ghost) { ghost.style.left = m.clientX - 16 + 'px'; ghost.style.top = m.clientY - 16 + 'px'; }
      };
      const up = (u) => {
        doc.removeEventListener('pointermove', move);
        doc.removeEventListener('pointerup', up);
        doc.removeEventListener('pointercancel', up);
        if (u.type === 'pointercancel') { ghost?.remove(); return; }
        if (!ghost) { onOp?.('remove', { slot: row.slot }); return; }
        ghost.remove();
        if (!api.contains(u.clientX, u.clientY)) onOp?.('remove', { slot: row.slot });
      };
      doc.addEventListener('pointermove', move);
      doc.addEventListener('pointerup', up);
      doc.addEventListener('pointercancel', up);
    });
  };

  const fillPane = (i, side, own) => {
    const pane = panes[i];
    pane.textContent = '';
    tradeRows(side).forEach((row, k) => {
      const e = abs(doc, 2, ROW_TOP + k * ROW_PITCH, PANES[i].w - 4, ROW_ICON);
      e.title = row.item.nm + (row.item.d ? ' — ' + row.item.d : '') + (own ? '\nclick or drag out: take it back · right-click for more information' : '\nright-click for more information');
      const pic = icon(doc, data, itemIcon(row.item));
      Object.assign(pic.style, { transform: `scale(${ROW_ICON / 32})`, transformOrigin: '0 0', pointerEvents: 'none' });
      e.appendChild(pic);
      const t = text(doc, data, 'arial9', row.label, 'rgb(255,255,255)');
      Object.assign(t.style, { left: ROW_ICON + 5 + 'px', top: '2px', pointerEvents: 'none' });
      e.appendChild(t);
      e.addEventListener('contextmenu', (ev) => {
        ev.preventDefault?.();
        onDelve?.(own ? 'mine' : 'theirs', row.slot, e, row.item);
      });
      if (own) ownRow(row, e);
      pane.appendChild(e);
    });
  };
  const fillCoins = (i, mo) => {
    coins(mo || 0).forEach((v, k) => {
      const e = coinBoxes[i][k];
      e.textContent = '';
      const t = text(doc, data, 'arial9', String(v), v ? 'rgb(255,255,255)' : 'rgb(150,150,150)');
      // Right-aligned in the box, as the pack writes money.
      const w = t.style.width ? parseFloat(t.style.width) : String(v).length * 6;
      Object.assign(t.style, { left: Math.max(1, COIN_BOX_W - 3 - w) + 'px', top: '1px' });
      e.appendChild(t);
    });
  };

  let open = false, state = null;
  const api = {
    el: root,
    get isOpen() { return open; },
    get state() { return state; },
    // contains says whether a screen point falls on the open window.
    contains(x, y) {
      if (!open || !root.getBoundingClientRect) return false;
      const r = root.getBoundingClientRect();
      return x >= r.left && x < r.right && y >= r.top && y < r.bottom;
    },
    show(m) {
      state = m;
      title.textContent = '';
      const head = 'Trade with ' + m.with + (m.theirs?.ok ? ' — accepted' : '');
      title.appendChild(text(doc, data, 'arial11', head, 'rgb(255,255,255)'));
      fillPane(MINE, m.mine, true);
      fillPane(1 - MINE, m.theirs, false);
      fillCoins(MINE, m.mine?.mo);
      fillCoins(1 - MINE, m.theirs?.mo);
      theirMark.style.display = m.theirs?.ok ? 'block' : 'none';
      myMark.style.display = m.mine?.ok ? 'block' : 'none';
      setLight(lightOn(m));
      accept.disable(!lightOn(m));
      if (!open) {
        open = true;
        root.style.display = 'block';
        mover?.restore('trade');
      }
    },
    hide() { open = false; state = null; root.style.display = 'none'; },
  };
  setLight(false);
  return api;
}

// createValueChooser builds the stock Choose Quantity window, hidden.
// open({ title, max, onAccept }) shows it: the arrows move the amount by one,
// ten with shift, within 0..max; ACCEPT calls onAccept(amount) and closes it.
export function createValueChooser(doc, data, { mover } = {}) {
  let amount = 0, max = 0, done = null, shift = false;
  const draw = () => win.setText('value_chooser_qty', String(amount));
  const win = buildWindow(doc, data, 'value_chooser', {
    captions: true,
    labels: true,
    onClose: () => api.close(),
    onClick: (id, ev) => {
      if (ev === 'ValueChooserIncrease' || ev === 'ValueChooserShiftIncrease') { amount = stepAmount(amount, 1, shift, max); draw(); }
      else if (ev === 'ValueChooserDecrease' || ev === 'ValueChooserShiftDecrease') { amount = stepAmount(amount, -1, shift, max); draw(); }
      else if (ev === 'ValueChooserAccept') { const cb = done, n = amount; api.close(); if (n > 0) cb?.(n); }
      else if (ev === 'ValueChooserCancel') api.close();
    },
  });
  // A button reports only its click; shift is read as it goes down.
  win.el.addEventListener('pointerdown', (e) => { shift = !!e.shiftKey; }, true);
  Object.assign(win.el.style, { position: 'fixed', left: '50%', top: '260px', marginLeft: '-64px', zIndex: 31, display: 'none' });
  mover?.makeMovable(win.el, 'valuechooser');
  const api = {
    el: win.el,
    get isOpen() { return win.el.style.display !== 'none'; },
    get amount() { return amount; },
    // at is where to put it ({x, y}, screen pixels) unless the player has moved it.
    open({ title, max: m, onAccept, at }) {
      amount = 0;
      max = Math.max(0, m || 0);
      done = onAccept;
      win.setText('value_item_title', title || '');
      draw();
      win.el.style.display = 'block';
      if (!mover?.restore('valuechooser') && at) Object.assign(win.el.style, { left: Math.max(0, at.x) + 'px', top: Math.max(0, at.y) + 'px', marginLeft: '0px' });
    },
    close() { win.el.style.display = 'none'; done = null; },
  };
  return api;
}
