// The character windows the menu bar names: attributes, skills and styles,
// built from the game's own layouts (StatsAttributes and Stats_Spec_Abil) and
// filled from what the server has told the character about themselves. A field
// the server has not sent stays empty: nothing here is invented.

import { buildWindow, spellIconRef } from './uiwin.js';
import { STAT_NAMES, RESIST_NAMES, modColour, sheetView } from './sheet.js';
import { DELVE_HINT } from './delve.js';

// --- what each window shows (pure, so node can test it) ---

// attributesView is the attributes window's content: name, level, weapon skill,
// hit points, armour factor, the eight stats and a few lines of detail. Anything
// the server has not sent is '' (realm points, weapon damage). Each stat and
// resist has a colour: green when spells raise it, red when they lower it, ''
// (the layout's own) otherwise.
export function attributesView(me, st) {
  const has = !!st;
  const level = has ? String(st.lv) + (st.half ? '.5' : '') : '';
  const info = [];
  if (has) {
    info.push([st.race, st.cls].filter(Boolean).join(' '));
    info.push('Endurance ' + st.mend);
    if (st.conlost) info.push('Constitution lost ' + st.conlost);
  }
  return {
    name: me && me.name ? me.name : '',
    level,
    weaponSkill: has ? String(st.ws) : '',
    hitPoints: has ? String(st.mhp) : '',
    armourFactor: has ? String(st.af) : '',
    stats: STAT_NAMES.map((_, i) => (has ? String(st.stats[i]) : '')),
    statColours: STAT_NAMES.map((_, i) => (has ? modColour(st.statMod?.[i]) : '')),
    resists: RESIST_NAMES.map((_, i) => (has && st.resists ? String(st.resists[i]) : '')),
    resistColours: RESIST_NAMES.map((_, i) => (has ? modColour(st.resistMod?.[i]) : '')),
    info: info.filter(Boolean),
  };
}

// The adapter each stat's label is bound to, in STAT_NAMES order.
export const STAT_ADAPTERS = ['stats_strength', 'stats_constitution', 'stats_dexterity', 'stats_quickness',
  'stats_intelligence', 'stats_piety', 'stats_empathy', 'stats_charisma'];

// The adapter each resist's label is bound to, in RESIST_NAMES order.
export const RESIST_ADAPTERS = ['stats_crush', 'stats_slash', 'stats_thrust', 'stats_heat', 'stats_cold',
  'stats_matter', 'stats_energy', 'stats_spirit', 'stats_body'];

// skillsView is the skills window's content: the points left to spend, the
// specialisations with their levels, and the abilities (those the server does
// not act on are marked).
export function skillsView(st) {
  if (!st) return { points: '', specs: [], abilities: [] };
  return {
    points: 'pts: ' + st.pts,
    specs: (st.specs || []).map((s) => ({ text: s.nm + '  ' + s.lv + (s.bonus ? ' (+' + s.bonus + ')' : '') })),
    abilities: (sheetView(st)?.abilities || []).map((a) => ({ id: a.name, text: a.text + (a.on ? '' : ' (not yet)'), on: a.on,
      ...(a.use ? { drag: 'ability:' + a.use } : {}), title: (a.use ? 'Drag onto a quickbar · ' : '') + DELVE_HINT })),
  };
}

// stylesView is the styles window's content: the styles the character can use
// now, by weapon line, each with its opening and endurance cost and its bar
// slot, then the ones they have learned but cannot use with what they hold.
export function stylesView(slots, also) {
  const byLine = new Map();
  (slots || []).forEach((s, i) => {
    const line = s.spec || 'Other';
    if (!byLine.has(line)) byLine.set(line, []);
    byLine.get(line).push({ id: s.id, text: s.nm + '  ' + s.opens + ', ' + s.cost + ' end', slot: i, line, spec: s.spec, icon: s.icon, draggable: true });
  });
  const usable = [...byLine.keys()].sort().flatMap((line) => [{ header: line }, ...byLine.get(line).sort((a, b) => a.slot - b.slot)]);
  const locked = (also || []).map((s) => ({ id: s.id, text: s.nm + '  (needs ' + (s.nd || s.spec || 'another weapon') + ')', draggable: false, spec: s.spec, icon: s.icon }));
  return { usable, locked };
}

