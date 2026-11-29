// Headless checks of the pregame screens' rules.
//   node web/pregamelogic.test.mjs

import { races, classesFor, descKey, startKey, checkName, randomName, raiseCost, spent, left, canRaise, canLower, stats, canContinue, landing, pregameURL, lookCounts, stepLook, chooseBody, full, townView } from './pregamelogic.js';

let failed = 0;
const check = (name, ok, extra = '') => {
  if (!ok) {
    failed++;
    console.log(`FAIL ${name} ${extra}`);
  } else console.log(`ok   ${name}`);
};
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// What /api/me offers, in part.
const arch = [
  { key: 'troll-warrior', race: 6, raceName: 'Troll', className: 'Warrior', baseClass: 'Viking' },
  { key: 'norseman', race: 5, raceName: 'Norseman', className: 'Warrior', baseClass: 'Viking' },
  { key: 'norseman-healer', race: 5, raceName: 'Norseman', className: 'Healer', baseClass: 'Seer' },
  { key: 'kobold-shaman', race: 8, raceName: 'Kobold', className: 'Shaman', baseClass: 'Seer' },
  { key: 'norseman-berserker', race: 5, raceName: 'Norseman', className: 'Berserker', baseClass: 'Viking' },
];
check('races, once each, by number', eq(races(arch).map((r) => r.name), ['Norseman', 'Troll', 'Kobold']), JSON.stringify(races(arch)));
check('a race limits the classes', eq(classesFor(arch, 8).map((a) => a.key), ['kobold-shaman']));
check('classes by name', eq(classesFor(arch, 5).map((a) => a.className), ['Berserker', 'Healer', 'Warrior']));

// The install's keys.
check('description key', descKey(5, 'Viking') === 'NORS-WARR' && descKey(8, 'Seer') === 'KOBO-SPIR' && descKey(14, 'Mystic') === 'VALK-MYST');
check('start town key', startKey(5, 'Viking') === 'NORS-WARR-1' && startKey(6, 'Viking', 2) === 'TROL-WARR-2');
check('no key for what the install lacks', descKey(99, 'Viking') === '' && descKey(5, 'Bard') === '' && startKey(99, 'Viking') === '');

// Names.
check('3 letters will do', checkName('Abe').ok && checkName('Abcdefghijklmno').ok);
check('2 letters will not', !checkName('Ab').ok && checkName('Ab').reason.includes('3'));
check('16 letters will not', !checkName('Abcdefghijklmnop').ok && checkName('Abcdefghijklmnop').reason.includes('15'));
check('only letters', !checkName('Ab3').ok && !checkName("O'Neil").ok && !checkName('Ab c').ok);
check('empty will not', !checkName('').ok);
const lists = { 'viking-first': ['Ar', 'B'], 'viking-second': ['a', 'ei'], 'viking-third': ['nd', 'rn'] };
check('a random name joins first, second and third', randomName(lists, 5, () => 0) === 'Arand' && randomName(lists, 5, () => 0.99) === 'Beirn', randomName(lists, 5, () => 0));
check('with a capital first', /^[A-Z][a-z]+$/.test(randomName(lists, 5)));
check('names always pass the check', Array.from({ length: 200 }, () => randomName({ 'troll-first': ['a', "x'"], 'troll-second': ['', 'b'], 'troll-third': ['c-d', 'Q'] }, 6)).every((s) => checkName(s).ok));
check('a long name is trimmed', checkName(randomName({ 'troll-first': ['Abcdefgh'], 'troll-second': ['ijklmnop'], 'troll-third': ['qrstuv'] }, 6)).ok);
check('no lists, no name', randomName({}, 5) === '' && randomName(null, 5) === '');

