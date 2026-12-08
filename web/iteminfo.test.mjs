// node web/iteminfo.test.mjs
import assert from 'node:assert/strict';
import { miniLines, infoText, placeBeside, shorten, MINI_LINES } from './iteminfo.js';

{
  const m = { nm: 'studded helm', lv: 12, mi: ['Level 12', 'AF 24  Abs 19%', 'Quality 85%', 'Condition 92%', 'Studded armour'], ln: ['Level 12', 'Armour: Studded'] };
  const l = miniLines(m);
  assert.equal(l.length, 5);
  assert.deepEqual(l[0], { label: 1, text: 'Level 12' }, 'the level goes beside the icon, under the name');
  assert.deepEqual(l[3], { label: 4, text: 'Condition 92%' }, 'the fourth line is the first under the icon');
  assert.equal(miniLines({ mi: Array.from({ length: 10 }, (_, i) => 'x' + i) }).length, MINI_LINES, 'no more than the window has labels for');
  assert.deepEqual(miniLines({ nm: 'old server' }), [], 'a delve with no summary fills no lines');
  assert.equal(infoText(m), 'Level 12\nArmour: Studded');
  assert.equal(infoText(null), '');
  console.log('ok: the summary fills labels 1 to 7 and the details are one line each');
}

{
  // Right of the item, or left of it when the screen ends there.
  assert.deepEqual(placeBeside({ left: 100, right: 132, top: 300 }, 144, 136, 1280, 800), { x: 138, y: 300 });
  assert.deepEqual(placeBeside({ left: 1200, right: 1232, top: 300 }, 144, 136, 1280, 800), { x: 1050, y: 300 });
  const low = placeBeside({ left: 100, right: 132, top: 780 }, 144, 136, 1280, 800);
  assert.ok(low.y + 136 <= 800, 'kept inside the bottom of the screen');
  console.log('ok: the summary opens beside the item, inside the screen');
}

{
  // A line too long for its label ends in dots; one that fits is left alone.
  const fits = (s) => s.length <= 12;
  assert.equal(shorten('From behind', fits), 'From behind');
  assert.equal(shorten('After Some Long Style', fits), 'After Som...');
  assert.equal(shorten('After So Long', fits), 'After So...', 'no space before the dots');
  console.log('ok: long summary lines are shortened');
}