// --- rows for the stock controls (pure) ---

// SPELL_ICON are the pictures of the spell sheet used for a spell by what it
// does: the imported icon numbers do not match this install's sheets (see
// CLAUDE.md), so a spell is drawn by its kind, as styles are by weapon line.
export const SPELL_ICON = { damage: 36, heal: 92, buff: 24, debuff: 137, mez: 5, stun: 6, pet: 2, other: 0 };

// SPELL_TYPE_ICON picks a picture on the Shrouded Isles spell sheets (spl_0
// to spl_400) for each spell type, first match wins; the imported icon numbers
// match no sheet, so a type is as close as the data gets. Red is harm, teal
// and blue are buffs, green is healing and nature.
const SPELL_TYPE_ICON = [
  [/Mesmerize(Duration)?Buff/i, 5], [/Mesmerize/i, 5], [/Stun/i, 6],
  [/Resurrect/i, 93], [/PowerHeal|PowerRegen|PowerTransfer/i, 192], [/EnduranceHeal|EnduranceRegen/i, 44],
  [/Lifedrain|LifeTransfer/i, 66], [/Bomber/i, 46], [/Nightshade|NearsightNuke/i, 77], [/Taunt/i, 96],
  [/DamageOverTime|DoT|Bleed/i, 56], [/DamageShield/i, 27], [/DamageAdd|OffensiveProc|DefensiveProc|Proc/i, 86],
  [/DamageSpeedDecrease|SpeedDecrease|Snare|Root/i, 65], [/CombatSpeedDebuff/i, 87],
  [/Disease/i, 157], [/Nearsight/i, 243], [/Amnesia|Confusion/i, 302], [/Charm/i, 242],
  [/Summon|PetSpell|Pet/i, 2], [/Bladeturn/i, 130], [/Ablative/i, 104], [/ArmorAbsorption/i, 114],
  [/Debuff/i, 137], [/HealOverTime|HealthRegen|Regeneration/i, 71], [/Heal|Cure/i, 92],
  [/CombatSpeedBuff|Haste/i, 53], [/SpeedEnhancement|Speed/i, 53],
  [/ArmorFactor|Armou?r/i, 124], [/Dexterity|Quickness/i, 33], [/Acuity/i, 43], [/Strength|Constitution/i, 102],
  [/Resist/i, 100], [/Shield|Ward/i, 100],
  [/DirectDamage|Bolt|Archery|Damage/i, 36],
  [/Buff/i, 24],
];

// spellIcon is the picture number for a spell by its server type name; a
// spell aimed at the pet is drawn as a pet spell.
export function spellIcon(tp = '', tg = '') {
  if (/^Pet$/i.test(tg) && !/Summon|Charm/i.test(tp)) return SPELL_ICON.pet;
  for (const [re, n] of SPELL_TYPE_ICON) if (re.test(tp)) return n;
  return SPELL_ICON[spellKind(tp, tg)];
}

// levelBorder is the colour framing a spell's picture by its level: grey
// under 10, then green, blue, purple and gold by tens.
export function levelBorder(lv) {
  if (!(lv > 0)) return undefined;
  return lv >= 40 ? '#e0a020' : lv >= 30 ? '#a050d0' : lv >= 20 ? '#3a8ae0' : lv >= 10 ? '#40b050' : '#9a9a9a';
}

// spellKind sorts a spell by the server's type name (and who it aims at) into
// the kinds above.
export function spellKind(tp = '', tg = '') {
  if (/Mesmerize/i.test(tp)) return 'mez';
  if (/Stun/i.test(tp)) return 'stun';
  if (/Summon|Charm|Pet/i.test(tp) || /^Pet$/i.test(tg)) return 'pet';
  if (/Heal|Regen|Cure|Resurrect|Resur|Lifetransfer|SpreadHeal/i.test(tp)) return 'heal';
  if (/Damage|Bolt|Lifedrain|Drain|Taunt|Proc/i.test(tp)) return 'damage';
  if (/Debuff|Slow|Snare|Disease|Nearsight|Amnesia|Confusion|Fatigue|Root/i.test(tp)) return 'debuff';
  if (/Buff|Shield|Ward|Armour|Armor|Haste|Speed|Absorb|Ablative|Bladeturn|Resist|Regeneration|Strength|Constitution|Dexterity|Acuity|Wraith|Siphon/i.test(tp)) return 'buff';
  return 'other';
}

