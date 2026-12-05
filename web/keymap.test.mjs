// node web/keymap.test.mjs
import assert from 'node:assert/strict';
import {
  ACTIONS, ACTION, GROUPS, SCANCODES, MOUSE, normalCode, codeName, bindingName, whyNot, fromStock, builtIn,
  presetMap, defaultMap, bindKey, clearKey, pressed, held, boundTo, save, load, STORAGE_KEY, eventBinding,
  dispatch, heldActionOf, moveAxes, runLockAfter, releaseOnModifier,
} from './keymap.js';

const ev = (code, mods = '') => ({ code, shiftKey: mods.includes('s'), ctrlKey: mods.includes('c'), altKey: mods.includes('a') });
const memStore = (init = {}) => { const m = { ...init }; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, m }; };
const SC = Object.fromEntries(Object.entries(SCANCODES).map(([k, v]) => [v, +k])); // code -> scancode (first wins below)

// A synthetic preset: slot -> [scancode, modifier bits].
function preset(slots, options = { AltModifier: 1, CtrlModifier: 1 }) {
  const keys = new Array(90).fill(0), mods = new Array(90).fill(0);
  for (const [s, [k, m]] of Object.entries(slots)) { keys[s] = k; mods[s] = m || 0; }
  return { options, keys, mods };
}

// The table: every action has a known group, ids and stock slots are unique,
// and every built action that the built-in preset binds has a legal key.
{
  const ids = new Set(), slots = new Set();
  for (const a of ACTIONS) {
    assert.ok(GROUPS.includes(a.group), a.id + ' group');
    assert.ok(!ids.has(a.id), 'duplicate id ' + a.id); ids.add(a.id);
    if (a.slot !== undefined) { assert.ok(!slots.has(a.slot), 'slot ' + a.slot + ' twice'); slots.add(a.slot); }
    if (a.key) assert.equal(whyNot(a.key), '', a.id + ' built-in key');
    if (a.group === 'Extras') assert.equal(a.slot, undefined);
  }
}

// The slot table (docs/formats.md, "Keyboard presets"): each stock slot means
// one action. Unknown slots (6, 7, 15-18, 23, 73-77 and the rest) are absent.
{
  const want = {
    0: 'forward', 1: 'back', 2: 'turnLeft', 3: 'turnRight', 4: 'jump', 5: 'walk', 8: 'strafeLeft', 9: 'strafeRight',
    10: 'help', 11: 'open', 12: 'lookUp', 13: 'lookDown', 14: 'resetCamera', 19: 'toggleNames', 20: 'forward2',
    21: 'getItem', 22: 'torch', 24: 'targetEnemy', 25: 'targetFriend', 26: 'targetObject', 27: 'combatMode',
    28: 'showSpells', 29: 'sell', 30: 'showStats', 31: 'showInventory', 32: 'showGroup', 33: 'back2', 34: 'useItem',
    35: 'lastAttacker', 36: 'reply', 37: 'chatLog', 38: 'destroy', 39: 'mouselook', 40: 'showSkills',
    41: 'showCombat', 42: 'runLock', 43: 'consider', 44: 'groundTarget', 45: 'targetGroup1', 52: 'targetGroup8',
    53: 'chatPageUp', 54: 'chatPageDown', 55: 'sysPageUp', 56: 'sysPageDown', 57: 'sit', 58: 'perfMeter',
    59: 'compass', 60: 'delve', 61: 'panCamera', 62: 'follow', 63: 'stick', 64: 'face', 65: 'craft', 66: 'sprint',
    67: 'commandWindow', 68: 'rightHand', 69: 'twoHand', 70: 'ranged', 71: 'useItem2', 72: 'nearestLoot',
    78: 'mousePan', 79: 'map', 80: 'toggleInterface', 81: 'warMap', 82: 'journal', 83: 'runLock2', 84: 'charInfo',
    85: 'screenshot', 86: 'cameraToggle',
  };
  for (const [slot, id] of Object.entries(want)) assert.equal(ACTION[id].slot, +slot, `slot ${slot} is ${id}`);
  // Each slot's key lands on its action: give every slot a different F-key or letter.
  const letters = Object.keys(SCANCODES).map(Number).filter((k) => /^Key|^F\d/.test(SCANCODES[k]));
  for (const a of ACTIONS.filter((x) => x.slot !== undefined && x.slot !== 78)) {
    const k = letters[a.slot % letters.length];
    const m = fromStock('t', preset({ [a.slot]: [k, 1] }));
    assert.deepEqual(m.bind[a.id], { code: SCANCODES[k], shift: true, ctrl: false, alt: false }, a.id);
  }
}

