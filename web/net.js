// The connection to the game server, and the prediction that hides its
// latency.
//
// The server owns the world. This module sends it what the player holds down
// as runs of fixed 1/60 s movement steps, predicts the result locally with
// the very maths the server runs (move.js), and when a snapshot arrives it
// rewinds to the server's position for the last step it acknowledged and
// replays the steps still in flight. Small differences are eased out; large
// ones, or a correction the server flags, snap.
//
// Other players and creatures arrive in snapshots about twenty times a
// second and are drawn a little in the past, interpolated between the two
// samples around that time, so they move smoothly.
//
// No WebGL here: net.test.mjs drives it headlessly against a fake server.

import { stepBody, isSwimming, STEP_DT, RUN, FLAG_RUN, FLAG_JUMP } from './move.js';
import { groundTargetOf } from './groundtarget.js';

export const PROTOCOL = 1;

// Remote entities are drawn this far in the past, in seconds.
const INTERP_DELAY = 0.12;
// A prediction error beyond this many units snaps instead of easing.
const SNAP_ERROR = 160;
// How quickly a smoothed error dies away, per second.
const EASE_RATE = 12;
// Inputs go out at least this often, in seconds.
const SEND_EVERY = 0.05;
// A step run is kept moving this long after its last step, for animation.
const MOTION_HOLD = 0.12;

// How long a target or attack asked for outlasts snapshots that disagree, in
// seconds: a round trip and then some.
const ASK_HOLD = 1;
const NO_KEYS ={ fwd: 0, strafe: 0, turn: 0, run: false };

export class NetClient {
  // ws is an open or opening WebSocket-like (send, close, onmessage, onopen,
  // onclose). ground is { groundAt, clamp }; mover is optional collision.
  constructor({ ws, ground, mover = null, now = () => performance.now() / 1000 }) {
    this.ws = ws;
    this.ground = ground;
    this.mover = mover;
    this.now = now;
    this.me = null;            // predicted body and the server's vitals
    this.ents = new Map();     // id -> remote entity
    this.events = [];          // server events since the UI last took them
    this.inv = { items: [], mo: 0 };
    this.bar = [];
    this.book = { lines: [] }; // the spellbook, as the server sent it
    this.recasts = new Map(); // spell id -> when its recast has passed, in seconds of the page's clock
    this.corpse = null;
    this.zone = 0;
    this.sent = 0;             // steps sent so far
    this.history = [];         // steps sent and not yet acknowledged: { seq, k }
    this.effects = { list: [], at: 0 }; // our lasting spells, as last sent, and when
    this.song = 0;            // the id of the song or chant we have on, or 0
    this.group = []; // our group, leader first, as last sent; empty when not grouped
    this.slow = 0;             // the share of speed they take away; 1 is held
    this.pendingRuns = [];     // runs not yet sent
    this.pendingSteps = 0;
    this.lastSend = 0;
    this.acc = 0;
    this.err = { x: 0, y: 0 }; // prediction error being eased out
    this.motion = { speed: 0, back: false, side: 0 };
    this.motionAt = -1;
    this.tick = 0;
    this.on = {};              // callbacks: welcome, zone, err, chat, inv, bar, corpse, close
    this.ready = new Promise((res, rej) => { this._ready = { res, rej }; });
    this.closed = false;
    ws.onmessage = (e) => this._message(typeof e.data === 'string' ? e.data : '');
    // A tab in the background gets no frames, so nothing else would speak;
    // a ping every so often keeps the server from taking it for gone.
    this._ping = setInterval(() => this.ping(), 15000);
    ws.onclose = () => { clearInterval(this._ping); this.closed = true; this._ready.rej(new Error('connection closed')); this.on.close?.(); };
    ws.onerror = () => {};
  }

  hello(charId) {
    const send = () => this._send({ t: 'hello', v: PROTOCOL, char: charId });
    if (this.ws.readyState === 1) send(); else this.ws.onopen = send;
    return this.ready;
  }

