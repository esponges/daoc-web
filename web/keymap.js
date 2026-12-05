// The keymap: which key does what. Every in-game key press except chat, the
// quickbar digits and the developer keys is looked up here as an action, so a
// player can choose a stock preset or bind each action to a key of their own
// (openspec/specs/keyboard-mapping).
//
// A binding is { code, shift, ctrl, alt }, code a KeyboardEvent.code after
// normalCode. A keymap is { preset, options, bind }, bind mapping an action
// id to a binding or null. The stock presets come from the install's
// keyboard.dat, which uiconv copies to data/ui/keyboard.json as raw slots;
// what each slot means is the table below (docs/formats.md, "Keyboard
// presets").

// ACTIONS, in the order and groups the window lists them. slot is the stock
// preset's slot, held a key that acts while it is down (movement), built
// whether this client can do it yet, key the built-in preset's binding:
// today's keys, used when no stock presets were converted.
export const GROUPS = ['Movement', 'Combat', 'Targeting', 'Interaction', 'Camera', 'Chat', 'Show', 'Misc', 'Extras'];

const A = (id, name, group, slot, flags = '', key = null) => ({
  id, name, group, slot, held: flags.includes('h'), built: flags.includes('b'), key,
});
const K = (code, mods = '') => ({ code, shift: mods.includes('s'), ctrl: mods.includes('c'), alt: mods.includes('a') });

