// node web/pet.test.mjs
import assert from 'node:assert/strict';
import { petView, ownerLabel, petOrderText, createPetWindow } from './pet.js';

const doc = {
  createElement(tag) {
    const classes = new Set();
    const e = {
      tag, style: {}, dataset: {}, children: [], listeners: {},
      appendChild(c) { this.children.push(c); return c; },
      append(...cs) { cs.forEach((c) => this.children.push(c)); },
      replaceChildren(...cs) { this.children = cs; },
      addEventListener(t, f) { this.listeners[t] = f; },
      classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c) },
    };
    let text = '';
    Object.defineProperty(e, 'textContent', { get: () => text, set: (v) => { text = v; } });
    Object.defineProperty(e, 'className', { get: () => [...classes].join(' '), set: (v) => { classes.clear(); String(v).split(/\s+/).filter(Boolean).forEach((c) => classes.add(c)); } });
    return e;
  },
};
const walk = (e, f) => { f(e); (e.children || []).forEach((c) => walk(c, f)); };
const find = (e, pred) => { const out = []; walk(e, (x) => { if (pred(x)) out.push(x); }); return out; };

const m = { t: 'pet', id: 1500000001, nm: 'spirit fighter', lv: 8, hp: 0.5, st: 'defensive', md: 'follow', mn: [{ id: 1500000002, nm: 'bonemage', lv: 7, hp: 1 }] };

// What is drawn.
const v = petView(m);
assert.equal(v.title, 'spirit fighter  (level 8)');
assert.equal(v.hp, 0.5);
assert.equal(v.hpText, '50%');
assert.equal(v.stance, 'defensive');
assert.equal(v.minions[0].text, 'bonemage (7)  100%');
assert.equal(petView({ t: 'pet', cl: true, hp: 0 }), null, 'a closed pet draws nothing');
assert.equal(petView(null), null);
assert.equal(petView({ id: 3, nm: 'x', hp: 4 }).hp, 1, 'health is kept between 0 and 1');
assert.equal(ownerLabel({ ow: 'Alice' }), "Alice's pet");
assert.equal(ownerLabel({}), '');
assert.equal(petOrderText('stay'), '/pet stay');
console.log('ok: pet view');

// The plain panel opens with a pet, gives orders, and closes when it is gone.
const sent = [];
const win = createPetWindow(doc, null, { onOrder: (c) => sent.push(c) });
assert.equal(win.isOpen, false);
win.update(m);
assert.equal(win.isOpen, true);
assert.ok(win.el.classList.contains('open'));
const buttons = find(win.el, (x) => x.tag === 'button');
assert.deepEqual(buttons.map((b) => b.textContent), ['Attack', 'Follow', 'Stay', 'Release', 'Passive', 'Defensive', 'Aggressive']);
assert.ok(buttons[1].classList.contains('on'), 'the current order is marked');
assert.ok(buttons[5].classList.contains('on'), 'the current stance is marked');
buttons[0].listeners.click();
buttons[6].listeners.click();
assert.deepEqual(sent, ['attack', 'aggressive']);
win.update({ t: 'pet', cl: true, hp: 0 });
assert.equal(win.isOpen, false);
assert.equal(win.el.style.display, 'none');
console.log('ok: pet window');

// A right-click on one of the pet's effects asks about it by its number.
{
  const asked = [];
  const w = createPetWindow(doc, null, { onDelve: (r) => asked.push(r.id) });
  w.update({ ...m, fx: [{ id: 31, nm: 'Frenzy', k: 'haste', left: 50, of: 60 }] }, 0);
  find(w.el, (x) => x.classList && x.classList.contains('fx'))[0].listeners.contextmenu({});
  assert.deepEqual(asked, [31]);
  console.log("ok: the pet's effects can be asked about");
}

// The pet's effects show as icons with their time counting down: the six with
// the least left, those with no timer after them.
{
  const { petEffects, MAX_PET_EFFECTS } = await import('./pet.js');
  const m = { t: 'pet', id: 5, nm: 'bone pet', lv: 5, hp: 1, at: 100, fx: [
    { nm: 'Strength of Valhalla', k: 'buff', left: 600, of: 1200 },
    { nm: 'Spirit of Melee', k: 'haste', left: 30, of: 60 },
    { nm: 'Shield of the Dead', k: 'ablative', left: 0, of: 0 },
  ] };
  let rows = petEffects(m, 110);
  assert.deepEqual(rows.map((r) => r.name), ['Spirit of Melee', 'Strength of Valhalla', 'Shield of the Dead'], 'least time left first, no timer last');
  assert.deepEqual(rows.map((r) => r.text), ['20s', '9:50', ''], 'counted down from when the message arrived, blank without a timer');
  assert.equal(petEffects(m, 140)[0].left, 0, 'never below zero');
  m.fx = Array.from({ length: 9 }, (_, i) => ({ nm: 'Buff ' + i, k: 'buff', left: 90 - i, of: 90 }));
  rows = petEffects(m, 100);
  assert.equal(rows.length, MAX_PET_EFFECTS);
  assert.equal(rows[0].name, 'Buff 8', 'the six that end soonest');
  assert.deepEqual(petEffects({ t: 'pet', id: 5, nm: 'x', hp: 1 }, 0), [], 'no effects, no icons');
  const view = petView(m, 100);
  assert.equal(view.effects.length, 6);
  const win = createPetWindow(doc, null, {});
  win.update(m, 100);
  const html = JSON.stringify(win.el.children.map((c) => c.className));
  win.refresh(160);
  assert.ok(win.isOpen);
  console.log('ok: the pet window shows its effects with time left');
}

// The stock window's check boxes follow the pet's stance and movement.
{
  const { petChecked, petIcons, PET_CHECKS } = await import('./petwin.js');
  const v = petView({ t: 'pet', id: 5, nm: 'x', hp: 1, st: 'aggressive', md: 'stay' });
  assert.equal(petChecked('1000', v), true, 'Aggro ticked for an aggressive pet');
  assert.equal(petChecked('1001', v), false);
  assert.equal(petChecked('1004', v), true, 'Stay ticked for a pet that stays');
  assert.equal(petChecked('1003', v), false);
  assert.equal(petChecked('1005', v), false, 'Go Target has no order');
  assert.equal(PET_CHECKS[1002].order, 'passive');
  assert.equal(petChecked('1000', null), false);
  assert.equal(petIcons([{ harmful: false }, { harmful: true }]).length, 2);
  console.log('ok: the stock pet window shows stance and movement from the server');
}
