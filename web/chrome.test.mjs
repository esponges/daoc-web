// Headless checks of the window chrome's small pure parts.
//   node web/chrome.test.mjs

import { clockText, MENU_WHY } from './chrome.js';
import { createMainMenu, MAIN_MENU } from './mainmenu.js';

let failed = 0;
const check = (name, ok, extra = '') => {
  if (!ok) {
    failed++;
    console.log(`FAIL ${name} ${extra}`);
  } else console.log(`ok   ${name}`);
};
const at = (h, m) => new Date(2026, 9, 15, h, m);

check('midnight is 12 AM', clockText(at(0, 5)) === '12:05 AM', clockText(at(0, 5)));
check('morning', clockText(at(9, 30)) === '9:30 AM');
check('noon is 12 PM', clockText(at(12, 0)) === '12:00 PM');
check('afternoon', clockText(at(15, 7)) === '3:07 PM');
check('last minute of the day', clockText(at(23, 59)) === '11:59 PM');

// The main-menu button is no longer greyed; its menu opens the keyboard window.
check('main menu button enabled', !('ToggleMainMenu' in MENU_WHY));
{
  const mk = (tag) => ({
    tag, style: {}, children: [], on: {}, disabled: false, title: '', textContent: '',
    classList: { s: new Set(), add(c) { this.s.add(c); }, remove(c) { this.s.delete(c); }, contains(c) { return this.s.has(c); } },
    append(...c) { this.children.push(...c); }, addEventListener(t, f) { this.on[t] = f; },
  });
  const picked = [];
  const menu = createMainMenu({ createElement: mk }, null, { onPick: (id) => picked.push(id) });
  menu.toggle();
  check('menu opens', menu.isOpen && menu.el.classList.contains('open'));
  const [kb, ...rest] = menu.el.children;
  kb.on.click();
  check('Keyboard picks keyboard and closes the menu', picked[0] === 'keyboard' && !menu.isOpen);
  check('the rest are greyed with a reason', rest.length === MAIN_MENU.length - 1 && rest.every((b) => b.disabled && b.title));
  menu.toggle(); menu.toggle();
  check('a second press closes it', !menu.isOpen);
}

console.log(failed ? `${failed} FAILED` : 'all passed');
process.exit(failed ? 1 : 0);