export const ACTIONS = [
  A('forward', 'Move Forward', 'Movement', 0, 'hb', K('KeyW')),
  A('back', 'Move Backward', 'Movement', 1, 'hb', K('KeyS')),
  A('turnLeft', 'Turn Left', 'Movement', 2, 'hb', K('KeyA')),
  A('turnRight', 'Turn Right', 'Movement', 3, 'hb', K('KeyD')),
  A('strafeLeft', 'Strafe Left', 'Movement', 8, 'hb', K('KeyQ')),
  A('strafeRight', 'Strafe Right', 'Movement', 9, 'hb', K('KeyE')),
  A('jump', 'Jump', 'Movement', 4, 'hb', K('Space')),
  A('forward2', 'Move Forward 2', 'Movement', 20, 'hb'),
  A('back2', 'Move Backward 2', 'Movement', 33, 'hb'),
  A('walk', 'Walk / Run', 'Movement', 5, 'b', K('KeyR')),
  A('runLock', 'Run Lock', 'Movement', 42, 'b', K('NumLock')),
  A('runLock2', 'Run Lock 2', 'Movement', 83, 'b'),
  A('sprint', 'Sprint', 'Movement', 66, 'b', K('KeyZ')),
  A('sit', 'Sit / Stand', 'Movement', 57, 'b', K('KeyX')),
  A('follow', 'Follow', 'Movement', 62, 'b'),
  A('stick', 'Stick', 'Movement', 63, 'b'),
  A('face', 'Face', 'Movement', 64, 'b'),

  A('combatMode', 'Attack Mode', 'Combat', 27, 'b'),
  A('groundTarget', 'Ground Target', 'Combat', 44, 'b', K('KeyG')),
  A('consider', 'Consider', 'Combat', 43),
  A('rightHand', 'Right Hand Weapon', 'Combat', 68),
  A('twoHand', 'Two Handed Weapon', 'Combat', 69),
  A('ranged', 'Ranged Weapon', 'Combat', 70),

  A('targetEnemy', 'Nearest Enemy', 'Targeting', 24, 'b', K('Tab')),
  A('targetFriend', 'Nearest Friend', 'Targeting', 25),
  A('targetObject', 'Nearest Object', 'Targeting', 26),
  A('lastAttacker', 'Last Attacker', 'Targeting', 35),
  A('nearestLoot', 'Nearest Loot', 'Targeting', 72),
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => A('targetGroup' + n, 'Target Group #' + n, 'Targeting', 44 + n)),

  A('open', 'Select / Open', 'Interaction', 11),
  A('getItem', 'Get Item', 'Interaction', 21),
  A('useItem', 'Use Item', 'Interaction', 34),
  A('useItem2', 'Use Item 2', 'Interaction', 71),
  A('sell', 'Sell', 'Interaction', 29),
  A('destroy', 'Destroy Item', 'Interaction', 38),
  A('delve', 'Information / Delve', 'Interaction', 60),
  A('torch', 'Torch', 'Interaction', 22, 'b', K('KeyT')),

  A('lookUp', 'Look Up', 'Camera', 12),
  A('lookDown', 'Look Down', 'Camera', 13),
  A('resetCamera', 'Camera Reset', 'Camera', 14),
  A('mouselook', 'Mouse Look Toggle', 'Camera', 39),
  A('panCamera', 'Camera Pan', 'Camera', 61),
  A('mousePan', 'Mouse Pan', 'Camera', 78),
  A('cameraToggle', 'Camera Toggle', 'Camera', 86),

  A('reply', 'Reply', 'Chat', 36),
  A('chatLog', 'Chat Logging', 'Chat', 37),
  A('chatPageUp', 'Chat Page Up', 'Chat', 53),
  A('chatPageDown', 'Chat Page Down', 'Chat', 54),
  A('sysPageUp', 'System Page Up', 'Chat', 55),
  A('sysPageDown', 'System Page Down', 'Chat', 56),

  A('showStats', 'Show Stats', 'Show', 30, 'b', K('KeyC')),
  A('showInventory', 'Show Inventory', 'Show', 31, 'b', K('KeyI')),
  A('showGroup', 'Show Group', 'Show', 32, 'b'),
  A('showSpells', 'Show Spells', 'Show', 28, 'b', K('KeyP')),
  A('showSkills', 'Show Skills', 'Show', 40, 'b'),
  A('showCombat', 'Show Combat Styles', 'Show', 41, 'b'),
  A('map', 'Map Window', 'Show', 79, 'b', K('KeyM')),
  A('journal', 'Quest Journal', 'Show', 82, 'b', K('KeyJ')),
  A('craft', 'Craft', 'Show', 65, 'b', K('KeyY')),
  A('commandWindow', 'Command Window', 'Show', 67, 'b', K('KeyM', 's')),
  A('warMap', 'Realm War Map', 'Show', 81),
  A('compass', 'Compass', 'Show', 59),
  A('charInfo', 'Character Info', 'Show', 84),
  A('toggleInterface', 'Toggle Interface', 'Show', 80),

  A('help', 'Help', 'Misc', 10),
  A('toggleNames', 'Toggle Names', 'Misc', 19),
  A('perfMeter', 'Performance Meter', 'Misc', 58),
  A('screenshot', 'Take Screenshot', 'Misc', 85),

  // Ours, with no stock slot: stock players reached these from a quickbar.
  A('concWindow', 'Concentration Window', 'Extras', undefined, 'b', K('KeyK')),
  A('friendsWindow', 'Friends Window', 'Extras', undefined, 'b', K('KeyO')),
  A('guildWindow', 'Guild Window', 'Extras', undefined, 'b', K('KeyU')),
  A('shoot', 'Draw / Fire Bow', 'Extras', undefined, 'b', K('KeyB')),
  A('criticalShot', 'Critical Shot', 'Extras', undefined, 'b', K('KeyB', 's')),
  A('rapidFire', 'Rapid Fire', 'Extras', undefined, 'b', K('KeyN')),
  A('stealth', 'Stealth', 'Extras', undefined, 'b', K('KeyH')),
  A('clearGround', 'Clear Ground Target', 'Extras', undefined, 'b', K('KeyG', 's')),
];

export const ACTION = Object.fromEntries(ACTIONS.map((a) => [a.id, a]));

