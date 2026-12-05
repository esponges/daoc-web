// The Keyboard Configuration window: the actions by group with their keys,
// click one and press a key to bind it, CLEAR KEY, the stock presets, the
// keyboard options, and ACCEPT / CANCEL (openspec/specs/keyboard-mapping).
//
// The edits are made on a draft; ACCEPT makes it the live keymap and keeps it,
// CANCEL (or closing) throws it away. The stock window is the KeyConfig
// layout; without the converted interface a plain panel does the same.

import { buildWindow } from './uiwin.js';
import {
  ACTIONS, ACTION, GROUPS, bindingName, bindKey, clearKey, clone, eventBinding, modifierOf, presetMap, save,
} from './keymap.js';

// The stock buttons' events, and the preset each reset asks for.
export const KEY_EVENTS = {
  InGameKeyConfigResetRPG: 'rpg', InGameKeyConfigResetFPS: 'fps', InGameKeyConfigResetMMO: 'mmo',
};
// The stock check boxes, by control id, and the option each sets.
export const KEY_CHECKS = { 1010: 'ctrl', 1011: 'alt', 1012: 'forwardBreaksRunlock', 1013: 'modifiersBreakMoveKeys' };
const OPTION_LABELS = {
  ctrl: 'CTRL Key as Modifier', alt: 'ALT Key as Modifier',
  forwardBreaksRunlock: 'Forward breaks run-lock', modifiersBreakMoveKeys: 'Modifiers break move keys',
};

// createKeyEditor is the window's state, with no page: a draft of the live
// keymap and what each click or key press does to it. keyboard is
// {map, presets, store}; say(text) reports a line to the player.
export function createKeyEditor(keyboard, { say = () => {} } = {}) {
  let draft = clone(keyboard.map);
  let waiting = null; // the action a key press will bind
  let message = '';
  const tell = (t) => { message = t; if (t) say(t); };
  const ed = {
    get draft() { return draft; },
    get waiting() { return waiting; },
    get message() { return message; },
    // reset starts again from the live keymap, as the window opens.
    reset() { draft = clone(keyboard.map); waiting = null; message = ''; },
    // rows are the list's lines: a heading per group, then each action and
    // its key; actions this client cannot do yet are greyed.
    rows() {
      const out = [];
      for (const g of GROUPS) {
        out.push({ text: g, header: true });
        for (const a of ACTIONS.filter((x) => x.group === g)) {
          const key = waiting === a.id ? '<press a key>' : bindingName(draft.bind[a.id]);
          out.push({ id: a.id, text: a.name, right: key, on: a.built, title: a.built ? '' : 'Not built yet: binding it does nothing for now.' });
        }
      }
      return out;
    },
    // select chooses the action the next key press binds.
    select(id) {
      if (!ACTION[id]) return;
      waiting = id;
      tell('');
    },
    // key takes a key press while an action is waiting for one. It returns
    // true when the press was for the window (and must go no further).
    key(e) {
      if (!waiting) return false;
      if (e.repeat) return true;
      if (e.code === 'Escape') { waiting = null; tell(''); return true; }
      // A modifier on its own waits for the key it modifies, unless it is
      // not a modifier now (Ctrl or Alt with its option off).
      const mod = modifierOf(e.code);
      if (mod === 'shift' || mod === 'meta' || (mod === 'ctrl' && draft.options.ctrl) || (mod === 'alt' && draft.options.alt)) return true;
      const b = eventBinding(draft, e);
      if (mod) { b.ctrl = false; b.alt = false; b.shift = false; }
      const r = bindKey(draft, waiting, b);
      if (r.error) { tell(r.error); waiting = null; return true; }
      draft = r.map;
      tell(r.lost ? `${ACTION[r.lost].name} no longer has a key: '${bindingName(b)}' is now ${ACTION[waiting].name}.` : '');
      waiting = null;
      return true;
    },
    // clear unbinds the chosen action (CLEAR KEY).
    clear(id = waiting) {
      if (!id) { tell('Choose an action to clear first.'); return; }
      draft = clearKey(draft, id);
      waiting = null;
      tell('');
    },
    // has says whether a stock preset was converted.
    has: (name) => !!presetMap(name, keyboard.presets),
    // preset puts every action on a preset's keys.
    preset(name) {
      const m = presetMap(name, keyboard.presets);
      if (!m) { tell('That preset was not converted (go run ./cmd/uiconv).'); return; }
      draft = m;
      waiting = null;
      tell('');
    },
    setOption(k, v) { draft = clone(draft); draft.options[k] = !!v; },
    // accept makes the draft the live keymap and keeps it.
    accept() {
      keyboard.map = clone(draft);
      if (keyboard.store) save(keyboard.store, keyboard.map);
      waiting = null;
    },
    cancel() { draft = clone(keyboard.map); waiting = null; message = ''; },
  };
  return ed;
}