// Scancodes: every code a preset can name maps back, and the numeric keypad
// reads as the arrow block, as the stock client reads it.
{
  for (const [k, code] of Object.entries(SCANCODES)) assert.ok(SC[code] !== undefined, k);
  assert.equal(normalCode('Numpad8'), 'ArrowUp');
  assert.equal(normalCode('ShiftRight'), 'ShiftLeft');
  assert.equal(codeName('ArrowUp'), 'Up');
  assert.equal(bindingName({ code: 'KeyM', shift: true }), 'Shift-M');
  assert.equal(bindingName({ mouse: 110 }), MOUSE[110]);
}

// Scenario: A rebound action. Show Inventory on F2; I no longer opens it.
{
  let m = builtIn();
  ({ map: m } = bindKey(m, 'showInventory', { code: 'F2' }));
  assert.equal(pressed(m, ev('F2')), 'showInventory');
  assert.equal(pressed(m, ev('KeyI')), null);
}

// Scenario: A modifier binding. Map on Shift-M is not plain M.
{
  let m = builtIn();
  m = clearKey(m, 'commandWindow');
  ({ map: m } = bindKey(m, 'map', { code: 'KeyM', shift: true }));
  assert.equal(pressed(m, ev('KeyM', 's')), 'map');
  assert.equal(pressed(m, ev('KeyM')), null);
}

// Scenario: A held movement action, whatever modifier is down; held actions
// are not "pressed".
{
  let m = builtIn();
  ({ map: m } = bindKey(m, 'forward', { code: 'ArrowUp' }));
  assert.ok(held(m, 'forward', new Set(['ArrowUp', 'ShiftLeft'])));
  assert.ok(held(m, 'forward', new Set(['Numpad8'])));
  assert.ok(!held(m, 'forward', new Set(['KeyW'])));
  assert.equal(pressed(m, ev('ArrowUp')), null);
}

// Scenario: Choosing a preset; a first session with converted data starts on RPG.
{
  const presets = {
    rpgdefault: preset({ 0: [17], 31: [23] }),
    fpsdefault: preset({ 0: [18], 31: [48, 4] }),
  };
  const fps = presetMap('fps', presets);
  assert.equal(fps.bind.forward.code, 'KeyE');
  assert.deepEqual(fps.bind.showInventory, { code: 'KeyB', shift: false, ctrl: false, alt: true });
  assert.equal(presetMap('mmo', presets), null);
  assert.equal(defaultMap(presets).preset, 'rpg');
  assert.equal(load(memStore(), presets).bind.forward.code, 'KeyW');
}

// Scenario: No install data: the built-in preset is today's keys.
{
  const m = load(memStore(), null);
  assert.equal(m.preset, 'builtin');
  assert.ok(held(m, 'forward', ['KeyW']));
  assert.equal(pressed(m, ev('KeyI')), 'showInventory');
  assert.equal(pressed(m, ev('KeyM')), 'map');
  assert.equal(pressed(m, ev('KeyM', 's')), 'commandWindow');
}

// Scenario: Binding a quickbar key, or one the browser keeps; Enter stays the chat key.
{
  const m = builtIn();
  const r = bindKey(m, 'map', { code: 'Digit3' });
  assert.match(r.error, /quickbars/);
  assert.equal(m.bind.map.code, 'KeyM');
  assert.match(bindKey(m, 'map', { code: 'Digit3', shift: true }).error, /quickbars/);
  assert.equal(bindKey(m, 'map', { code: 'Digit3', ctrl: true }).error, undefined);
  assert.match(bindKey(m, 'map', { code: 'KeyN', ctrl: true }).error, /browser/);
  assert.match(bindKey(m, 'map', { code: 'Enter' }).error, /chat/);
}

// Scenario: A preset key the browser keeps starts unbound; so does a digit.
{
  const m = fromStock('t', preset({ 19: [49, 2], 27: [2] }));
  assert.equal(m.bind.toggleNames, null);
  assert.equal(m.bind.combatMode, null);
}

// Scenario: Taking a key moves it and names the loser.
{
  const r = bindKey(builtIn(), 'map', { code: 'KeyI' });
  assert.equal(r.lost, 'showInventory');
  assert.equal(r.map.bind.showInventory, null);
  assert.equal(pressed(r.map, ev('KeyI')), 'map');
}

// Scenario: Alt as a key when "ALT Key as Modifier" is off; and an Alt
// binding is not matched then.
{
  let m = builtIn();
  m.options.alt = false;
  assert.deepEqual(eventBinding(m, ev('AltLeft', 'a')), { code: 'AltLeft', shift: false, ctrl: false, alt: false });
  ({ map: m } = bindKey(m, 'sit', { code: 'AltLeft' }));
  assert.equal(pressed(m, ev('AltLeft', 'a')), 'sit');
  let n = builtIn();
  ({ map: n } = bindKey(n, 'map', { code: 'KeyL', alt: true }));
  assert.equal(pressed(n, ev('KeyL', 'a')), 'map');
  n.options.alt = false;
  assert.equal(pressed(n, ev('KeyL', 'a')), null);
}