// The stat build, as the rule book prices it (rules-character-stats).
check('cost of 0', raiseCost(0) === 0 && raiseCost(-1) === 0);
check('cost of 10 is 10', raiseCost(10) === 10);
check('the 11th point costs 2', raiseCost(11) - raiseCost(10) === 2);
check('the 16th point costs 3', raiseCost(16) - raiseCost(15) === 3);
check('18 points cost 29', raiseCost(18) === 29, String(raiseCost(18)));
const warrior = [10, 10, 10, 0, 0, 0, 0, 0];
check('the default build spends 30', spent(warrior) === 30 && left(warrior) === 0 && canContinue(warrior));
check('nothing spent leaves 30', left([0, 0, 0, 0, 0, 0, 0, 0]) === 30 && !canContinue([0, 0, 0, 0, 0, 0, 0, 0]));
check('cannot raise with nothing left', !canRaise(warrior, 3));
check('cannot raise past the points', !canRaise([10, 10, 9, 0, 0, 0, 0, 0], 0) /* 11th costs 2, 1 left */);
check('can raise when the cost fits', canRaise([10, 10, 8, 0, 0, 0, 0, 0], 0));
check('cannot lower below the base', !canLower([0, 5, 0, 0, 0, 0, 0, 0], 0) && canLower([0, 5, 0, 0, 0, 0, 0, 0], 1));
check('stats are base plus the raise', eq(stats([100, 70, 35, 35, 60, 60, 60, 60], warrior), [110, 80, 45, 35, 60, 60, 60, 60]));

// Who lands where after logging in.
const player = { admin: false }, admin = { admin: true };
check('a player gets the stock screens', landing({ me: player, hasPregame: true, plain: false }) === 'pregame');
check('the administrator keeps the plain form', landing({ me: admin, hasPregame: true, plain: false }) === 'plain');
check('?plain=1 keeps the plain form', landing({ me: player, hasPregame: true, plain: true }) === 'plain');
check('without the data everyone gets the plain form', landing({ me: player, hasPregame: false, plain: false }) === 'plain' && landing({ me: admin, hasPregame: false, plain: false }) === 'plain');
check('no session, the login form', landing({ me: null, hasPregame: true, plain: false }) === 'plain');
check('a message goes with the player', pregameURL('zone & more') === 'pregame.html?msg=zone%20%26%20more' && pregameURL(null) === 'pregame.html');

// Face and hair colour.
const looks = { races: { 8: { f: { faces: ['a', 'b', 'c'], hair: ['x', 'y'] } } } };
check('the counts are the body\'s own', eq(lookCounts(looks, 8, true), { faces: 3, hair: 2 }));
check('without the table, the plain form\'s counts', eq(lookCounts(null, 8, true), { faces: 6, hair: 10 }) && eq(lookCounts(looks, 6, false), { faces: 6, hair: 10 }));
check('stepping goes up from the default', stepLook(0, 1, 3) === 1);
check('stepping goes round at both ends', stepLook(3, 1, 3) === 0 && stepLook(0, -1, 3) === 3);
const d = { race: 8, female: false, face: 2, hair: 1 };
chooseBody(d, 8, false);
check('the same body keeps its look', d.face === 2 && d.hair === 1);
chooseBody(d, 5, false);
check('another race resets the look', d.race === 5 && d.face === 0 && d.hair === 0);
Object.assign(d, { face: 3, hair: 3 });
chooseBody(d, 5, true);
check('another gender resets the look', d.female === true && d.face === 0 && d.hair === 0);
check('an account at its cap is full', full(4, 4) && !full(3, 4) && !full(4, 50) && full(1, 1));

// The start town is the server's, whatever the install's text says.
const mularn = { title: 'Mularn Village', body: 'A town.' };
check('Mularn gets the install\'s text and picture', eq(townView({ zoneName: 'Vale of Mularn' }, mularn), { title: 'Mularn Village', body: 'A town.', picture: 'mularnvillage_bg' }));
const east = townView({ zoneName: 'East Svealand' }, mularn);
check('another town is not called Mularn', east.title === 'East Svealand' && !east.body.includes('A town') && east.picture === '');
check('Aegir\'s Landing has its picture', townView({ zoneName: "Aegir's Landing" }, mularn).picture === 'aegirhamn_bg');
check('no start, nothing shown', eq(townView(undefined, mularn), { title: '', body: '', picture: '' }));

console.log(failed ? `${failed} FAILED` : 'all passed');
process.exit(failed ? 1 : 0);