// SCANCODES turns a preset's DirectInput scancode into a KeyboardEvent.code.
// The stock client reads the numeric keypad and the arrow block as one key
// (scancode 72 is "Up" whichever was pressed); normalCode does the same here.
export const SCANCODES = {
  1: 'Escape', 2: 'Digit1', 3: 'Digit2', 4: 'Digit3', 5: 'Digit4', 6: 'Digit5', 7: 'Digit6', 8: 'Digit7',
  9: 'Digit8', 10: 'Digit9', 11: 'Digit0', 12: 'Minus', 13: 'Equal', 14: 'Backspace', 15: 'Tab',
  16: 'KeyQ', 17: 'KeyW', 18: 'KeyE', 19: 'KeyR', 20: 'KeyT', 21: 'KeyY', 22: 'KeyU', 23: 'KeyI', 24: 'KeyO',
  25: 'KeyP', 26: 'BracketLeft', 27: 'BracketRight', 28: 'Enter', 29: 'ControlLeft', 30: 'KeyA', 31: 'KeyS',
  32: 'KeyD', 33: 'KeyF', 34: 'KeyG', 35: 'KeyH', 36: 'KeyJ', 37: 'KeyK', 38: 'KeyL', 39: 'Semicolon',
  40: 'Quote', 41: 'Backquote', 42: 'ShiftLeft', 43: 'Backslash', 44: 'KeyZ', 45: 'KeyX', 46: 'KeyC',
  47: 'KeyV', 48: 'KeyB', 49: 'KeyN', 50: 'KeyM', 51: 'Comma', 52: 'Period', 53: 'Slash', 54: 'ShiftLeft',
  55: 'NumpadMultiply', 56: 'AltLeft', 57: 'Space', 58: 'CapsLock', 59: 'F1', 60: 'F2', 61: 'F3', 62: 'F4',
  63: 'F5', 64: 'F6', 65: 'F7', 66: 'F8', 67: 'F9', 68: 'F10', 69: 'NumLock', 70: 'ScrollLock', 71: 'Home',
  72: 'ArrowUp', 73: 'PageUp', 74: 'NumpadSubtract', 75: 'ArrowLeft', 76: 'Numpad5', 77: 'ArrowRight',
  78: 'NumpadAdd', 79: 'End', 80: 'ArrowDown', 81: 'PageDown', 82: 'Insert', 83: 'Delete', 87: 'F11', 88: 'F12',
};

// MOUSE names the preset codes from 100 up: shown in the window, never
// matched against a key (mouse buttons are not rebound).
export const MOUSE = { 100: 'Left Mouse', 101: 'Right Mouse', 102: 'Middle Mouse', 103: 'Mouse4', 104: 'Mouse5', 110: 'Left+Right Mouse' };
const NO_KEY = 109; // "<No Key>": the slot is deliberately empty

const ALIAS = {
  Numpad7: 'Home', Numpad8: 'ArrowUp', Numpad9: 'PageUp', Numpad4: 'ArrowLeft', Numpad6: 'ArrowRight',
  Numpad1: 'End', Numpad2: 'ArrowDown', Numpad3: 'PageDown', Numpad0: 'Insert', NumpadDecimal: 'Delete',
  NumpadEnter: 'Enter', ShiftRight: 'ShiftLeft', ControlRight: 'ControlLeft', AltRight: 'AltLeft',
  IntlBackslash: 'Backslash',
};
export const normalCode = (code) => ALIAS[code] || code || '';

const MODIFIER = { ShiftLeft: 'shift', ControlLeft: 'ctrl', AltLeft: 'alt', MetaLeft: 'meta', MetaRight: 'meta', OSLeft: 'meta', OSRight: 'meta' };
// modifierOf says which modifier a (normalised) code is, or ''.
export const modifierOf = (code) => MODIFIER[normalCode(code)] || '';

const NAMES = {
  Space: 'Space', Tab: 'Tab', Enter: 'Enter', Escape: 'Escape', Backspace: 'Backspace', Minus: '-', Equal: '=',
  BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Backquote: '`', Backslash: '\\', Comma: ',',
  Period: '.', Slash: '/', ControlLeft: 'Ctrl', AltLeft: 'Alt', ShiftLeft: 'Shift', CapsLock: 'Caps',
  NumLock: 'NumLock', ScrollLock: 'Scroll', Home: 'Home', End: 'End', PageUp: 'PgUp', PageDown: 'PgDn',
  Insert: 'Ins', Delete: 'Del', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
  Numpad5: 'NumPad Center', NumpadAdd: 'NumPad +', NumpadSubtract: 'NumPad -', NumpadMultiply: 'NumPad *',
  NumpadDivide: 'NumPad /', PrintScreen: 'PrtScr', Pause: 'Pause', ContextMenu: 'Menu',
};
// codeName is a key in words: "W", "3", "F5", "Up".
export function codeName(code) {
  if (NAMES[code]) return NAMES[code];
  let m = /^Key([A-Z])$/.exec(code) || /^Digit(\d)$/.exec(code) || /^(F\d+)$/.exec(code);
  if (m) return m[1];
  m = /^Numpad(\d)$/.exec(code);
  return m ? 'NumPad ' + m[1] : code;
}

