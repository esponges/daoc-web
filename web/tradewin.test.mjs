// Headless checks of the stock trade window's pure parts.
//   node web/tradewin.test.mjs
import { tradeRows, paneAt, lightOn, chooserMax, stepAmount, PANES, MAX_ROWS, ROW_PITCH, ROW_ICON, MINE, COIN_BOX_X, TRADE_W, TRADE_H } from './tradewin.js';

let failed = 0;
const ok = (cond, name, extra = '') => {
  if (!cond) { failed++; console.log(`FAIL ${name} ${extra}`); } else console.log(`ok   ${name}`);
};

const many = { items: Array.from({ length: 14 }, (_, i) => ({ slot: i, nm: 'pelt', n: i % 3 })) };
const rows = tradeRows(many);
ok(rows.length === MAX_ROWS, 'at most ten rows are drawn', String(rows.length));
ok(rows[2].label === 'pelt x2' && rows[1].label === 'pelt' && rows[5].slot === 5, 'a row has its count and its pack slot');
ok(tradeRows(null).length === 0 && tradeRows({}).length === 0, 'no side, no rows');
ok(MAX_ROWS * ROW_PITCH + 3 <= PANES[0].h && ROW_ICON <= ROW_PITCH, 'ten rows fit inside a pane');

ok(MINE === 0 && paneAt(50, 100) === 'mine', 'your offer is the left pane');
ok(paneAt(300, 100) === 'theirs', 'theirs is the right pane');
ok(paneAt(185, 100) === null, 'the rail between the panes is neither');
ok(paneAt(190, 230) === null && paneAt(50, 5) === null, 'the money strip and the title are neither');
ok(PANES.every((p) => p.x + p.w <= TRADE_W && p.y + p.h <= TRADE_H), 'the panes are inside the art');
ok(COIN_BOX_X[0] + 4 * 32 + 28 <= PANES[1].x && COIN_BOX_X[1] + 4 * 32 + 28 <= TRADE_W, 'each coin row fits under its side');

const m = { with: 'Bjorn', mine: { items: [], mo: 0 }, theirs: { items: [], mo: 0 } };
ok(!lightOn({ ...m, wait: 2500 }), 'the light is out during the wait');
ok(lightOn(m), 'the light is lit once the wait is over');
ok(!lightOn({ ...m, mine: { ...m.mine, ok: true } }), 'after your own accept there is nothing more to press');
ok(!lightOn(null), 'no trade, no light');

ok(chooserMax(70000, 0, 10000) === 7, 'seven gold held, seven may be offered');
ok(chooserMax(70000, 20000, 10000) === 5, 'what is already offered is not offered twice');
ok(chooserMax(250, 0, 100) === 2 && chooserMax(99, 0, 100) === 0, 'only whole coins of the denomination');
ok(chooserMax(100, 500, 1) === 0, 'never below nothing');

ok(stepAmount(0, 1, false, 7) === 1 && stepAmount(3, 1, true, 7) === 7, 'the arrows step by one, ten with shift, up to the most');
ok(stepAmount(0, 1, true, 2) === 2, 'shift cannot pass what you hold');
ok(stepAmount(1, -1, true, 7) === 0, 'never below nothing');

console.log(failed ? `${failed} FAILED` : 'all passed');
process.exit(failed ? 1 : 0);
