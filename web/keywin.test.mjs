// node web/keywin.test.mjs
import assert from 'node:assert/strict';
import { createKeyEditor, createKeyWindow } from './keywin.js';
import { builtIn, fromStock, pressed, STORAGE_KEY } from './keymap.js';

const ev = (code, mods = '') => ({ code, shiftKey: mods.includes('s'), ctrlKey: mods.includes('c'), altKey: mods.includes('a') });
const memStore = () => { const m = {}; return { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = v; }, m }; };
const kb = (presets = null) => ({ map: builtIn(), presets, store: memStore() });

// Scenario: Cancel. Three rebinds, then CANCEL: the keys are as they were.
{
  const keyboard = kb();
  const ed = createKeyEditor(keyboard);
  for (const [id, code] of [['map', 'F2'], ['showInventory', 'F3'], ['forward', 'ArrowUp']]) {
    ed.select(id);
    assert.ok(ed.key(ev(code)));
  }
  assert.equal(ed.draft.bind.map.code, 'F2');
  ed.cancel();
  assert.equal(keyboard.map.bind.map.code, 'KeyM');
  assert.equal(ed.draft.bind.map.code, 'KeyM');
  assert.equal(keyboard.store.m[STORAGE_KEY], undefined);
}

// ACCEPT makes the draft live and keeps it.
{
  const keyboard = kb();
  const ed = createKeyEditor(keyboard);
  ed.select('showInventory');
  ed.key(ev('F2'));
  ed.accept();
  assert.equal(pressed(keyboard.map, ev('F2')), 'showInventory');
  assert.match(keyboard.store.m[STORAGE_KEY], /F2/);
}

// Shift alone waits for the key it modifies; Ctrl alone binds when Ctrl is
// not a modifier; Escape gives up; a repeat is swallowed.
{
  const keyboard = kb();
  const ed = createKeyEditor(keyboard);
  ed.select('map');
  assert.ok(ed.key(ev('ShiftLeft', 's')));
  assert.equal(ed.waiting, 'map');
  assert.ok(ed.key(ev('KeyL', 's')));
  assert.deepEqual(ed.draft.bind.map, { code: 'KeyL', shift: true, ctrl: false, alt: false });
  ed.setOption('ctrl', false);
  ed.select('sit');
  ed.key(ev('ControlLeft', 'c'));
  assert.equal(ed.draft.bind.sit.code, 'ControlLeft');
  ed.select('sit');
  assert.ok(ed.key(ev('Escape')));
  assert.equal(ed.waiting, null);
  assert.equal(ed.draft.bind.sit.code, 'ControlLeft');
  assert.equal(ed.key(ev('KeyQ')), false, 'nothing waiting: the key is not the window\'s');
}

// Scenario: Binding a quickbar key: the window says why and the key stays.
{
  const said = [];
  const ed = createKeyEditor(kb(), { say: (t) => said.push(t) });
  ed.select('map');
  ed.key(ev('Digit3'));
  assert.match(ed.message, /quickbars/);
  assert.equal(said.length, 1);
  assert.equal(ed.draft.bind.map.code, 'KeyM');
}

// Taking a key names the action that lost it.
{
  const ed = createKeyEditor(kb());
  ed.select('map');
  ed.key(ev('KeyI'));
  assert.match(ed.message, /Show Inventory no longer has a key/);
  assert.equal(ed.draft.bind.showInventory, null);
}

// CLEAR KEY, presets (missing ones say so), greyed unbuilt rows.
{
  const keys = new Array(90).fill(0), mods = new Array(90).fill(0);
  keys[0] = 18; // E forward
  const keyboard = kb({ fpsdefault: { options: { AltModifier: 0, CtrlModifier: 1, ForwardBreaksRunlock: 1 }, keys, mods } });
  const ed = createKeyEditor(keyboard);
  ed.select('map');
  ed.clear();
  assert.equal(ed.draft.bind.map, null);
  assert.ok(ed.has('fps'));
  assert.ok(!ed.has('rpg'));
  ed.preset('fps');
  assert.equal(ed.draft.bind.forward.code, 'KeyE');
  assert.equal(ed.draft.options.alt, false);
  assert.equal(ed.draft.options.forwardBreaksRunlock, true);
  ed.preset('rpg');
  assert.match(ed.message, /not converted/);
  const rows = ed.rows();
  assert.equal(rows[0].header, true);
  assert.equal(rows.find((r) => r.id === 'consider').on, false);
  assert.equal(rows.find((r) => r.id === 'forward').right, 'E');
  ed.select('torch');
  assert.equal(ed.rows().find((r) => r.id === 'torch').right, '<press a key>');
  assert.deepEqual(fromStock('fps', keyboard.presets.fpsdefault).bind.forward.code, 'KeyE');
}

// The plain window: opening starts from the live map, the capture listener
// keeps a waiting key from the game, closing without ACCEPT discards.
{
  const listeners = {};
  const mk = (tag) => {
    const e = {
      tag, style: {}, dataset: {}, children: [], className: '', scrollTop: 0, title: '', disabled: false, checked: false,
      classList: { s: new Set(), add(c) { this.s.add(c); }, remove(c) { this.s.delete(c); }, contains(c) { return this.s.has(c); } },
      on: {},
      append(...cs) { this.children.push(...cs); },
      appendChild(c) { this.children.push(c); return c; },
      replaceChildren(...cs) { this.children = cs; },
      addEventListener(t, f) { this.on[t] = f; },
    };
    return e;
  };
  const doc = { createElement: mk, addEventListener: (t, f, cap) => { listeners[t] = { f, cap }; } };
  const keyboard = kb();
  const w = createKeyWindow(doc, null, keyboard);
  assert.ok(listeners.keydown.cap, 'listens in the capture phase');
  w.toggle(true);
  assert.ok(w.el.classList.contains('open'));
  w.editor.select('forward');
  let stopped = false, prevented = false;
  listeners.keydown.f({ ...ev('KeyW'), stopPropagation: () => { stopped = true; }, preventDefault: () => { prevented = true; } });
  assert.ok(stopped && prevented, 'scenario: typing in the window does not reach the game');
  assert.equal(w.editor.draft.bind.forward.code, 'KeyW');
  w.editor.select('map');
  w.editor.key(ev('F9'));
  w.toggle(false);
  assert.equal(keyboard.map.bind.map.code, 'KeyM', 'closed without ACCEPT');
  stopped = false;
  listeners.keydown.f({ ...ev('KeyW'), stopPropagation: () => { stopped = true; }, preventDefault() {} });
  assert.ok(!stopped, 'closed: keys go to the game');
}

console.log('keywin ok');