// createKeyWindow builds the window, stock or plain, around an editor.
// toggle() opens or closes it; closing without ACCEPT discards the edits.
export function createKeyWindow(doc, data, keyboard, { say, mover } = {}) {
  const ed = createKeyEditor(keyboard, { say });
  const view = data && data.window && data.window('KeyConfig') ? stockView(doc, data, ed, mover) : plainView(doc, ed, mover);
  let open = false;
  // While an action waits for its key, the press is the window's alone: this
  // runs before the game's own key handlers, which listen on the window.
  const capture = (e) => {
    if (!open || !ed.waiting) return;
    if (ed.key(e)) {
      e.preventDefault();
      e.stopPropagation();
      view.draw();
    }
  };
  doc.addEventListener('keydown', capture, true);
  const api = {
    el: view.el,
    editor: ed,
    get isOpen() { return open; },
    toggle(on = !open) {
      if (on && !open) ed.reset();
      if (!on && open) ed.cancel();
      open = on;
      view.show(open);
      if (open) view.draw();
    },
  };
  view.onDone = () => api.toggle(false);
  return api;
}

// stockView is the KeyConfig layout: list 1000, the buttons by event, the
// four check boxes, and a line for what the last key press did.
function stockView(doc, data, ed, mover) {
  const v = { onDone: null };
  const win = buildWindow(doc, data, 'KeyConfig', {
    captions: true, labels: true,
    onClose: () => v.onDone?.(),
    onClick: (id, ev) => {
      if (ev === 'InGameKeyConfigClearKey') ed.clear();
      else if (KEY_EVENTS[ev]) ed.preset(KEY_EVENTS[ev]);
      else if (ev === 'InGameKeyConfigAccept') { ed.accept(); v.onDone?.(); return; }
      else if (ev === 'InGameKeyConfigCancel') { v.onDone?.(); return; }
      v.draw();
    },
    disabled: (ev) => (KEY_EVENTS[ev] ? !ed.has(KEY_EVENTS[ev]) : ev === 'QuickBind'),
    tooltip: (ev) => (ev === 'QuickBind' ? 'Quickbinds are not built yet: 1 to 0 use the quickbars.' : KEY_EVENTS[ev] ? 'The stock presets were not converted.' : ''),
  });
  Object.assign(win.el.style, { position: 'fixed', left: '40%', top: '12%', zIndex: 16, display: 'none' });
  mover?.makeMovable(win.el, 'keyconfig');
  const list = win.list('1000');
  if (list) list.onSelect((i, row) => { if (row.id) { ed.select(row.id); v.draw(); } });
  const checks = {};
  for (const [cid, k] of Object.entries(KEY_CHECKS)) {
    const c = win.check(cid);
    if (!c) continue;
    checks[k] = c;
    c.onChange((on) => ed.setOption(k, on));
  }
  // The message sits over the window's three lines of instructions.
  const note = doc.createElement('div');
  Object.assign(note.style, {
    position: 'absolute', left: '8px', top: '280px', width: '284px', height: '44px', display: 'none',
    background: 'rgb(16,16,24)', color: 'rgb(255,192,0)', font: '11px Arial, sans-serif', lineHeight: '14px', overflow: 'hidden',
  });
  win.el.appendChild(note);
  v.el = win.el;
  v.show = (on) => { win.el.style.display = on ? 'block' : 'none'; if (on) mover?.restore('keyconfig'); };
  v.draw = () => {
    if (list) {
      const top = list.top;
      list.setRows(ed.rows());
      list.scrollTo(top);
    }
    for (const [k, c] of Object.entries(checks)) c.set(ed.draft.options[k]);
    note.textContent = ed.message;
    note.style.display = ed.message ? 'block' : 'none';
  };
  return v;
}