// bindingName is a binding in words, as the window lists it: "Shift-M".
export function bindingName(b) {
  if (!b) return '';
  if (b.mouse) return MOUSE[b.mouse] || 'Mouse';
  return (b.ctrl ? 'Ctrl-' : '') + (b.alt ? 'Alt-' : '') + (b.shift ? 'Shift-' : '') + codeName(b.code);
}

const same = (a, b) => !!a && !!b && !a.mouse && !b.mouse && a.code === b.code && !!a.shift === !!b.shift && !!a.ctrl === !!b.ctrl && !!a.alt === !!b.alt;

// BROWSER are combinations a page is never given: the browser acts on them first.
const BROWSER = [K('KeyN', 'c'), K('KeyN', 'cs'), K('KeyT', 'c'), K('KeyT', 'cs'), K('KeyW', 'c'), K('Tab', 'c'), K('Tab', 'cs')];
// FIXED are keys the client keeps for itself whatever the keymap says.
const FIXED = { Enter: 'opens the chat line', Slash: 'opens the chat line', Escape: 'cancels and clears the target' };

// whyNot says why a binding may not be made, or '' when it may.
export function whyNot(b) {
  if (!b || b.mouse) return 'Mouse buttons cannot be bound here.';
  const name = bindingName(b);
  if (/^Digit\d$/.test(b.code) && !b.ctrl) return `The key '${name}' belongs to the quickbars and may not be bound to an action.`;
  if (BROWSER.some((x) => same(x, b))) return `The key '${name}' is kept by the browser and may not be bound to an action.`;
  if (FIXED[b.code] && !b.shift && !b.ctrl && !b.alt) return `The key '${name}' ${FIXED[b.code]} and may not be bound to an action.`;
  if (b.code === 'Backquote' && b.ctrl) return `The key '${name}' shows the developer panel and may not be bound to an action.`;
  return '';
}

const STOCK_OPTIONS = (o = {}) => ({
  alt: o.AltModifier !== 0, ctrl: o.CtrlModifier !== 0,
  forwardBreaksRunlock: !!o.ForwardBreaksRunlock, modifiersBreakMoveKeys: !!o.ModifiersBreakMoveKeys,
});

// PRESETS are the stock presets' names in keyboard.json and their buttons.
export const PRESETS = { rpg: 'rpgdefault', fps: 'fpsdefault', mmo: 'mmodefault' };

// placeExtras gives each Extras action its built-in key when no other action
// holds it.
function placeExtras(bind) {
  const taken = Object.values(bind).filter(Boolean);
  for (const a of ACTIONS) {
    if (a.group !== 'Extras' || bind[a.id] !== undefined) continue;
    bind[a.id] = a.key && !taken.some((t) => same(t, a.key)) ? { ...a.key } : null;
    if (bind[a.id]) taken.push(bind[a.id]);
  }
  return bind;
}

// fromStock is the keymap of one stock preset ({ options, keys, mods } from
// keyboard.json). Slots this client has no action for are left out; a key the
// player may not bind leaves its action unbound.
export function fromStock(name, p) {
  const bind = {};
  for (const a of ACTIONS) {
    if (a.slot === undefined) continue;
    const key = (p.keys || [])[a.slot] || 0, mod = (p.mods || [])[a.slot] || 0;
    let b = null;
    if (key >= 100 && key !== NO_KEY && MOUSE[key]) b = { mouse: key };
    else if (SCANCODES[key]) b = { code: SCANCODES[key], shift: !!(mod & 1), ctrl: !!(mod & 2), alt: !!(mod & 4) };
    if (b && !b.mouse && whyNot(b)) b = null;
    // One key, one action: an earlier action in the list keeps it.
    if (b && !b.mouse && Object.values(bind).some((t) => same(t, b))) b = null;
    bind[a.id] = b;
  }
  return { preset: name, options: STOCK_OPTIONS(p.options), bind: placeExtras(bind) };
}