// spellGroups is the spells tree's content: a group for each spec line with its
// spells, each a row {id, text, icon, on, drag, title}. open says which groups
// are unfolded, by line name; a line not listed is open. A spell the server
// cannot cast yet is greyed.
export function spellGroups(book, song = 0, open = {}) {
  return ((book && book.lines) || []).map((line) => ({
    title: line.nm,
    open: open[line.nm] !== false,
    rows: line.sp.map((s) => {
      const cast = s.ct ? s.ct + 's' : 'instant';
      return {
        id: s.id,
        text: s.nm + '  ' + s.lv + ', ' + s.pw + (s.hp ? ' hp, ' : ' pw, ') + cast + (s.ok ? '' : ' (not yet)') + (song && s.id === song ? '  (playing)' : ''),
        icon: spellIconRef(s.ic, spellIcon(s.tp, s.tg)),
        border: levelBorder(s.lv),
        on: !!s.ok,
        drag: s.ok ? 'spell:' + s.id : undefined,
        title: (s.ok ? 'Double-click to cast, drag onto a quickbar' : 'You cannot cast this yet') + ' · ' + DELVE_HINT,
      };
    }),
  }));
}

// styleGroups is the styles tree's content: a group for each weapon line with
// the styles the character can use now (each carries its id to drag to the
// quickbars), then one group of those they have learned but cannot use.
export function styleGroups(slots, also, iconOf = () => 0, open = {}) {
  const v = stylesView(slots, also);
  const groups = [];
  for (const r of v.usable) {
    if (r.header) { groups.push({ title: r.header, open: open[r.header] !== false, rows: [] }); continue; }
    groups[groups.length - 1].rows.push({ id: r.id, text: r.text, icon: iconOf(r), drag: 'style:' + r.id, title: 'Drag onto a quickbar · ' + DELVE_HINT });
  }
  if (v.locked.length) {
    const t = 'Not usable now';
    groups.push({ title: t, open: open[t] !== false, rows: v.locked.map((r) => ({ id: r.id, text: r.text, icon: iconOf(r), on: false, drag: 'style:' + r.id, title: 'Drag onto a quickbar; it works with the weapon it needs · ' + DELVE_HINT })) });
  }
  return groups;
}

// --- the windows ---

