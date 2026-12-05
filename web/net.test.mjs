// Headless checks of the movement maths and the client's network prediction.
//   node web/net.test.mjs
//
// The movement vectors are written by the Go tests
// (go test ./internal/server/world -update); this checks the browser's
// stepBody lands on the same numbers as the server's Step.

import { readFileSync } from 'node:fs';
import { stepBody, runKeys, planeGround, cliffGround, lakeGround, STEP_DT } from './move.js';
import { NetClient } from './net.js';

let failed = 0;
const ok = (cond, msg) => { if (!cond) { failed++; console.error('FAIL: ' + msg); } else console.log('ok: ' + msg); };

// --- shared vectors ---
const vectors = JSON.parse(readFileSync(new URL('../internal/server/world/testdata/move_vectors.json', import.meta.url)));
const grounds = { plane: planeGround, cliff: cliffGround, lake: lakeGround };
for (const v of vectors) {
  const b = { x: v.start[0], y: v.start[1], z: v.start[2], yaw: v.start[3], vz: 0, peakZ: 0, air: false, jumped: false };
  const g = grounds[v.ground || 'plane'];
  const landed = [];
  let swim = false;
  for (const r of v.runs) {
    const { count, keys } = runKeys(r);
    keys.slow = v.slow || 0;
    keys.sprint = !!v.sprint;
    for (let i = 0; i < count; i++) {
      const m = stepBody(g, b, keys);
      if (m.landed) landed.push(Math.round(m.fallHeight * 1e6) / 1e6);
      swim = m.swim;
    }
  }
  const got = [b.x, b.y, b.z, b.yaw];
  const worst = Math.max(...got.map((g, i) => Math.abs(g - v.end[i])));
  ok(worst < 1e-6, `vector "${v.name}" agrees with the server (worst difference ${worst.toExponential(1)})`);
  if (v.air !== undefined || b.air) ok(!!v.air === b.air && Math.abs((v.vz || 0) - b.vz) < 1e-6, `vector "${v.name}": the air state agrees`);
  ok(JSON.stringify(landed) === JSON.stringify(v.landed || []) && swim === !!v.swim, `vector "${v.name}": landings and swimming agree`);
}

// --- a fake server and a virtual clock ---
class FakeWS {
  constructor(sim) { this.sim = sim; this.readyState = 1; this.sentLog = []; }
  send(s) { this.sim.toServer(JSON.parse(s)); }
  close() {}
}

function makeSim({ latency = 0.1, ground = planeGround } = {}) {
  const sim = {
    t: 0, latency, queueToServer: [], queueToClient: [],
    srv: { x: 30000, y: 30000, z: 0, yaw: 0, applied: 0, backlog: [] },
    nextSnap: 0, tick: 0, fix: false,
    toServer(m) { this.queueToServer.push({ at: this.t + this.latency, m }); },
    toClient(m) { this.queueToClient.push({ at: this.t + this.latency, m }); },
  };
  sim.ws = new FakeWS(sim);
  sim.client = new NetClient({ ws: sim.ws, ground, now: () => sim.t });
  // The server, 20 Hz: apply three steps a tick from what it has been sent.
  sim.serverTick = () => {
    for (let i = 0; i < 3 && sim.srv.backlog.length; i++) {
      const k = sim.srv.backlog.shift();
      stepBody(ground, sim.srv, { ...k, slow: sim.srvSlow || 0 });
      sim.srv.applied++;
    }
    sim.tick++;
    sim.toClient({
      t: 'snap', tick: sim.tick, ack: sim.srv.applied,
      you: { x: sim.srv.x, y: sim.srv.y, z: sim.srv.z, h: sim.srv.yaw, hp: 100, mhp: 100, end: 100, mend: 100, lv: 1, xp: 0, xpn: 1, mo: 0, tg: sim.srv.tg || 0, at: !!sim.srv.at, fix: sim.fix, sp: 0 },
      ents: sim.ents || [],
    });
    sim.fix = false;
  };
  sim.advance = (dt) => {
    sim.t += dt;
    while (sim.queueToServer.length && sim.queueToServer[0].at <= sim.t) {
      const { m } = sim.queueToServer.shift();
      if (m.t === 'input') {
        for (const r of m.steps) { const { count, keys } = runKeys(r); for (let i = 0; i < count; i++) sim.srv.backlog.push(keys); }
      }
      if (m.t === 'target' && !(sim.refuse || []).includes(m.id)) sim.srv.tg = m.id;
      if (m.t === 'attack') sim.srv.at = m.on;
    }
    while (sim.nextSnap <= sim.t) { sim.nextSnap += 0.05; sim.serverTick(); }
    while (sim.queueToClient.length && sim.queueToClient[0].at <= sim.t) {
      sim.ws.onmessage({ data: JSON.stringify(sim.queueToClient.shift().m) });
    }
  };
  // The welcome.
  sim.toClient({ t: 'welcome', v: 1, you: 7, name: 'Test', char: 'troll-warrior', zone: 105, x: 30000, y: 30000, z: 0, yaw: 0, level: 1 });
  sim.advance(sim.latency + 0.001);
  return sim;
}

