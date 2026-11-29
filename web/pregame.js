// The game's front end: character selection and creation, drawn with the
// install's own pregame windows (data/ui/pregame/, from go run ./cmd/uiconv).
// Without that data the plain login page is used instead.

import { loadUI, buildWindow, registerFonts, button } from './uiwin.js';
import * as P from './pregamelogic.js';

const $ = (id) => document.getElementById(id);
const doc = document;
const ui = $('ui');

const toPlain = (msg) => location.replace('login.html?plain=1' + (msg ? '&msg=' + encodeURIComponent(msg) : ''));
const toLogin = (msg) => location.replace('login.html' + (msg ? '?msg=' + encodeURIComponent(msg) : ''));

async function api(path, opts) {
  const r = await fetch(path, { credentials: 'same-origin', ...opts });
  if (!r.ok) throw Object.assign(new Error((await r.text()).trim() || r.statusText), { status: r.status });
  return r.status === 204 ? null : r.json();
}
const post = (path, body) => api(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

let data, copy, me;
let selected = null; // the selected character's id
// What the creation screens are building.
const draft = { race: null, arch: null, female: false, face: 0, hair: 0, name: '', build: [0, 0, 0, 0, 0, 0, 0, 0] };
// data/appearance.json, or null: how many faces and hair colours each body has.
let looks = null;

// --- the stage ---

// fit scales the 1024 by 768 stage to the window, centred.
function fit() {
  const k = Math.min(innerWidth / 1024, innerHeight / 768);
  const s = $('fit').style;
  s.transform = `scale(${k})`;
  s.left = Math.max(0, (innerWidth - 1024 * k) / 2) + 'px';
  s.top = Math.max(0, (innerHeight - 768 * k) / 2) + 'px';
}
addEventListener('resize', fit);

// win builds a pregame window with the stock labels and captions drawn.
const win = (id, opts = {}) => buildWindow(doc, data, id, { labels: true, captions: true, ...opts });

// para fills a block of wrapped text (a TextAreaDef; setText is for labels).
const para = (w, name, value) => { const a = w.area(name); if (a) a.setText(value); };

// mount shows one screen: the frame, and the figure (or town picture) behind it.
function mount(w) {
  ui.replaceChildren(w.el);
  return w;
}

// overlay puts a dialog window over the screen, dimming it and stopping clicks
// from reaching it. close() removes it.
function overlay(w, x, y) {
  const dim = doc.createElement('div');
  dim.className = 'dim';
  w.el.style.left = (x ?? (1024 - w.width) / 2) + 'px';
  w.el.style.top = (y ?? (768 - w.height) / 2) + 'px';
  ui.append(dim, w.el);
  return () => { dim.remove(); w.el.remove(); };
}

// hide takes controls of a window off the screen.
const hide = (w, ...ids) => ids.forEach((id) => { if (w.ctl[id]) w.ctl[id].style.display = 'none'; });

// tip greys a button and says why when it is pointed at.
function grey(w, why, ...ids) {
  for (const id of ids) {
    const b = w.ctl[id];
    if (!b) continue;
    if (b.disable) b.disable();
    b.title = why;
  }
}

// say shows a message over the screen with an Ok button.
function say(message, then) {
  let close;
  const w = win('Ok', { onClick: () => { close(); if (then) then(); } });
  para(w, 'ok_text', message);
  close = overlay(w);
}

// ask checks before something that cannot be undone.
function ask(lines, yes) {
  let close;
  const w = win('DeleteConfirm', { onClick: (id) => { close(); if (id === '1003') yes(); } });
  lines.forEach((l, i) => w.setText(`delete_${i + 1}_text`, l));
  close = overlay(w);
}

// --- character selection ---

const SLOTS = 10; // the screen's; the server allows `me.max` of them
const archById = (key) => me.archetypes.find((a) => a.key === key);
const charById = (id) => me.characters.find((c) => c.id === id);

function showSelect() {
  const chars = me.characters;
  if (selected !== null && !charById(selected)) selected = null;
  if (selected === null && chars.length) selected = chars[0].id;
  const w = mount(win('CharacterSelection', {
    disabled: (_ev, id) => ['1092', '1093', '1098', '1099', '1100', '1101'].includes(String(id)),
    onClick: (id) => {
      const n = Number(id);
      if (n >= 1030 && n < 1030 + SLOTS || n >= 1050 && n < 1050 + SLOTS || n >= 1070 && n < 1070 + SLOTS) return pickSlot(n % 10);
      if (n === 1090 || n === 1091) return play();
      if (n === 1094 || n === 1095) return askDelete();
      if (n === 1096 || n === 1097) return logout();
    },
  }));
  grey(w, 'Not in this version', '1092', '1093', '1098', '1099', '1100', '1101');
  // The round buttons have their names underneath: their own labels would
  // write over the art.
  for (const id of ['1090', '1092', '1094', '1096', '1098', '1100']) if (w.ctl[id]) w.ctl[id].setLabel('');
  for (let i = 0; i < SLOTS; i++) {
    const c = chars[i];
    const radio = String(1030 + i), top = String(1050 + i), bottom = String(1070 + i);
    if (c) {
      const line = `Lvl ${c.level} ${c.className || c.label}, ${c.zoneName || 'zone ' + c.zone}`;
      w.ctl[top].setLabel(c.name);
      // The slot is narrow: a long zone is cut and the whole line is its tooltip.
      w.ctl[bottom].setLabel(line.length > 26 ? line.slice(0, 24) + '..' : line);
      for (const id of [radio, top, bottom]) w.ctl[id].title = `${c.name}: ${line}`;
    } else if (i === chars.length && !P.full(chars.length, me.max)) {
      w.ctl[top].setLabel('New Character');
      w.ctl[bottom].setLabel('');
    } else if (i === chars.length) {
      w.ctl[top].setLabel('Account full');
      w.ctl[bottom].setLabel(`${me.max} characters`);
      grey(w, `Your account is full: delete a character to make another (${me.max} at most).`, radio, top, bottom);
    } else {
      hide(w, radio, top, bottom);
    }
  }
  w.paint = () => {
    for (let i = 0; i < SLOTS; i++) w.setPressed(String(1030 + i), !!chars[i] && chars[i].id === selected);
    for (const id of ['1090', '1091', '1094', '1095']) w.ctl[id].disable && w.ctl[id].disable(selected === null);
  };
  w.paint();
  current = w;
  figureFor(selected === null ? null : charById(selected));
}
let current = null;

function pickSlot(i) {
  const c = me.characters[i];
  if (!c) {
    if (i === me.characters.length && !P.full(i, me.max)) startCreate();
    return;
  }
  selected = c.id;
  current.paint();
  figureFor(c);
}

function play() {
  const c = charById(selected);
  if (c) location.href = `/?play=${c.id}&zone=${c.zone}`;
}

function askDelete() {
  const c = charById(selected);
  if (!c) return;
  ask(['Are you sure you want to delete', c.name + '?', 'Press delete to complete'], async () => {
    try {
      await api('/api/characters/' + c.id, { method: 'DELETE' });
      selected = null;
      await reload();
    } catch (e) {
      say(e.message);
    }
  });
}

async function logout() {
  try { await post('/auth/logout', {}); } catch { /* going to the login page anyway */ }
  toLogin();
}

async function reload() {
  me = await api('/api/me');
  showSelect();
}

// The figure drawn in the middle of the screens. pregame3d.js sets it up when
// it can; without it the backdrop is all there is. wanted is kept so that a
// figure that arrives late draws the screen in front.
let figure = null, wanted = null;
function figureFor(c) {
  wanted = c;
  if (figure) figure.show(c);
}

// draftFigure is the character being made, with the look chosen so far.
function draftFigure() {
  const a = archById(draft.arch);
  return a && { arch: a.key, race: a.race, female: draft.female, face: draft.face, hair: draft.hair, name: draft.name, level: 1, eq: [] };
}

// --- character creation ---

function startCreate() {
  const first = P.races(me.archetypes)[0];
  Object.assign(draft, { race: first ? first.race : null, arch: null, female: false, face: 0, hair: 0, name: '', build: [0, 0, 0, 0, 0, 0, 0, 0] });
  draft.arch = first ? defaultClass(first.race) : null;
  showCreation();
}

// defaultClass is the class a race starts on: a Warrior when it may be one.
function defaultClass(race) {
  const cls = P.classesFor(me.archetypes, race);
  return (cls.find((a) => a.className === 'Warrior') || cls[0] || {}).key || null;
}

// chooseArch picks the character type and starts its stat build over.
function chooseArch(key) {
  draft.arch = key;
  draft.build = [0, 0, 0, 0, 0, 0, 0, 0];
}

function showCreation() {
  const races = P.races(me.archetypes);
  const w = mount(win('CharacterCreation', {
    disabled: (_ev, id) => ['1053', '1066'].includes(String(id)),
    onClick: (id) => {
      const n = Number(id);
      if (n >= 1014 && n <= 1018) {
        const r = races[n - 1014];
        if (r && r.race !== draft.race) {
          P.chooseBody(draft, r.race, draft.female);
          chooseArch(defaultClass(r.race));
        }
        return paint();
      }
      if (n >= 1021 && n <= 1036) {
        const cls = P.classesFor(me.archetypes, draft.race)[n - 1021];
        if (cls) chooseArch(cls.key);
        return paint();
      }
      if (n === 1090 || n === 1091) { P.chooseBody(draft, draft.race, n === 1091); return paint(); }
      if (n === 1013) { draft.name = P.randomName(copy.names, draft.race); input.value = draft.name; return; }
      if (n === 1002 || n === 1067) return showSelect();
      if (n === 1003 || n === 1068) return cont();
    },
  }));
  grey(w, 'Midgard only', '1053', '1066');
  hide(w, '1019', '1020');
  const input = w.edit('name_edit').input;
  input.maxLength = 15;
  input.value = draft.name;
  input.addEventListener('input', () => { draft.name = input.value; });
  w.setText('class_label_text', 'Class');

  function paint() {
    const cls = P.classesFor(me.archetypes, draft.race);
    races.forEach((r, i) => {
      w.ctl[1014 + i].setLabel(r.name);
      w.setPressed(String(1014 + i), r.race === draft.race);
    });
    for (let i = races.length; i < 6; i++) hide(w, String(1014 + i));
    for (let j = 0; j < 16; j++) {
      const b = w.ctl[1021 + j];
      if (j < cls.length) {
        b.style.display = '';
        b.setLabel(cls[j].className);
        w.setPressed(String(1021 + j), cls[j].key === draft.arch);
      } else {
        b.style.display = 'none';
      }
    }
    w.setPressed('1090', !draft.female);
    w.setPressed('1091', draft.female);
    w.ctl['1090'].setLabel('Male');
    w.ctl['1091'].setLabel('Female');
    const a = archById(draft.arch);
    const race = races.find((r) => r.race === draft.race);
    // The install describes a race and base class together; the race's own
    // panel lists what the server gives it to start with.
    const entry = a && copy.summary[P.descKey(a.race, a.baseClass)];
    w.setText('race_desc_label_text', race ? race.name : '');
    para(w, 'race_desc_text', a ? P.STATS.map((s, i) => `${s} ${a.base[i]}`).join('\n') : '');
    w.setText('class_desc_label_text', entry ? entry.title : a ? a.label : '');
    para(w, 'class_desc_text', entry ? entry.body : '');
  }
  paint();

  function cont() {
    const a = archById(draft.arch);
    if (!a) return say('Choose a race and a class.');
    const ok = P.checkName(draft.name);
    if (!ok.ok) return say(ok.reason);
    showCustomize();
  }
  figureFor(null);
}

// --- face and hair ---

function showCustomize() {
  const w = mount(win('CharacterCustomizeBasic', {
    onClick: (id) => {
      const n = Number(id);
      if (n === 1014) { // Reset: the race's own look, and the camera back
        Object.assign(draft, { face: 0, hair: 0 });
        if (figure) figure.resetCamera();
        return paint();
      }
      const move = { 1024: ['turn', -0.4], 1025: ['turn', 0.4], 1026: ['lift', 0.05], 1027: ['lift', -0.05], 1029: ['zoom', 1.25], 1030: ['zoom', 0.8] }[n];
      if (move) { if (figure) figure.camera(...move); return; }
      if (n === 1130 || n === 1131 || n === 1003) return showStats();
    },
  }));
  // Dragging the figure is not wired up, so its captions go; so does the second,
  // unnamed way on to the attributes.
  hide(w, '2010', '2011', '2012', '1003');
  // The camera buttons are pictures: their names move to the tooltips.
  for (const [id, name] of [['1014', 'Reset'], ['1024', 'Turn left'], ['1025', 'Turn right'], ['1026', 'Up'], ['1027', 'Down'], ['1029', 'Zoom in'], ['1030', 'Zoom out']]) {
    if (w.ctl[id]) { w.ctl[id].setLabel(''); w.ctl[id].title = name; }
  }
  w.el.appendChild(button(doc, data, '64x16_no_bg', 60, 752, () => showCreation(), 'Back'));

  // The install's colour pickers belong to a screen it no longer includes, so
  // each choice is stepped through under the "Facial Features" heading.
  const counts = P.lookCounts(looks, draft.race, draft.female);
  const rows = [['face', 'Face', counts.faces], ['hair', 'Hair colour', counts.hair]].map(([key, label, n], i) => {
    const y = 120 + i * 44;
    const caption = doc.createElement('div');
    caption.className = 'choice';
    caption.dataset.choice = key;
    caption.style.top = y + 'px';
    const step = (d) => () => { draft[key] = P.stepLook(draft[key], d, n); paint(); };
    w.el.append(button(doc, data, '64x16_no_bg', 755, y + 18, step(-1), '<'), caption, button(doc, data, '64x16_no_bg', 947, y + 18, step(1), '>'));
    return () => { caption.textContent = `${label}: ${draft[key] || 'Default'}`; };
  });

  function paint() {
    rows.forEach((r) => r());
    figureFor(draftFigure());
  }
  paint();
}

// --- stats ---

function showStats() {
  const a = archById(draft.arch);
  const w = mount(win('CharacterCustomizeBasic', {
    onClick: (id) => {
      const n = Number(id);
      if (n === 1130 || n === 1131) { sw.el.style.display = sw.el.style.display === 'none' ? '' : 'none'; return; }
      if (n === 1003) return toLocation();
    },
  }));
  // The camera and the look belong to the screen before.
  hide(w, '1003', '1014', '1024', '1025', '1026', '1027', '1029', '1030', '2010', '2011', '2012', '2051');
  w.el.appendChild(button(doc, data, '64x16_no_bg', 898, 752, () => toLocation(), 'Continue'));
  const back = button(doc, data, '64x16_no_bg', 60, 752, () => showCustomize(), 'Back');
  w.el.appendChild(back);

  let which = 0; // the stat whose description is shown
  const sw = win('CharacterCustomizeStats', {
    onClick: (id) => {
      const n = Number(id);
      if (n >= 1031 && n <= 1038 && P.canRaise(draft.build, n - 1031)) draft.build[n - 1031]++, which = n - 1031;
      else if (n >= 1039 && n <= 1046 && P.canLower(draft.build, n - 1039)) draft.build[n - 1039]--, which = n - 1039;
      else if (n >= 1056 && n <= 1063) which = n - 1056;
      else if (n === 1020) draft.build = [0, 0, 0, 0, 0, 0, 0, 0];
      else if (n === 1021) draft.build = a.defaultBuild.slice();
      else return;
      paintStats();
    },
  });
  sw.el.style.left = '158px';
  sw.el.style.top = '120px';
  w.el.appendChild(sw.el);

  function paintStats() {
    const total = P.stats(a.base, draft.build);
    for (let i = 0; i < 8; i++) {
      sw.setText(`stat_value_${i}_text`, String(total[i]));
      sw.ctl[1031 + i].disable(!P.canRaise(draft.build, i));
      sw.ctl[1039 + i].disable(!P.canLower(draft.build, i));
    }
    sw.setText('point_text', String(P.left(draft.build)), P.left(draft.build) === 0 ? undefined : 'rgb(255,192,0)');
    sw.setText('stat_desc_label_text', a.className);
    const next = P.raiseCost(draft.build[which] + 1) - P.raiseCost(draft.build[which]);
    para(sw, 'stat_desc_text', `${P.STATS[which]}\n\nBase ${a.base[which]}, raised by ${draft.build[which]}: now ${total[which]}.\nThe next point costs ${next}.\n\nSpend all ${P.POINTS} points to go on.`);
  }
  paintStats();

  function toLocation() {
    if (!P.canContinue(draft.build)) return say(`Spend all your points first: ${P.left(draft.build)} left.`);
    showLocation();
  }
  figureFor(draftFigure());
}

// --- start town ---

function showLocation() {
  const a = archById(draft.arch);
  const w = mount(win('CharacterLocation', {
    disabled: (_ev, id) => ['1013', '1040'].includes(String(id)),
    onClick: (id) => {
      const n = Number(id);
      if (n === 1002 || n === 1039) return showSelect();
      if (n === 1004 || n === 1041) return showCreation();
      if (n === 1014 || n === 1043) return showStats();
      if (n === 1003 || n === 1068) return finish();
    },
  }));
  grey(w, 'Midgard only', '1013', '1040');
  const town = P.townView(a.start, copy.startlocs[P.startKey(a.race, a.baseClass)]);
  w.ctl['1015'].setLabel(town.title);
  para(w, 'loc_0_text', town.body);
  hide(w, '1016', '1018', '1020', '1021');
  const pic = $('pic');
  const cv = data.canvas(town.picture);
  pic.style.backgroundImage = cv ? `url("${cv.url}")` : '';
  pic.style.display = cv ? 'block' : 'none';
  figureFor(null);

  async function finish() {
    try {
      const made = await post('/api/characters', { name: draft.name, arch: draft.arch, female: draft.female, face: draft.face, hair: draft.hair, build: draft.build });
      me = await api('/api/me');
      selected = made.id;
      showSelect();
    } catch (e) {
      say(e.message);
    }
  }
}

// --- start ---

// The town picture only shows on the location screen.
new MutationObserver(() => {
  if (!ui.querySelector('[data-window="CharacterLocation"]')) $('pic').style.display = 'none';
}).observe(ui, { childList: true });

async function main() {
  data = await loadUI('data/ui/pregame/');
  if (!data) return toPlain();
  registerFonts(doc, data);
  try {
    [me, copy] = await Promise.all([api('/api/me'), fetch('data/ui/pregame/text.json').then((r) => (r.ok ? r.json() : Promise.reject(new Error('no text.json'))))]);
  } catch (e) {
    if (e.status === 401) return toLogin();
    console.warn('pregame:', e.message);
    return toPlain();
  }
  if (data.layout.backdrop) $('backdrop').style.backgroundImage = `url("${data.base}${data.layout.backdrop}")`;
  fit();
  fetch('data/appearance.json').then((r) => (r.ok ? r.json() : null)).then((t) => { looks = t; }).catch(() => {});
  showSelect();
  import('./pregame3d.js').then((m) => m.create($('fig'), data)).then((f) => { figure = f; figureFor(wanted); }).catch((e) => console.info('no 3D figure:', e.message));
  // A message that came with the player: /quit, or a world that would not load.
  const msg = new URLSearchParams(location.search).get('msg');
  if (msg) {
    history.replaceState(null, '', location.pathname);
    say(msg);
  }
}

main().catch((e) => {
  console.error(e);
  toPlain(e.message);
});