// builtIn is the client's own preset: the keys it had before keymaps.
export function builtIn() {
  const bind = {};
  for (const a of ACTIONS) bind[a.id] = a.key ? { ...a.key } : null;
  return { preset: 'builtin', options: { alt: true, ctrl: true, forwardBreaksRunlock: false, modifiersBreakMoveKeys: false }, bind };
}

// presetMap is the keymap for a preset name ('rpg', 'fps', 'mmo', 'builtin'),
// or null when the presets did not include it.
export function presetMap(name, presets) {
  if (name === 'builtin') return builtIn();
  const p = presets && presets[PRESETS[name]];
  return p ? fromStock(name, p) : null;
}

// defaultMap is a new player's keymap: the RPG default when the stock presets
// were converted, the built-in preset when not.
export const defaultMap = (presets) => presetMap('rpg', presets) || builtIn();

export const clone = (m) => ({ preset: m.preset, options: { ...m.options }, bind: Object.fromEntries(Object.entries(m.bind).map(([k, v]) => [k, v ? { ...v } : null])) });

// bind binds an action to a key in a copy of the map. It returns { map } on
// success, with lost naming the action that held the key before, or
// { error } when the key may not be bound.
export function bindKey(map, id, b) {
  const err = whyNot(b);
  if (err) return { error: err };
  const next = clone(map);
  let lost = null;
  for (const [k, v] of Object.entries(next.bind)) {
    if (k !== id && same(v, b)) { next.bind[k] = null; lost = k; }
  }
  next.bind[id] = { code: b.code, shift: !!b.shift, ctrl: !!b.ctrl, alt: !!b.alt };
  next.preset = 'custom';
  return { map: next, lost };
}

// clearKey unbinds an action in a copy of the map.
export function clearKey(map, id) {
  const next = clone(map);
  next.bind[id] = null;
  next.preset = 'custom';
  return next;
}

// eventBinding is what a key press would be bound as, under the map's
// options: Ctrl and Alt count as modifiers only while their option is on.
export function eventBinding(map, e) {
  const o = map.options;
  return { code: normalCode(e.code), shift: !!e.shiftKey, ctrl: !!e.ctrlKey && o.ctrl, alt: !!e.altKey && o.alt };
}

// pressed is the action a key press means, or null. Held actions are not
// returned: they are read with held.
export function pressed(map, e) {
  const b = eventBinding(map, e);
  if (modifierOf(b.code) === 'ctrl') b.ctrl = false;
  if (modifierOf(b.code) === 'alt') b.alt = false;
  if (modifierOf(b.code) === 'shift') b.shift = false;
  for (const a of ACTIONS) {
    const x = map.bind[a.id];
    if (a.held || !x || x.mouse) continue;
    // With a modifier option off the event never carries it, so a binding
    // that uses it is never matched.
    if (same(x, b)) return a.id;
  }
  return null;
}

// held says whether an action's key is among the keys held down (codes as
// KeyboardEvent.code). Modifiers do not matter: holding Shift to sprint does
// not stop the forward key.
export function held(map, id, keys) {
  const x = map.bind[id];
  if (!x || x.mouse) return false;
  for (const k of keys) if (normalCode(k) === x.code) return true;
  return false;
}

// dispatch runs the handler for the action a key press means, if there is
// one in handlers, and returns that action's id; otherwise null. A held-down
// key repeating does not run it again.
export function dispatch(map, e, handlers) {
  const id = pressed(map, e);
  if (!id || !handlers[id]) return null;
  if (e.preventDefault) e.preventDefault();
  if (!e.repeat) handlers[id](e);
  return id;
}

// heldActionOf is the held action whose key this is, or null: used to see a
// movement key going down (to break Run Lock).
export function heldActionOf(map, code) {
  const c = normalCode(code);
  for (const a of ACTIONS) {
    const x = map.bind[a.id];
    if (a.held && x && !x.mouse && x.code === c) return a.id;
  }
  return null;
}