// createStockCharWindows builds the attributes, skills, styles and spells
// windows from their own stock templates, hidden. update(me, stats, bar, also,
// book, song) refills them; toggle(name) opens or closes one ("attributes",
// "skills", "styles", "spells").
//   onCast(id)          a spell was double-clicked
//   onAssign(id)        a spell was asked for a quickbar
//   onDelve(kind, id, pic, el)  a row was right-clicked: kind is "spell", "style" or
//                       "ability", pic the row's picture and el the row
//   onAction(name)      a window button: "concentration", "pet", "quiver",
//                       "pray", "bind"
//   mover               makes the windows draggable and remembers their places
export function createStockCharWindows(doc, data, { onCast, onAssign, onAction, onDelve, mover, styleIcon = () => 0 } = {}) {
  const closeOf = (name) => () => api.toggle(name, false);
  const attrib = buildWindow(doc, data, 'StatsAttributes', {
    captions: true, labels: true, onClose: closeOf('attributes'),
    onClick: (id, ev, label) => { if (label === 'PRAY') onAction?.('pray'); else if (label === 'BIND') onAction?.('bind'); },
    disabled: (ev, id, label) => label !== 'PRAY' && label !== 'BIND',
    tooltip: () => 'Not built yet.',
  });
  const skills = buildWindow(doc, data, 'Stats_Spec_Abil', { captions: true, onClose: closeOf('skills') });
  const styles = buildWindow(doc, data, 'stats_combat', {
    captions: true, labels: true, onClose: closeOf('styles'),
    onClick: (id, ev) => { if (ev === 'ToggleQuiver') onAction?.('quiver'); },
  });
  const spells = buildWindow(doc, data, 'stats_spells', {
    captions: true, labels: true, onClose: closeOf('spells'),
    onClick: (id, ev) => {
      if (ev === 'ToggleConcentration') onAction?.('concentration');
      else if (ev === 'ToggleMiniPet') onAction?.('pet');
    },
  });
  const wins = { attributes: attrib, skills, styles, spells };
  const root = doc.createElement('div');
  const open = { attributes: false, skills: false, styles: false, spells: false };
  const place3 = { attributes: 0, skills: 200, styles: 400, spells: 600 };
  for (const [name, w] of Object.entries(wins)) {
    Object.assign(w.el.style, { position: 'fixed', left: '12px', top: '60px', marginLeft: place3[name] + 'px', zIndex: 14, display: 'none' });
    root.appendChild(w.el);
    mover?.makeMovable(w.el, name);
  }

  // Which tree headings the player folded, by name, kept across refills.
  const folded = { spells: {}, styles: {} };
  const watch = (win, id, key) => {
    const tree = win.tree(id);
    if (!tree) return;
    tree.onToggle((g, isOpen, title) => { folded[key][title] = isOpen; });
  };
  watch(spells, '1000', 'spells');
  watch(styles, '1000', 'styles');
  const dbl = spells.tree('1000');
  if (dbl) dbl.onActivate((i, row) => { if (row.id && row.on !== false) onCast?.(row.id); });
  if (dbl) dbl.onContext((i, row, e) => { if (row.id) onDelve?.('spell', row.id, row.icon, e?.currentTarget); });
  const styleTree = styles.tree('1000');
  if (styleTree) styleTree.onContext((i, row, e) => { if (row.id) onDelve?.('style', row.id, row.icon, e?.currentTarget); });
  skills.list('1001')?.onContext((i, row, e) => { if (row.id) onDelve?.('ability', row.id, 0, e?.currentTarget); });

  let last = {};
  const fill = (win, adapter, value, colour) => win.setText(adapter, value, colour);

  function render() {
    const { me, st, bar, also, book, song } = last;
    const a = attributesView(me, st);
    fill(attrib, 'stats_name', a.name);
    fill(attrib, 'stats_level', a.level);
    fill(attrib, 'stats_weapon_skill', a.weaponSkill);
    fill(attrib, 'stats_hitpoints', a.hitPoints);
    fill(attrib, 'stats_armor_factor', a.armourFactor);
    STAT_ADAPTERS.forEach((ad, i) => fill(attrib, ad, a.stats[i], a.statColours[i]));
    RESIST_ADAPTERS.forEach((ad, i) => fill(attrib, ad, a.resists[i], a.resistColours[i]));
    // The extra-info list: race and class, endurance.
    attrib.list('1100')?.setRows(a.info.map((t) => ({ text: t })));

    const s = skillsView(st);
    fill(skills, 'stats_spec_points', s.points);
    skills.list('1000')?.setRows(s.specs);
    skills.list('1001')?.setRows(s.abilities);
    skills.list('1002')?.setRows([]);

    styles.tree('1000')?.setGroups(styleGroups(bar, also, styleIcon, folded.styles));

    const groups = spellGroups(book, song, folded.spells);
    spells.tree('1000')?.setGroups(groups.length ? groups : [{ title: 'You have no spells.', open: false, rows: [] }]);
  }

  const api = {
    el: root,
    isOpen: (name) => open[name],
    toggle(name, on = !open[name]) {
      open[name] = on;
      wins[name].el.style.display = on ? 'block' : 'none';
      if (on) { mover?.restore(name); render(); }
    },
    update(me, st, bar, also, book, song = 0) {
      last = { me, st, bar, also, book, song };
      if (Object.values(open).some(Boolean)) render();
    },
  };
  return api;
}