// --- prediction under latency ---
{
  const sim = makeSim({ latency: 0.1 });
  const c = sim.client;
  ok(c.me && c.me.name === 'Test', 'welcome creates the player');
  let maxJump = 0, last = { ...c.shown };
  const frame = 1 / 60;
  // Run north 1.5 s, turn right while running 1 s, strafe 0.5 s, stop 1 s.
  const script = [[90, { fwd: 1, strafe: 0, turn: 0, run: true }], [60, { fwd: 1, strafe: 0, turn: 1, run: true }],
    [30, { fwd: 0, strafe: 1, turn: 0, run: true }], [60, { fwd: 0, strafe: 0, turn: 0, run: false }]];
  for (const [n, keys] of script) {
    for (let i = 0; i < n; i++) {
      sim.advance(frame);
      c.update(frame, keys);
      const s = c.shown;
      maxJump = Math.max(maxJump, Math.hypot(s.x - last.x, s.y - last.y));
      last = { ...s };
    }
  }
  for (let i = 0; i < 60; i++) { sim.advance(frame); c.update(frame, { fwd: 0, strafe: 0, turn: 0, run: false }); }
  const d = Math.hypot(c.me.x - sim.srv.x, c.me.y - sim.srv.y);
  ok(d < 0.5, `after the dust settles prediction and server differ by ${d.toFixed(3)} units`);
  ok(sim.srv.applied === c.sent, `server applied every step sent (${sim.srv.applied}/${c.sent})`);
  ok(maxJump < 191 / 60 * 1.6, `the shown position never jumps (largest frame step ${maxJump.toFixed(2)} units)`);
  ok(c.history.length === 0, 'acknowledged steps are forgotten');
}

// --- a slow: prediction moves at the factor the server sent ---
{
  const sim = makeSim({ latency: 0.05 });
  const c = sim.client;
  sim.srvSlow = 0.4;
  sim.toClient({ t: 'effects', list: [{ nm: 'Shroud of Doubt', k: 'slow', ic: 10082, left: 5, of: 5 }], speed: 0.6 });
  sim.advance(0.06);
  ok(Math.abs(c.slow - 0.4) < 1e-9 && c.effects.list.length === 1, 'the effects message sets the slow');
  const y0 = c.me.y;
  for (let i = 0; i < 60; i++) { sim.advance(1 / 60); c.update(1 / 60, { fwd: 1, strafe: 0, turn: 0, run: true }); }
  const ran = y0 - c.me.y;
  ok(Math.abs(ran - 191 * 0.6) < 2, `a second's run under a 40% slow covers ${ran.toFixed(1)} units, 60% of a run`);
  for (let i = 0; i < 30; i++) { sim.advance(1 / 60); c.update(1 / 60, { fwd: 0, strafe: 0, turn: 0, run: false }); }
  ok(Math.hypot(c.me.x - sim.srv.x, c.me.y - sim.srv.y) < 0.5, 'slowed prediction agrees with the server');
  sim.srvSlow = 1;
  sim.toClient({ t: 'effects', list: [{ nm: 'Stunning Yell', k: 'stun', ic: 1161, left: 3, of: 3 }], speed: 0, held: true });
  sim.advance(0.06);
  const held = { x: c.me.x, y: c.me.y, yaw: c.me.yaw };
  for (let i = 0; i < 30; i++) { sim.advance(1 / 60); c.update(1 / 60, { fwd: 1, strafe: 0, turn: 1, run: true }); }
  ok(c.held && c.me.x === held.x && c.me.y === held.y && c.me.yaw === held.yaw, 'a held player neither moves nor turns');
}