// moveAxes is the movement input the held keys give: fwd and strafe -1, 0 or
// 1, turn -1, 0 or 1 (right positive), jump. runLock moves forward without a
// key, unless back is held.
export function moveAxes(map, keys, runLock = false) {
  const h = (id) => held(map, id, keys);
  const fwd = (h('forward') || h('forward2') || runLock ? 1 : 0) - (h('back') || h('back2') ? 1 : 0);
  return {
    fwd,
    strafe: (h('strafeRight') ? 1 : 0) - (h('strafeLeft') ? 1 : 0),
    turn: (h('turnRight') ? 1 : 0) - (h('turnLeft') ? 1 : 0),
    jump: h('jump'),
  };
}

// runLockAfter is Run Lock's state after an action's key goes down: the Run
// Lock keys toggle it, a backward key stops it, and so does a forward key when
// the preset says forward breaks run-lock.
export function runLockAfter(map, locked, id) {
  if (id === 'runLock' || id === 'runLock2') return !locked;
  if (id === 'back' || id === 'back2') return false;
  if ((id === 'forward' || id === 'forward2') && map.options.forwardBreaksRunlock) return false;
  return locked;
}

// releaseOnModifier drops the held movement keys when a modifier goes down
// and the preset says modifiers break move keys. keys is a Set of codes.
export function releaseOnModifier(map, code, keys) {
  if (!map.options.modifiersBreakMoveKeys || !modifierOf(code)) return;
  for (const k of [...keys]) if (heldActionOf(map, k)) keys.delete(k);
}

// boundTo is the action a binding belongs to, or null.
export function boundTo(map, b) {
  for (const a of ACTIONS) if (same(map.bind[a.id], b)) return a.id;
  return null;
}

export const STORAGE_KEY = 'keymap.v1';

// save keeps the map in storage (localStorage); a storage that refuses is
// ignored.
export function save(storage, map) {
  try { storage.setItem(STORAGE_KEY, JSON.stringify(map)); } catch { /* not kept */ }
}

const validBinding = (v) => v === null || (v && typeof v === 'object' && (
  (typeof v.mouse === 'number' && MOUSE[v.mouse]) ||
  (typeof v.code === 'string' && /^[A-Za-z0-9]{1,24}$/.test(v.code))));

// load is the saved keymap, or the default when there is none or it cannot
// be read. Entries that do not make sense are dropped and take the default's
// binding; actions added since it was saved take the default's too.
export function load(storage, presets) {
  const def = defaultMap(presets);
  let raw = null;
  try { raw = JSON.parse(storage.getItem(STORAGE_KEY) || 'null'); } catch { raw = null; }
  if (!raw || typeof raw !== 'object' || !raw.bind || typeof raw.bind !== 'object') return def;
  const out = clone(def);
  out.preset = typeof raw.preset === 'string' ? raw.preset : 'custom';
  for (const k of ['alt', 'ctrl', 'forwardBreaksRunlock', 'modifiersBreakMoveKeys']) {
    if (raw.options && typeof raw.options[k] === 'boolean') out.options[k] = raw.options[k];
  }
  for (const a of ACTIONS) {
    if (!(a.id in raw.bind) || !validBinding(raw.bind[a.id])) continue;
    const v = raw.bind[a.id];
    out.bind[a.id] = v && (v.mouse ? { mouse: v.mouse } : { code: normalCode(v.code), shift: !!v.shift, ctrl: !!v.ctrl, alt: !!v.alt });
  }
  // A key held by two actions after this (a damaged save) stays with the first.
  for (const a of ACTIONS) {
    const v = out.bind[a.id];
    if (!v || v.mouse) continue;
    if (ACTIONS.some((o) => o !== a && ACTIONS.indexOf(o) < ACTIONS.indexOf(a) && same(out.bind[o.id], v))) out.bind[a.id] = null;
  }
  return out;
}

// loadPresets fetches the converted stock presets, or null without them.
export async function loadPresets(url = 'data/ui/keyboard.json', fetchFn = globalThis.fetch) {
  try {
    const r = await fetchFn(url);
    if (!r.ok) return null;
    const j = await r.json();
    return j && j.presets ? j.presets : null;
  } catch { return null; }
}
