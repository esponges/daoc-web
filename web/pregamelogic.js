// The rules of the pregame screens that do not touch the page: which races and
// classes to offer, which of the install's texts describe them, whether a name
// will do, what a random name is, and what a stat build costs. Kept apart from
// pregame.js so node can test it.

// The install's keys for a race and a base class (charman/summary.mpk), and
// the name of the race's syllable lists in names.dat.
export const RACE_CODE = { 5: 'NORS', 6: 'TROL', 7: 'DWAR', 8: 'KOBO', 14: 'VALK', 17: 'FROS' };
export const BASE_CODE = { Viking: 'WARR', Seer: 'SPIR', Rogue: 'NROG', Mystic: 'MYST' };
export const NAME_LIST = { 5: 'viking', 6: 'troll', 7: 'dwarf', 8: 'kobold', 14: 'valkyn', 17: 'frostalf' };

// The eight stats in the order the server and the stats screen use.
export const STATS = ['Strength', 'Constitution', 'Dexterity', 'Quickness', 'Intelligence', 'Piety', 'Empathy', 'Charisma'];

// The points a new character spends.
export const POINTS = 30;

// races lists the races in the offered archetypes, in race number order.
export function races(archetypes) {
  const seen = new Map();
  for (const a of archetypes) if (!seen.has(a.race)) seen.set(a.race, { race: a.race, name: a.raceName || a.label });
  return [...seen.values()].sort((a, b) => a.race - b.race);
}

// classesFor lists the archetypes a race may be, by class name.
export function classesFor(archetypes, race) {
  return archetypes.filter((a) => a.race === race).sort((a, b) => a.className.localeCompare(b.className));
}

// descKey is the key of a race and base class in the install's description
// text ("NORS-WARR"), or '' when the install has none.
export function descKey(race, baseClass) {
  const r = RACE_CODE[race], b = BASE_CODE[baseClass];
  return r && b ? `${r}-${b}` : '';
}

// startKey is the key of that character's nth start town ("NORS-WARR-1").
export function startKey(race, baseClass, n = 1) {
  const k = descKey(race, baseClass);
  return k ? `${k}-${n}` : '';
}

// landing is which character screens a logged-in player gets: 'pregame' (the
// stock ones) or 'plain' (the form on login.html). The administrator keeps the
// plain form, which is quicker for testing; so does anyone who asks with
// ?plain=1, and everyone when the stock screens have not been converted.
export function landing({ me, hasPregame, plain }) {
  return me && hasPregame && !plain && !me.admin ? 'pregame' : 'plain';
}

// pregameURL is the stock screens' address, carrying a message to show there.
export const pregameURL = (msg) => 'pregame.html' + (msg ? '?msg=' + encodeURIComponent(msg) : '');

// checkName reports whether a name will do: 3 to 15 letters, as the server
// requires, and why not.
export function checkName(name) {
  if (!/^[A-Za-z]*$/.test(name)) return { ok: false, reason: 'A name may only have letters.' };
  if (name.length < 3) return { ok: false, reason: 'A name needs at least 3 letters.' };
  if (name.length > 15) return { ok: false, reason: 'A name may have at most 15 letters.' };
  return { ok: true, reason: '' };
}

const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];

// randomName builds a name from the race's three syllable lists: one of each,
// joined, with a capital letter first. rnd returns a number from 0 to 1. A name
// that is not 3 to 15 letters is tried again, and the last try is trimmed or
// padded so the result always passes checkName.
export function randomName(names, race, rnd = Math.random) {
  const key = NAME_LIST[race];
  const parts = ['first', 'second', 'third'].map((p) => (names && names[`${key}-${p}`]) || []);
  if (parts.some((l) => !l.length)) return '';
  let name = '';
  for (let i = 0; i < 20; i++) {
    const raw = parts.map((l) => pick(l, rnd)).join('').replace(/[^A-Za-z]/g, '').toLowerCase();
    name = raw.charAt(0).toUpperCase() + raw.slice(1);
    if (checkName(name).ok) return name;
  }
  name = name.slice(0, 15);
  while (name.length < 3) name += pick(parts[2], rnd).replace(/[^A-Za-z]/g, '').toLowerCase() || 'a';
  return name;
}

// lookCounts is how many faces and hair colours a race and gender have, from
// data/appearance.json (charconv -appearance). Without it the counts are the
// ones the plain form offers, and the server judges the choice.
export function lookCounts(table, race, female) {
  const l = table && table.races && table.races[race] && table.races[race][female ? 'f' : 'm'];
  return { faces: l && l.faces ? l.faces.length : 6, hair: l && l.hair ? l.hair.length : 10 };
}

// stepLook moves a face or hair choice by d through 0 (the race's default)
// to n, going round at either end.
export const stepLook = (value, d, n) => (value + d + n + 1) % (n + 1);

// chooseBody sets the draft's race and gender. A change of either puts the face
// and hair back to the new body's default.
export function chooseBody(draft, race, female) {
  if (draft.race !== race || draft.female !== female) Object.assign(draft, { face: 0, hair: 0 });
  Object.assign(draft, { race, female });
}

// full reports whether the account holds as many characters as it may.
export const full = (count, max) => count >= max;

// The towns the install has a picture of, by the zone the server starts in.
const TOWN_PICTURE = { 'Vale of Mularn': 'mularnvillage_bg', "Aegir's Landing": 'aegirhamn_bg' };

// townView is what the start-town screen shows for the server's start. The
// install describes only Mularn, under every race and class, so its text is
// shown only when that is where the character really begins; elsewhere the
// screen names the zone. entry is the install's text for this race and class.
export function townView(start, entry) {
  const zone = (start && start.zoneName) || '';
  const picture = TOWN_PICTURE[zone] || '';
  if (zone === 'Vale of Mularn' && entry) return { title: entry.title, body: entry.body, picture };
  return { title: zone, body: zone ? `You will begin your life in ${zone}.` : '', picture };
}

// raiseCost is the points it takes to raise a stat by n above its race's base:
// one each, one more each above 10, one more again each above 15. It is the
// rule the server enforces (rules.RaiseCost).
export function raiseCost(n) {
  return n <= 0 ? 0 : n + Math.max(0, n - 10) + Math.max(0, n - 15);
}

// spent is the points a build costs.
export const spent = (build) => build.reduce((t, n) => t + raiseCost(n), 0);

// left is the points a build leaves.
export const left = (build) => POINTS - spent(build);

// canRaise reports whether stat i can go up one with the points left.
export function canRaise(build, i) {
  return raiseCost(build[i] + 1) - raiseCost(build[i]) <= left(build);
}

// canLower reports whether stat i is above its race's base.
export const canLower = (build, i) => build[i] > 0;

// stats are a build's resulting stats over a race's base.
export const stats = (base, build) => base.map((b, i) => b + build[i]);

// canContinue is true once exactly all the points are spent.
export const canContinue = (build) => left(build) === 0;