// --- a speed song: prediction runs faster than normal, at the factor sent ---
{
  const sim = makeSim({ latency: 0.05 });
  const c = sim.client;
  sim.srvSlow = -0.44;
  sim.toClient({ t: 'effects', list: [{ nm: 'Simple Song of Travel', k: 'speed', ic: 3608, left: 6, of: 6 }], speed: 1.44, song: 3608 });
  sim.advance(0.06);
  ok(Math.abs(c.slow + 0.44) < 1e-9 && c.effects.list[0].k === 'speed', 'the effects message sets a speed above normal');
  const y0 = c.me.y;
  for (let i = 0; i < 60; i++) { sim.advance(1 / 60); c.update(1 / 60, { fwd: 1, strafe: 0, turn: 0, run: true }); }
  const ran = y0 - c.me.y;
  ok(Math.abs(ran - 191 * 1.44) < 2, `a second's run under a 144 song covers ${ran.toFixed(1)} units, 144% of a run`);
  for (let i = 0; i < 30; i++) { sim.advance(1 / 60); c.update(1 / 60, { fwd: 0, strafe: 0, turn: 0, run: false }); }
  ok(Math.hypot(c.me.x - sim.srv.x, c.me.y - sim.srv.y) < 0.5, 'prediction under a speed song agrees with the server');
}

// --- the song that is on is remembered, and a change is announced once ---
{
  const sim = makeSim({ latency: 0.05 });
  const c = sim.client;
  const told = [];
  c.on.song = (id) => told.push(id);
  const fx = (song) => ({ t: 'effects', list: [], speed: 1, ...(song ? { song } : {}) });
  sim.toClient(fx(3601)); sim.advance(0.06);
  sim.toClient(fx(3601)); sim.advance(0.06);
  ok(c.song === 3601 && told.join() === '3601', 'a song coming on is announced once');
  sim.toClient(fx(0)); sim.advance(0.06);
  ok(c.song === 0 && told.join() === '3601,0', 'turning it off is announced');
}

// --- a resurrection offer is announced and answered ---
{
  const sim = makeSim({ latency: 0.05 });
  const c = sim.client;
  const sent = [];
  const send = sim.ws.send.bind(sim.ws);
  sim.ws.send = (s) => { sent.push(JSON.parse(s)); send(s); };
  const offers = [];
  c.on.rezoffer = (m) => offers.push(m);
  sim.toClient({ t: 'rez-offer', from: 'Sigrid', health: 30, power: 10, secs: 15 }); sim.advance(0.06);
  sim.toClient({ t: 'rez-offer', secs: 0 }); sim.advance(0.06);
  ok(offers.length === 2 && offers[0].from === 'Sigrid' && offers[0].health === 30 && offers[1].secs === 0, 'an offer and its withdrawal reach the window');
  c.rezAnswer(true); c.rezAnswer(false);
  ok(JSON.stringify(sent.filter((m) => m.t === 'rez-answer')) === JSON.stringify([{ t: 'rez-answer', accept: true }, { t: 'rez-answer', accept: false }]), 'the answers are sent as the protocol names them');
}

// --- the concentration a caster holds is kept and cancelled by id ---
{
  const sim = makeSim({ latency: 0.05 });
  const c = sim.client;
  const sent = [];
  const send = sim.ws.send.bind(sim.ws);
  sim.ws.send = (s) => { sent.push(JSON.parse(s)); send(s); };
  let heard = null;
  c.on.conc = (m) => { heard = m; };
  sim.toClient({ t: 'conc', max: 92, used: 6, list: [{ id: 1, sp: 8001, nm: 'Blessing of Might', tg: 'Ragnar', cost: 6 }] }); sim.advance(0.06);
  ok(heard && heard.used === 6 && c.conc.list[0].tg === 'Ragnar', 'the concentration list is kept and announced');
  c.concCancel(1);
  ok(JSON.stringify(sent.filter((m) => m.t === 'conc-cancel')) === JSON.stringify([{ t: 'conc-cancel', id: 1 }]), 'cancelling asks for the buff by id');
}

