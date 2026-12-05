// The main menu: what the menu bar's main-menu button opens. Its layout is
// not in the install's XML (the stock client draws it in code), so this is our
// own small menu in the stock dialog frame and buttons, or a plain panel.
// Keyboard opens the Keyboard Configuration window; the rest are greyed until
// they are built.

import { frame, button } from './uiwin.js';

// MAIN_MENU are the entries, in order; why says why one is greyed.
export const MAIN_MENU = [
  { id: 'keyboard', label: 'KEYBOARD' },
  { id: 'options', label: 'OPTIONS', why: 'The game options are not built yet.' },
  { id: 'help', label: 'HELP', why: 'Help is not built yet.' },
];

// createMainMenu builds it. onPick(id) gets an enabled entry's id, after the
// menu has closed. toggle() opens or closes it.
export function createMainMenu(doc, data, { onPick } = {}) {
  let open = false;
  const pick = (id) => { api.toggle(false); onPick?.(id); };
  let root;
  if (data && data.tpl && data.tpl('ButtonTemplate', 'button_wide')) {
    const W = 140, H = 30 + 26 * MAIN_MENU.length;
    root = doc.createElement('div');
    Object.assign(root.style, { position: 'fixed', left: 'calc(50% - 70px)', top: '30%', width: W + 'px', height: H + 'px', zIndex: 16, display: 'none' });
    root.append(frame(doc, data, 'dlg_sm_title_noresize', W, H));
    MAIN_MENU.forEach((m, i) => {
      const b = button(doc, data, 'button_wide', 20, 18 + 26 * i, m.why ? null : () => pick(m.id), m.label);
      if (m.why) { b.disable(); b.title = m.why; }
      root.append(b);
    });
  } else {
    root = doc.createElement('div');
    root.className = 'panel menu';
    for (const m of MAIN_MENU) {
      const b = doc.createElement('button');
      b.textContent = m.label[0] + m.label.slice(1).toLowerCase();
      if (m.why) { b.disabled = true; b.title = m.why; } else b.addEventListener('click', () => pick(m.id));
      root.append(b);
    }
  }
  const stock = !root.className;
  const api = {
    el: root,
    get isOpen() { return open; },
    toggle(on = !open) {
      open = on;
      if (stock) root.style.display = open ? 'block' : 'none';
      else if (open) root.classList.add('open'); else root.classList.remove('open');
    },
  };
  return api;
}
