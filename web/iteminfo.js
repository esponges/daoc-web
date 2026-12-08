// The summary and details windows: a right-click on an item, spell, style,
// ability or lasting effect opens the stock MiniInfo window, a summary beside it,
// and its INFO button opens the stock Info window with every line of the delve.
// Both are filled from the server's `delveinfo`: `mi` for the summary, `ln` for
// the details.
//
// MiniInfo's REPAIR, CRAFT and SALVAGE buttons and its use list are not built
// yet, so they are not drawn; the window is cut just below the INFO row.

import { buildWindow, icon, layoutText } from './uiwin.js';
import { clampToScreen } from './uimove.js';

// MINI_LINES is how many summary lines MiniInfo has labels for: three beside the
// icon (labels 1 to 3), four below it (4 to 7). Label 0 is the name.
export const MINI_LINES = 7;
// MINI_H is MiniInfo's height with its INFO row and nothing under it.
export const MINI_H = 136;

// miniLines places a delve's summary in MiniInfo's labels: [{label, text}], the
// first line in label 1, at most seven.
export function miniLines(info) {
  return ((info && info.mi) || []).slice(0, MINI_LINES).map((text, i) => ({ label: i + 1, text }));
}

// miniFont and miniWidth are a label's font and width in the MiniInfo template:
// the name, the three beside the icon, the four below it.
const miniFont = (label) => (label === 0 ? 'brit9' : 'arial9');
const miniWidth = (label) => (label >= 1 && label <= 3 ? 102 : 136);

// shorten cuts a text that does not fit, ending it in dots. fits(text) says
// whether a text does.
export function shorten(text, fits) {
  if (fits(text)) return text;
  let n = text.length - 1;
  while (n > 1 && !fits(text.slice(0, n).trimEnd() + '...')) n--;
  return text.slice(0, n).trimEnd() + '...';
}

// infoText is the Info window's text: one delve line to a line.
export function infoText(info) {
  return ((info && info.ln) || []).join('\n');
}

// placeBeside puts a w by h window just right of an anchor rectangle, or left of
// it when there is no room, kept inside a vw by vh screen.
export function placeBeside(anchor, w, h, vw, vh) {
  let x = anchor.right + 6;
  if (x + w > vw) x = anchor.left - w - 6;
  return clampToScreen(x, anchor.top, w, h, vw, vh, Math.max(w, h));
}

// createStockItemInfo builds both windows, hidden.
//   colorFor(level) is the name's con colour for gear, or undefined
//   show(info, pic, anchor) fills MiniInfo (and Info, if it is open) and opens MiniInfo:
//   pic is the icon to draw (a number or a reference, 0 for none), anchor the
//   rectangle of what was clicked, taken at the click (it may be redrawn since)
export function createStockItemInfo(doc, data, { mover, colorFor = () => undefined, viewport } = {}) {
  let current = null, miniOpen = false, infoOpen = false;
  const vp = viewport || (() => ({ w: doc.defaultView?.innerWidth || 1024, h: doc.defaultView?.innerHeight || 768 }));

  const mini = buildWindow(doc, data, 'MiniInfo', {
    onClose: () => api.closeMini(),
    onClick: (id, ev) => { if (ev === 'Delve') api.openInfo(); },
    labels: true,
  });
  // Grown to show the INFO row (resizing rebuilds the controls). Only INFO is
  // built; the lower buttons and the use list wait for repair, crafting and salvage.
  mini.resize(mini.width, MINI_H);
  for (const ev of ['Repair', 'Craft', 'Salvage']) { const b = mini.button(ev); if (b) b.el.style.display = 'none'; }
  if (mini.ctl['1200']) mini.ctl['1200'].style.display = 'none';
  Object.assign(mini.el.style, { position: 'fixed', left: '40%', top: '200px', zIndex: 30, display: 'none' });
  mover?.makeMovable(mini.el, 'miniinfo');

  const info = buildWindow(doc, data, 'Info', { onClose: () => api.closeInfo() });
  Object.assign(info.el.style, { position: 'fixed', left: '50%', top: '120px', marginLeft: '-150px', zIndex: 30, display: 'none' });
  mover?.makeMovable(info.el, 'info');

  const fit = (label, value) => {
    const bf = data.bitmapFont && data.bitmapFont(miniFont(label));
    return shorten(String(value), (s) => (bf ? layoutText(bf, s).width : s.length * 5.6) <= miniWidth(label));
  };
  const fillMini = () => {
    const m = current.info, color = m.con && m.lv > 0 ? colorFor(m.lv) : undefined;
    mini.setText('mini_info_string0', fit(0, m.nm), color);
    mini.el.title = m.nm;
    const lines = miniLines(m);
    for (let i = 1; i <= MINI_LINES; i++) mini.setText('mini_info_string' + i, lines[i - 1] ? fit(i, lines[i - 1].text) : '');
    const holder = mini.ctl['2000'];
    if (holder) {
      holder.textContent = '';
      if (current.pic) holder.appendChild(icon(doc, data, current.pic));
    }
  };
  const fillInfo = () => {
    info.setText('info_title', current.info.nm);
    const area = info.area('info_text') || info.area('1001');
    if (area) area.setText(infoText(current.info));
  };

  const api = {
    get isOpen() { return miniOpen; },
    get infoOpen() { return infoOpen; },
    get current() { return current; },
    mini, info,
    show(m, pic, anchor) {
      current = { info: m, pic };
      fillMini();
      if (infoOpen) fillInfo();
      if (!miniOpen) {
        miniOpen = true;
        mini.el.style.display = 'block';
        // Where the player dragged it, or else beside what was clicked.
        if (!mover?.restore('miniinfo') && anchor) {
          const v = vp(), p = placeBeside(anchor, mini.width, mini.height, v.w, v.h);
          Object.assign(mini.el.style, { left: p.x + 'px', top: p.y + 'px', marginLeft: '0px' });
        }
      }
    },
    openInfo() {
      if (!current) return;
      fillInfo();
      infoOpen = true;
      info.el.style.display = 'block';
      mover?.restore('info');
    },
    closeMini() { miniOpen = false; mini.el.style.display = 'none'; },
    closeInfo() { infoOpen = false; info.el.style.display = 'none'; },
  };
  return api;
}