  _send(o) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); }

  // --- requests ---
  // A target or attack asked for shows at once, and is held over the
  // snapshots already on their way, which still carry the old one, until the
  // server agrees or a second passes (it refused).
  target(id) { this._send({ t: 'target', id }); this._ask('target', id); }
  attack(on) { this._send({ t: 'attack', on }); this._ask('attacking', on); }
  _ask(field, v) {
    if (!this.me) return;
    this.me[field] = v;
    (this._asked ??= {})[field] = { v, until: this.now() + ASK_HOLD };
  }
  // _told is the server's value of a field, unless one asked for is still due.
  _told(field, v) {
    const a = this._asked && this._asked[field];
    if (!a) return v;
    if (a.v === v || this.now() > a.until) { this._asked[field] = null; return v; }
    return a.v;
  }
  style(slot) { this._send({ t: 'style', slot }); }
  // styleId uses a style by its id, wherever it sits on the server's bar (the quickbars name styles).
  styleId(id) { this._send({ t: 'style', slot: -1, id }); }
  // cast casts a spell of the book at an entity (the held target when 0).
  cast(sp, tg = 0) { this._send({ t: 'cast', sp, ...(tg ? { tg } : {}) }); }
  // askTask talks to an NPC about tasks; abandonTask gives up the held one.
  askTask(id) { this._send({ t: 'ask-task', id }); }
  abandonTask() { this._send({ t: 'abandon-task' }); }
  // useItem uses the item in a pack slot: a poison goes on a worn weapon.
  useItem(slot) { this._send({ t: 'use-item', slot }); }
  // delve asks what an item, spell or style is (right-click). from is 'inv', 'shop',
  // 'loot', 'spell' or 'style'; what names it: { slot }, { id }, { corpse, slot }.
  delve(from, what = {}) { this._send({ t: 'delve', from, ...what }); }
  // shoot draws a bow at the held target; mode is '', 'critical', 'rapid' or 'stop'.
  shoot(mode = '') { this._send({ t: 'shoot', ...(mode ? { mode } : {}) }); }
  // The ground target, for Distraction and the like: the server checks the range and the line of sight.
  // A request in a trade: open (a player id, or your target), add or remove a pack slot, money (cu), accept, cancel.
  tradeOp(op, extra = {}) { this._send({ t: 'tradeop', op, ...extra }); }
  setGround(x, y, z) { this._send({ t: 'gt', x, y, z }); }
  clearGround() { this._send({ t: 'gt', clear: true }); }
  release() { this._send({ t: 'release' }); }
  // rezAnswer accepts or declines the resurrection offered to a dead character.
  // concCancel lets go of one of the buffs the character holds by concentration.
  concCancel(id) { this._send({ t: 'conc-cancel', id }); }
  // petOrder gives an order to the pet: attack, follow, stay, release, or a stance.
  petOrder(cmd) { this._send({ t: 'pet-cmd', cmd }); }
  rezAnswer(accept) { this._send({ t: 'rez-answer', accept: !!accept }); }
  loot(corpse, index) { this._send({ t: 'loot', corpse, index }); }
  equip(from, to) { this._send({ t: 'equip', from, to }); }
  interact(id) { this._send({ t: 'interact', id }); }
  // barSet puts a style the character has into a bar slot, swapping with what was there.
  barSet(slot, id) { this._send({ t: 'barset', slot, id }); }
  buy(id) { this._send({ t: 'buy', id }); }
  // craftOp opens the crafting window, joins the profession of the master by you,
  // makes the recipe of a product, or cancels the craft under way.
  // questOp answers a quest offer (accept, decline), abandons one, picks a reward (n) or asks for the journal.
  questOp(op, id, n) { this._send({ t: 'questop', op, ...(id ? { id } : {}), ...(n !== undefined ? { n } : {}) }); }
  craftOp(op, id) { this._send({ t: 'craftop', op, ...(id ? { id } : {}) }); }
  sell(slot) { this._send({ t: 'sell', slot }); }
  // repair asks the open blacksmith for the price of repairing a slot, or, with
  // the price they were quoted, accepts it.
  repair(slot, price = 0) { this._send({ t: 'repair', slot, ...(price ? { accept: true, price } : {}) }); }
  train(spec, n = 1) { this._send({ t: 'train', spec, n }); }
  restore(npc) { this._send({ t: 'restore', npc }); }
  pray() { this._send({ t: 'pray' }); }
  // groupOp asks for a group change: invite (by id or name), accept, decline, leave, remove (by name).
  groupOp(op, { id = 0, name = '' } = {}) { this._send({ t: 'groupop', op, ...(id ? { id } : {}), ...(name ? { name } : {}) }); }
  chat(ch, text) { this._send({ t: 'chat', ch, text }); }
  gm(line) { this._send({ t: 'gm', line }); }
  ping() { this._send({ t: 'ping' }); }

  // --- incoming ---
  _message(text) {
    let m;
    try { m = JSON.parse(text); } catch { return; }
    switch (m.t) {
      case 'welcome': this._welcome(m); break;
      case 'snap': this._snap(m); break;
      case 'err':
        if (m.code === 'version' || m.code === 'join' || m.code === 'hello' || m.code === 'account') {
          this._ready.rej(new Error(m.text));
        }
        this.on.err?.(m);
        break;
      case 'zone': this.shop = null; this.vault = null; this.smith = null; this.on.zone?.(m); break;
      case 'quit': this.quitting = true; this.on.quit?.(m); break;
      case 'chatmsg': this.on.chat?.(m); break;
      case 'delveinfo': this.on.delveinfo?.(m); break;
      case 'inv': this.inv = m; this.eq = m.eq || []; this.on.inv?.(m); break;
      case 'book': this.book = { lines: m.lines || [] }; this.on.book?.(this.book); break;
      case 'recast': this.recasts.set(m.id, performance.now() / 1000 + (m.s || 0)); this.on.recast?.(m); break;
      case 'bar': this.bar = m.slots || []; this.barAlso = m.also || []; this.on.bar?.(this.bar); break;
      case 'corpse': this.corpse = m; this.on.corpse?.(m); break;
      case 'shop': this.shop = m; this.on.shop?.(m); break;
      case 'shopclose': this.shop = null; this.on.shopclose?.(); break;
      case 'smith': this.smith = m; this.on.smith?.(m); break;
      case 'smithclose': this.smith = null; this.on.smithclose?.(); break;
      case 'repairquote': this.on.repairquote?.(m); break;
      case 'clock': this.clock = { gs: m.gs, at: this.now() }; this.on.clock?.(this.clock); break;
      case 'trade': this.trade = m; this.on.trade?.(m); break;
      case 'tradeclose': this.trade = null; this.on.tradeclose?.(m); break;
      case 'quests': this.quests = m; this.on.quests?.(m); break;
      case 'questoffer': this.on.questoffer?.(m); break;
      case 'questreward': this.on.questreward?.(m); break;
      case 'questofferclose': this.on.questofferclose?.(); break;
      case 'healclose': this.healer = null; this.on.healclose?.(); break;
      case 'craftclose': this.on.craftclose?.(); break;
      case 'craft': this.craft = m; this.on.craft?.(m); break;
      case 'craftprog': this.on.craftprog?.(m); break;
      case 'craftdone': this.on.craftdone?.(m); break;
      case 'guild': this.guild = m; this.on.guild?.(m); break;
      case 'friends': this.friends = m; this.on.friends?.(m); break;
      case 'duelask': this.on.duelask?.(m); break;
      case 'vault': this.vault = m; this.on.vault?.(m); break;
      case 'vaultclose': this.vault = null; this.on.vaultclose?.(); break;
      case 'stats': this.stats = m; this.on.stats?.(m); break;
      case 'trainer': this.trainer = m; this.on.trainer?.(m); break;
      case 'trainclose': this.trainer = null; this.on.trainclose?.(); break;
      case 'healer': this.healer = m; this.on.healer?.(m); break;
      case 'group': this.group = m.members || []; this.on.group?.(this.group); break;
      case 'groupinv': this.on.groupinv?.(m); break;
      case 'rez-offer': this.on.rezoffer?.(m); break;
      case 'conc': this.conc = m; this.on.conc?.(m); break;
      case 'task': this.task = m; this.on.task?.(m); break;
      case 'pet': if (!m.cl) m.at = this.now(); this.pet = m.cl ? null : m; this.on.pet?.(m); break;
      case 'effects':
        // Our lasting spells, and the speed they leave: prediction steps at
        // that factor from now on, as the server does.
        this.effects = { list: m.list || [], at: this.now() };
        this.slow = 1 - (m.speed ?? 1);
        this.held = !!m.held;
        this.sprint = !!m.spr;
        {
          const song = m.song || 0, changed = song !== this.song;
          this.song = song;
          if (changed) this.on.song?.(song);
        }
        this.on.effects?.(this.effects);
        break;
      default: break; // an unknown message is ignored
    }
  }

  _welcome(m) {
    this.zone = m.zone;
    this.id = m.you;
    this.me = {
      id: m.you, name: m.name, char: m.char, race: m.rc || 0, female: !!m.fm, level: m.level, admin: !!m.admin,
      x: m.x, y: m.y, z: m.z, yaw: m.yaw,
      hp: 1, maxHp: 1, end: 100, maxEnd: 100, power: 0, maxPower: 0, xp: 0, xpNext: 1, money: 0,
      target: 0, attacking: false, dead: false, fighting: false, avail: [],
    };
    this._ready.res(m);
    this.on.welcome?.(m);
  }

  _snap(m) {
    const me = this.me;
    if (!me) return;
    this.tick = m.tick;
    const s = m.you;
    // Reconcile: the server's body at the last acknowledged step, then the
    // steps it has not seen yet, replayed on top.
    this.history = this.history.filter((h) => h.seq > m.ack);
    const b = { x: s.x, y: s.y, z: s.z, yaw: s.h, vz: s.vz || 0, peakZ: s.pk || 0, air: !!s.air, jumped: !!s.jp };
    for (const h of this.history) stepBody(this.ground, b, h.k, this.mover);
    const ex = me.x - b.x, ey = me.y - b.y;
    if (s.fix || Math.hypot(ex, ey) > SNAP_ERROR) {
      this.err.x = this.err.y = 0;
    } else {
      this.err.x += ex; this.err.y += ey; // shown, then eased away
    }
    me.x = b.x; me.y = b.y; me.z = b.z; me.yaw = b.yaw;
    me.vz = b.vz; me.peakZ = b.peakZ; me.air = b.air; me.jumped = b.jumped;
    me.hp = s.hp; me.maxHp = s.mhp; me.end = s.end; me.maxEnd = s.mend; me.power = s.pw || 0; me.maxPower = s.mpw || 0;
    me.level = s.lv; me.xp = s.xp; me.xpNext = s.xpn; me.money = s.mo;
    me.target = this._told('target', s.tg || 0); me.attacking = this._told('attacking', !!s.at); me.dead = !!s.dead; me.fighting = !!s.fg;
    me.avail = s.av || [];
    me.wield = s.wd || ''; // the weapon kind, which picks the swings
    me.serverSpeed = s.sp;
    me.ride = !!s.rd;
    me.seated = !!s.sit;
    me.torch = !!s.tc; // your torch is lit
    me.gt = groundTargetOf(s);
    me.follow = !!s.fl; // the server is walking us after a player: no prediction

    const t = this.now();
    const seen = new Set();
    for (const e of m.ents || []) {
      seen.add(e.id);
      let r = this.ents.get(e.id);
      if (!r) {
        r = { id: e.id, samples: [], x: e.x, y: e.y, z: e.z, yaw: e.h };
        this.ents.set(e.id, r);
      }
      r.k = e.k; r.name = e.nm; r.model = e.m || 0; r.guild = e.ow ? e.ow + "'s pet" : (e.gd || ''); r.char = e.ch || ''; r.level = e.lv || 0;
      r.race = e.rc || 0; r.female = !!e.fm; r.face = e.fc || 0; r.hair = e.hc || 0;
      // Gear is sent once as the entity comes into view (and, for a player, again
      // whenever it changes, possibly to nothing: gs); kept until it leaves.
      if (e.eq || e.gs) r.eq = e.eq || [];
      r.speed = e.sp || 0; r.hp = e.hp; r.state = e.st || ''; r.scale = e.sc || 0;
      r.aggro = !!e.ag; r.loot = !!e.lt; r.friendly = !!e.fr; r.kind = e.ik || ''; r.back = !!e.bk; r.side = e.sd || 0;
      r.ride = !!e.rd; // on a horse route
      r.posture = e.ps || ''; // sit, air or swim
      r.torch = !!e.tc; // a player whose torch is lit
      r.wield = e.wd || ''; // a player's weapon kind, which picks their swings
      r.foe = !!e.foe; // the player you are in a duel with
      r.con = e.cc; r.own = !!e.own; // a creature's con colour to you; your own gravestone
      r.samples.push({ t, x: e.x, y: e.y, z: e.z, yaw: e.h });
      if (r.samples.length > 8) r.samples.shift();
    }
    for (const id of this.ents.keys()) if (!seen.has(id)) this.ents.delete(id);
    if (m.ev && m.ev.length) this.events.push(...m.ev);
  }

  // takeEvents hands over the events since the last call.
  takeEvents() { const e = this.events; this.events = []; return e; }

  // --- per frame ---

  // update advances prediction by dt seconds under the held keys, sends any
  // inputs due, and moves the remote entities to where they are drawn. It
  // returns what the player's movement looked like, for animation.
  update(dt, keys = NO_KEYS) {
    const me = this.me;
    if (!me) return this.motion;
    const t = this.now();
    this.acc = Math.min(this.acc + dt, 0.25);
    // A rider is carried by the server along a route; their keys do nothing.
    // Held keys, or a jump or a fall in progress, which goes on without any.
    // While the server walks us after someone (/follow, /stick) only a key that
    // breaks it off is stepped: it places and turns us itself.
    const moving = !me.ride && (keys.fwd || keys.strafe || keys.jump || (!me.follow && (keys.turn || me.air)));
    while (this.acc >= STEP_DT) {
      this.acc -= STEP_DT;
      if (!moving || me.dead) continue;
      const k = { fwd: keys.fwd, strafe: keys.strafe, turn: keys.turn, run: !!keys.run, jump: !!keys.jump, sprint: !!this.sprint, slow: this.slow };
      const b = { x: me.x, y: me.y, z: me.z, yaw: me.yaw, vz: me.vz || 0, peakZ: me.peakZ || 0, air: !!me.air, jumped: !!me.jumped };
      const m = stepBody(this.ground, b, k, this.mover);
      me.x = b.x; me.y = b.y; me.z = b.z; me.yaw = b.yaw;
      me.vz = b.vz; me.peakZ = b.peakZ; me.air = b.air; me.jumped = b.jumped;
      if (m.landed) this.landed = { height: m.fallHeight, water: m.water, at: t };
      this.sent++;
      this.history.push({ seq: this.sent, k });
      this._queue(k);
      if (m.speed > 0 || k.turn || m.air || m.landed) { this.motion = m; this.motionAt = t; }
    }
    if (this.pendingSteps > 0 && (t - this.lastSend >= SEND_EVERY || this.pendingSteps >= 6)) this._flush(t);
    if (me.ride) { this.motion = { speed: RUN, back: false, side: 0 }; this.motionAt = t; } // drawn running
    else if (me.follow && !moving && !me.dead && me.serverSpeed > 0) { this.motion = { speed: me.serverSpeed, back: false, side: 0 }; this.motionAt = t; }
    else if (t - this.motionAt > MOTION_HOLD) this.motion = { speed: 0, back: false, side: 0 };

    // Ease the smoothed error away.
    const f = Math.exp(-EASE_RATE * dt);
    this.err.x *= f; this.err.y *= f;
    if (Math.abs(this.err.x) < 0.05) this.err.x = 0;
    if (Math.abs(this.err.y) < 0.05) this.err.y = 0;

    // Remote entities, drawn in the past.
    const rt = t - INTERP_DELAY;
    for (const r of this.ents.values()) {
      const s = r.samples;
      if (!s.length) continue;
      let a = s[0], b = s[s.length - 1];
      if (rt >= b.t) { a = b; }
      else if (rt > a.t) {
        for (let i = s.length - 1; i > 0; i--) if (s[i - 1].t <= rt) { a = s[i - 1]; b = s[i]; break; }
      } else { b = a; }
      const u = a === b || b.t === a.t ? 0 : Math.min(1, Math.max(0, (rt - a.t) / (b.t - a.t)));
      // A jump too big to be walking (a respawn) is a cut, not a slide.
      if (Math.hypot(b.x - a.x, b.y - a.y) > 1500) { r.x = b.x; r.y = b.y; r.z = b.z; r.yaw = b.yaw; continue; }
      r.x = a.x + (b.x - a.x) * u; r.y = a.y + (b.y - a.y) * u; r.z = a.z + (b.z - a.z) * u;
      let dy = b.yaw - a.yaw;
      dy = ((dy + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
      r.yaw = a.yaw + dy * u;
    }
    return this.motion;
  }

  // Whether the player floats in water right now.
  get swimming() {
    const me = this.me;
    return !!me && !me.air && isSwimming(this.ground, me.x, me.y, me.z);
  }

  // The player as drawn: the predicted body plus the error still easing out.
  get shown() {
    const me = this.me;
    return { x: me.x + this.err.x, y: me.y + this.err.y, z: me.z, yaw: me.yaw };
  }

  _queue(k) {
    const flags = (k.run ? FLAG_RUN : 0) | (k.jump ? FLAG_JUMP : 0);
    const last = this.pendingRuns[this.pendingRuns.length - 1];
    if (last && last[1] === k.fwd && last[2] === k.strafe && last[3] === k.turn && last[4] === flags) last[0]++;
    else this.pendingRuns.push([1, k.fwd, k.strafe, k.turn, flags]);
    this.pendingSteps++;
  }

  _flush(t) {
    this._send({ t: 'input', seq: this.sent, steps: this.pendingRuns, px: this.me.x, py: this.me.y });
    this.pendingRuns = [];
    this.pendingSteps = 0;
    this.lastSend = t;
  }
}