// plainView is the same window without the converted interface.
function plainView(doc, ed, mover) {
  const v = { onDone: null };
  const root = doc.createElement('div');
  root.className = 'panel keyconfig';
  const h = doc.createElement('h2');
  h.textContent = 'Keyboard Configuration';
  const hint = doc.createElement('div');
  hint.className = 'keyconfig-hint';
  hint.textContent = 'Click an action, then press the key you want for it.';
  const listEl = doc.createElement('div');
  listEl.className = 'keyconfig-list';
  const note = doc.createElement('div');
  note.className = 'keyconfig-note';
  const opts = doc.createElement('div');
  const boxes = {};
  for (const k of Object.keys(OPTION_LABELS)) {
    const lab = doc.createElement('label');
    const cb = doc.createElement('input');
    cb.type = 'checkbox';
    cb.addEventListener('change', () => ed.setOption(k, cb.checked));
    lab.append(cb, ' ' + OPTION_LABELS[k]);
    boxes[k] = cb;
    opts.append(lab);
  }
  const buttons = doc.createElement('div');
  buttons.className = 'keyconfig-buttons';
  const btn = (label, fn, why) => {
    const b = doc.createElement('button');
    b.textContent = label;
    b.addEventListener('click', fn);
    if (why) { b.disabled = true; b.title = why; }
    buttons.append(b);
    return b;
  };
  btn('Clear key', () => { ed.clear(); v.draw(); });
  for (const [name, label] of [['rpg', 'RPG default'], ['fps', 'FPS default'], ['mmo', 'MMO default']]) {
    btn(label, () => { ed.preset(name); v.draw(); }, ed.has(name) ? '' : 'The stock presets were not converted.');
  }
  btn('Cancel', () => v.onDone?.());
  btn('Accept', () => { ed.accept(); v.onDone?.(); });
  root.append(h, hint, listEl, note, opts, buttons);
  mover?.makeMovable(root, 'keyconfig');
  v.el = root;
  v.show = (on) => { if (on) root.classList.add('open'); else root.classList.remove('open'); };
  v.draw = () => {
    const top = listEl.scrollTop;
    listEl.replaceChildren();
    for (const r of ed.rows()) {
      const line = doc.createElement('div');
      if (r.header) { line.className = 'keyconfig-group'; line.textContent = r.text; listEl.append(line); continue; }
      line.className = 'keyconfig-row' + (r.on ? '' : ' off') + (ed.waiting === r.id ? ' waiting' : '');
      if (r.title) line.title = r.title;
      const name = doc.createElement('span');
      name.textContent = r.text;
      const key = doc.createElement('span');
      key.className = 'keyconfig-key';
      key.textContent = r.right;
      line.append(name, key);
      line.addEventListener('click', () => { ed.select(r.id); v.draw(); });
      listEl.append(line);
    }
    listEl.scrollTop = top;
    for (const [k, cb] of Object.entries(boxes)) cb.checked = !!ed.draft.options[k];
    note.textContent = ed.message;
  };
  return v;
}