// Extras take their built-in key only when the preset left it free.
{
  const m = fromStock('t', preset({ 68: [48] })); // something on B
  assert.equal(m.bind.rightHand.code, 'KeyB');
  assert.equal(m.bind.shoot, null);
  assert.equal(m.bind.rapidFire.code, 'KeyN');
  assert.equal(boundTo(m, { code: 'KeyB' }), 'rightHand');
}

// Mouse slots are shown, never matched; <No Key> is no binding.
{
  const m = fromStock('t', preset({ 78: [100], 20: [110], 39: [109] }));
  assert.deepEqual(m.bind.mousePan, { mouse: 100 });
  assert.equal(bindingName(m.bind.forward2), 'Left+Right Mouse');
  assert.equal(m.bind.mouselook, null);
  assert.ok(!held(m, 'forward2', ['KeyW']));
}

// Scenario: A new session keeps the accepted map; a damaged one is ignored.
{
  const st = memStore();
  const { map } = bindKey(builtIn(), 'showInventory', { code: 'F2' });
  save(st, map);
  const back = load(st, null);
  assert.equal(back.bind.showInventory.code, 'F2');
  assert.equal(back.preset, 'custom');
  for (const bad of ['{nope', '"x"', '{"bind":3}', 'null']) {
    const m = load(memStore({ [STORAGE_KEY]: bad }), null);
    assert.equal(m.bind.showInventory.code, 'KeyI', bad);
  }
  // A bad entry is dropped alone; a key held twice stays with the first action.
  const m = load(memStore({ [STORAGE_KEY]: JSON.stringify({ preset: 'custom', options: { alt: 'x' }, bind: { map: { code: 'Key M!' }, showInventory: { code: 'KeyW' }, nonsense: null } }) }), null);
  assert.equal(m.bind.map.code, 'KeyM');
  assert.equal(m.options.alt, true);
  assert.equal(m.bind.forward.code, 'KeyW');
  assert.equal(m.bind.showInventory, null);
}

// dispatch: the inventory opens on a rebound key, once per press, and the
// old key no longer reaches it.
{
  let opened = 0;
  const h = { showInventory: () => { opened++; } };
  const { map } = bindKey(builtIn(), 'showInventory', { code: 'F2' });
  let prevented = false;
  assert.equal(dispatch(map, { ...ev('F2'), preventDefault: () => { prevented = true; } }, h), 'showInventory');
  assert.equal(dispatch(map, { ...ev('F2'), repeat: true }, h), 'showInventory');
  assert.equal(dispatch(map, ev('KeyI'), h), null);
  assert.equal(opened, 1);
  assert.ok(prevented);
  assert.equal(dispatch(map, ev('KeyM'), h), null); // bound, but no handler here
}

// Movement from held keys, and Run Lock.
{
  const m = builtIn();
  assert.deepEqual(moveAxes(m, new Set(['KeyW', 'KeyD', 'Space'])), { fwd: 1, strafe: 0, turn: 1, jump: true });
  assert.deepEqual(moveAxes(m, new Set(['KeyS', 'KeyQ'])), { fwd: -1, strafe: -1, turn: 0, jump: false });
  assert.equal(moveAxes(m, new Set(), true).fwd, 1);
  assert.equal(moveAxes(m, new Set(['KeyS']), true).fwd, 0);
  assert.equal(heldActionOf(m, 'KeyW'), 'forward');
  assert.equal(heldActionOf(m, 'KeyI'), null);

  // Scenario: Locking and stopping.
  let lock = runLockAfter(m, false, 'runLock');
  assert.equal(lock, true);
  assert.equal(runLockAfter(m, lock, 'forward'), true); // forward does not break it by default
  assert.equal(runLockAfter(m, lock, 'back'), false);
  assert.equal(runLockAfter(m, lock, 'runLock2'), false);
  const fb = builtIn(); fb.options.forwardBreaksRunlock = true;
  assert.equal(runLockAfter(fb, true, 'forward'), false);

  // Modifiers break move keys only when the preset says so.
  const keys = new Set(['KeyW', 'KeyI']);
  releaseOnModifier(m, 'ShiftLeft', keys);
  assert.equal(keys.size, 2);
  const mb = builtIn(); mb.options.modifiersBreakMoveKeys = true;
  releaseOnModifier(mb, 'ShiftRight', keys);
  assert.deepEqual([...keys], ['KeyI']);
}

console.log('keymap ok');
