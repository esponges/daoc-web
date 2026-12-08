// The vault window: a character's 40 vault slots, opened by a vault keeper
// beside the pack. Items move by clicking (a vault item goes to the first free
// pack slot, a pack item to the first free vault slot) or by dragging a cell
// onto another. Built on the stock window frame when the interface is there,
// and as a plain panel when it is not.

import { frame, text, hrButton, layoutText, buildWindow, itemIcon } from './uiwin.js';

export const VAULT_BASE = 1000;
export const VAULT_SLOTS = 40;
export const PACK = 40;
const COLS = 8;
const CELL = 38;
const WIDTH = COLS * CELL + 20;
const HEIGHT = 26 + (VAULT_SLOTS / COLS) * CELL + 44;

// vaultCells is the 40 cells in order, each with the item in it or null.
export function vaultCells(vault) {
  const by = new Map(((vault && vault.items) || []).map((i) => [i.slot, i]));
  return Array.from({ length: VAULT_SLOTS }, (_, i) => ({ slot: VAULT_BASE + i, item: by.get(VAULT_BASE + i) || null }));
}

// firstFreeVault is the first empty vault slot, -1 when it is full.
export function firstFreeVault(vault) {
  const c = vaultCells(vault).find((x) => !x.item);
  return c ? c.slot : -1;
}

// firstFreePack is the first empty pack slot, -1 when the pack is full.
export function firstFreePack(inv) {
  const used = new Set(((inv && inv.items) || []).map((i) => i.slot));
  for (let s = 0; s < PACK; s++) if (!used.has(s)) return s;
  return -1;
}

// vaultRows are the stock vault list's rows: the items held, in slot order,
// each draggable by its slot.
export function vaultRows(vault) {
  return vaultCells(vault).filter((c) => c.item).map((c) => ({
    slot: c.slot, text: c.item.nm + (c.item.n > 1 ? ' x' + c.item.n : ''), icon: itemIcon(c.item),
    title: c.item.nm + (c.item.d ? ' - ' + c.item.d : '') + ' - click: take it to your pack', drag: String(c.slot),
  }));
}

// createStockVault is the vault on the stock Vault window: a list of what is
// held. A click on a row takes the item to the pack, a row can be dragged to a
// pack slot, and a pack item dropped on the window goes into the vault.
function createStockVault(doc, data, { onMove, onClose, onDelve, getInv, mover }) {
  const win = buildWindow(doc, data, 'vault_window', { captions: true, labels: true, onClose: () => onClose?.() });
  Object.assign(win.el.style, { position: 'fixed', left: '50%', top: '110px', marginLeft: '-150px', zIndex: 15, display: 'none' });
  mover?.makeMovable(win.el, 'vault');
  let vault = null, open = false, rows = [];
  const list = win.list('1000');
  if (list) list.onSelect((i) => {
    const r = rows[i];
    if (!r) return;
    const free = firstFreePack(getInv());
    if (free >= 0) onMove?.(r.slot, free);
  });
  if (list) list.onContext((i, row, e) => { const r = rows[i]; if (r) onDelve?.(r.slot, r.icon, e?.currentTarget); });
  win.el.addEventListener('dragover', (e) => e.preventDefault());
  win.el.addEventListener('drop', (e) => {
    e.preventDefault();
    const from = Number(e.dataTransfer?.getData('text/plain'));
    if (!Number.isFinite(from) || from >= VAULT_BASE) return;
    const free = firstFreeVault(vault);
    if (free >= 0) onMove?.(from, free);
  });
  const draw = () => { rows = vaultRows(vault); if (list) list.setRows(rows); };
  return {
    el: win.el,
    get isOpen() { return open; },
    get vault() { return vault; },
    show(m) {
      vault = m; draw();
      if (!open) mover?.restore('vault');
      open = true;
      win.el.style.display = 'block';
    },
    hide() { vault = null; open = false; win.el.style.display = 'none'; },
  };
}