// --- a correction snaps ---
{
  const sim = makeSim({ latency: 0.05 });
  const c = sim.client;
  for (let i = 0; i < 30; i++) { sim.advance(1 / 60); c.update(1 / 60, { fwd: 1, strafe: 0, turn: 0, run: true }); }
  for (let i = 0; i < 30; i++) { sim.advance(1 / 60); c.update(1 / 60, { fwd: 0, strafe: 0, turn: 0, run: false }); }
  // The server moves the player somewhere else, as a teleport or rejection would.
  sim.srv.x += 5000; sim.srv.y += 100;
  sim.fix = true;
  for (let i = 0; i < 20; i++) { sim.advance(1 / 60); c.update(1 / 60); }
  ok(Math.hypot(c.me.x - sim.srv.x, c.me.y - sim.srv.y) < 0.5, 'a server correction moves the player to where the server says');
  ok(c.err.x === 0 && c.err.y === 0, 'a snap leaves no error to ease');
}

// --- remote entities are interpolated ---
{
  const sim = makeSim({ latency: 0.02 });
  const c = sim.client;
  let wx = 31000;
  const xs = [];
  for (let i = 0; i < 180; i++) {
    // A wolf walking east at 85 u/s.
    wx = 31000 + sim.t * 85;
    sim.ents = [{ id: 5, k: 'n', nm: 'wolf', m: 56, x: wx, y: 30000, z: 0, h: Math.PI / 2, sp: 85, hp: 1, lv: 3 }];
    sim.advance(1 / 60);
    c.update(1 / 60);
    if (sim.t > 1) xs.push(c.ents.get(5).x);
  }
  const e = c.ents.get(5);
  ok(e && e.name === 'wolf' && e.model === 56, 'a creature in a snapshot appears with its name and model');
  let worst = 0;
  for (let i = 1; i < xs.length; i++) worst = Math.max(worst, Math.abs(xs[i] - xs[i - 1] - 85 / 60));
  ok(worst < 0.6, `the wolf slides smoothly (worst frame-to-frame deviation ${worst.toFixed(3)})`);
  ok(Math.abs(e.x - (wx - 85 * 0.12)) < 4, `it is drawn about 120 ms in the past (${(wx - e.x).toFixed(1)} units behind)`);
  sim.ents = [];
  for (let i = 0; i < 10; i++) { sim.advance(1 / 60); c.update(1 / 60); }
  ok(!c.ents.has(5), 'an entity that leaves the snapshot is dropped');
}

// --- a player's look ---
{
  const sim = makeSim({ latency: 0.02 });
  const c = sim.client;
  const player = (extra) => ({ id: 9, k: 'p', nm: 'Grimm', ch: 'troll-warrior', rc: 6, fm: true, x: 30100, y: 30000, z: 0, h: 0, hp: 1, lv: 4, ...extra });
  const settle = () => { for (let i = 0; i < 10; i++) { sim.advance(1 / 60); c.update(1 / 60); } };
  sim.ents = [player({ eq: [[10, 311, 0, 0]] })];
  settle();
  let e = c.ents.get(9);
  ok(e.char === 'troll-warrior' && e.level === 4, 'a player keeps its outfit and level');
  ok(e.race === 6 && e.female === true, 'a player carries its race and gender');
  ok(JSON.stringify(e.eq) === '[[10,311,0,0]]', 'a player\'s gear arrives with it');
  sim.ents = [player({})]; // later snapshots do not repeat it
  settle();
  ok(JSON.stringify(c.ents.get(9).eq) === '[[10,311,0,0]]', 'gear is kept while the player stays in view');
  sim.ents = [player({ gs: true, eq: [[10, 444, 0, 0]] })];
  settle();
  ok(JSON.stringify(c.ents.get(9).eq) === '[[10,444,0,0]]', 'changed gear replaces the old');
  sim.ents = [player({ gs: true })]; // took everything off: present and empty
  settle();
  ok(Array.isArray(c.ents.get(9).eq) && c.ents.get(9).eq.length === 0, 'gear can change to nothing');
  sim.ents = [];
  settle();
  sim.toClient({ t: 'inv', items: [], mo: 0, eq: [[11, 473, 0, 0]] });
  settle();
  ok(JSON.stringify(c.eq) === '[[11,473,0,0]]', 'your own gear arrives with the inventory');
  sim.toClient({ t: 'inv', items: [], mo: 0 });
  settle();
  ok(Array.isArray(c.eq) && c.eq.length === 0, 'an inventory from an older server leaves you with no gear');
}