// createVault builds the window, hidden.
//   onMove(from, to)  an item was clicked or dragged
//   onClose()         the Close button was pressed
//   onDelve(slot, pic, el) an item was right-clicked
export function createVault(doc, data, { onMove, onClose, onDelve, getInv = () => null, mover } = {}) {
  if (data && data.window && data.window('vault_window')) return createStockVault(doc, data, { onMove, onClose, onDelve, getInv, mover });
  const root = doc.createElement('div');
  root.className = data ? 'vault-stock' : 'panel vault';
  if (data) Object.assign(root.style, { position: 'relative', width: WIDTH + 'px', height: HEIGHT + 'px', display: 'none' });
  let vault = null;
  let open = false;

  const cellEl = (c) => {
    const d = doc.createElement('div');
    d.className = 'cell' + (c.item ? ' full ' + (c.item.k || '') : '');
    d.dataset.slot = c.slot;
    Object.assign(d.style, { width: CELL - 4 + 'px', height: CELL - 4 + 'px', boxSizing: 'border-box', overflow: 'hidden', fontSize: '10px', lineHeight: '11px',
      border: '1px solid rgba(120,170,220,.25)', borderRadius: '3px', padding: '2px', color: '#e8eef5', cursor: c.item ? 'pointer' : 'default',
      wordBreak: 'break-word', background: c.item ? 'rgba(255,255,255,.07)' : 'transparent' });
    if (c.item) {
      d.textContent = c.item.nm + (c.item.n > 1 ? ' ×' + c.item.n : '');
      d.title = c.item.nm + (c.item.d ? ' — ' + c.item.d : '') + '\nclick: take it to your pack · right-click for more information';
      d.addEventListener('contextmenu', (e) => { e.preventDefault(); onDelve?.(c.slot, itemIcon(c.item), d); });
      d.draggable = true;
      d.addEventListener('dragstart', (e) => e.dataTransfer?.setData('text/plain', String(c.slot)));
      d.addEventListener('click', () => {
        const free = firstFreePack(getInv());
        if (free >= 0) onMove?.(c.slot, free);
      });
    }
    d.addEventListener('dragover', (e) => e.preventDefault());
    d.addEventListener('drop', (e) => {
      e.preventDefault();
      const from = Number(e.dataTransfer?.getData('text/plain'));
      if (Number.isFinite(from) && from !== c.slot) onMove?.(from, c.slot);
    });
    return d;
  };

  function render() {
    root.textContent = '';
    const grid = doc.createElement('div');
    Object.assign(grid.style, { display: 'grid', gridTemplateColumns: `repeat(${COLS}, ${CELL}px)`, gap: '0' });
    for (const c of vaultCells(vault)) grid.appendChild(cellEl(c));
    if (data) {
      root.appendChild(frame(doc, data, 'dlg_background_noresize', WIDTH, HEIGHT));
      const title = text(doc, data, 'arial11', 'Vault', 'rgb(255,255,255)');
      const bf = data.bitmapFont('arial11');
      const tw = bf ? layoutText(bf, 'Vault').width : 0;
      title.style.left = Math.max(8, (WIDTH - tw) / 2) + 'px';
      title.style.top = '7px';
      title.style.pointerEvents = 'none';
      root.appendChild(title);
      Object.assign(grid.style, { position: 'absolute', left: '10px', top: '26px' });
      root.appendChild(grid);
      const close = hrButton(doc, data, 'generic_hr_button', 'CLOSE', 90, () => onClose?.());
      Object.assign(close.el.style, { left: (WIDTH - 90) / 2 + 'px', top: HEIGHT - 34 + 'px' });
      root.appendChild(close.el);
    } else {
      const h = doc.createElement('h2');
      h.textContent = vault && vault.nm ? 'Vault — ' + vault.nm : 'Vault';
      root.appendChild(h);
      root.appendChild(grid);
      const b = doc.createElement('button');
      b.textContent = 'Close';
      b.addEventListener('click', () => onClose?.());
      root.appendChild(b);
    }
  }

  const setOpen = (v) => {
    open = v;
    if (data) root.style.display = v ? 'block' : 'none';
    else root.classList.toggle('open', v);
  };

  return {
    el: root,
    get isOpen() { return open; },
    get vault() { return vault; },
    show(m) { vault = m; render(); setOpen(true); },
    hide() { vault = null; setOpen(false); },
  };
}