// --- shops ---
{
  const sim = makeSim();
  const c = sim.client;
  const sent = [];
  const send = sim.ws.send.bind(sim.ws);
  sim.ws.send = (s) => { sent.push(JSON.parse(s)); send(s); };
  c.interact(900); c.buy('hammer'); c.sell(3);
  ok(JSON.stringify(sent) === JSON.stringify([{ t: 'interact', id: 900 }, { t: 'buy', id: 'hammer' }, { t: 'sell', slot: 3 }]), 'interact, buy and sell are sent as the protocol names them');
  let opened = null, closed = 0;
  c.on.shop = (m) => { opened = m; };
  c.on.shopclose = () => { closed++; };
  sim.toClient({ t: 'shop', npc: 900, nm: 'Smith', items: [{ slot: 0, id: 'hammer', nm: 'bronze hammer', pr: 1250 }] });
  sim.advance(sim.latency + 0.001);
  ok(opened && opened.npc === 900 && c.shop && c.shop.items[0].pr === 1250, 'a shop message opens the shop and is kept');
  sim.toClient({ t: 'shopclose' });
  sim.advance(sim.latency + 0.001);
  ok(closed === 1 && c.shop === null, 'shopclose closes it');
  sim.toClient({ t: 'shop', npc: 900, nm: 'Smith', items: [] });
  sim.advance(sim.latency + 0.001);
  sim.toClient({ t: 'zone', zone: 101 });
  sim.advance(sim.latency + 0.001);
  ok(c.shop === null, 'changing zone leaves no shop open');
  sim.ents = [{ id: 900, k: 'n', nm: 'Smith', ik: 'merchant', fr: true, x: 30000, y: 30000, z: 0, h: 0, hp: 1 }, { id: 901, k: 'n', nm: 'Guard', fr: true, x: 30100, y: 30000, z: 0, h: 0, hp: 1 }];
  for (let i = 0; i < 10; i++) { sim.advance(1 / 60); c.update(1 / 60); }
  ok(c.ents.get(900)?.kind === 'merchant' && c.ents.get(901)?.kind === '', 'an entity carries what interacting with it does');
}

// --- a target asked for is not undone by snapshots already on their way ---
{
  const sim = makeSim({ latency: 0.1 });
  const c = sim.client;
  const watch = (secs) => {
    const seen = new Set();
    for (let t = 0; t < secs; t += 1 / 60) { sim.advance(1 / 60); seen.add(c.me.target + '/' + c.me.attacking); }
    return [...seen];
  };
  c.target(900);
  ok(String(watch(0.5)) === '900/false', 'a new target holds from the moment it is asked for');
  c.attack(true);
  ok(String(watch(0.5)) === '900/true', 'attacking holds from the moment it is asked for');
  c.target(7); // yourself
  ok(String(watch(0.5)) === '7/true', 'you can target yourself');
  sim.refuse = [901];
  c.target(901);
  const seen = watch(1.5);
  ok(seen[0] === '901/true' && seen.at(-1) === '7/true', `a refused target gives way to the server's after a while (${seen})`);
}

// --- robustness ---
{
  const sim = makeSim();
  const c = sim.client;
  sim.ws.onmessage({ data: '{"t":"from-the-future","x":1}' });
  sim.ws.onmessage({ data: 'not json' });
  ok(c.me !== null, 'unknown and malformed messages are ignored');
  let errored = null;
  c.on.err = (m) => { errored = m; };
  sim.ws.onmessage({ data: '{"t":"err","code":"style","text":"not enough endurance"}' });
  ok(errored && errored.code === 'style', 'server errors reach the UI');
}

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
