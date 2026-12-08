// The game's panels in network mode: chat, vitals, the style bar, the pack
// and the loot window. Plain DOM over the canvas; the server decides
// everything these show, so they only display state and send requests.

const SLOT_NAMES = { 40: 'Weapon', 41: 'Shield', 42: 'Torso', 43: 'Legs', 44: 'Arms', 45: 'Feet', 46: 'Hands', 47: 'Head', 48: 'Bow', 49: 'Quiver 1', 50: 'Quiver 2', 51: 'Quiver 3', 52: 'Quiver 4' };
const PACK = 40;

import { createStockChat, createStockSummary, createStockRelease, RESPAWN_SECONDS } from './hud.js';
import { releaseLine } from './effects.js';
import { createConcWindow, heldSpells } from './conc.js';
import { createCommandWindow } from './command.js';
import { createPetWindow } from './pet.js';
import { createQuickbars, parseLayout, fillNew, placeEntry, keySlot, barPlaces, resolve, ABILITY_ICON } from './quickbars.js';
import { styleIcon, itemIcon, MISC_ICON } from './uiwin.js';
import { createMover, createPositionStore } from './uimove.js';
import { createTaskWindow } from './task.js';
import { createStockPack, COIN_UNITS, COIN_NAMES } from './pack.js';
import { createStockTrade, createValueChooser, chooserMax } from './tradewin.js';
import { createStockLoot } from './loot.js';
import { createStockShop } from './shop.js';
import { createVault, firstFreeVault } from './vault.js';
import { createTrade, createFriends, createDuelPrompt } from './social.js';
import { createGuild } from './guild.js';
import { createCraft } from './craft.js';
import { createQuests } from './quest.js';
import { gameSeconds, clockFace } from './daynight.js';
import { createStockCharWindows } from './charwin.js';
import { createStockMenuBar, createStockCompass, createStockClock } from './chrome.js';
import { dispatch } from './keymap.js';
import { createKeyWindow } from './keywin.js';
import { createMainMenu } from './mainmenu.js';
import { sheetView, trainerView, healerText, conColour, infoLines } from './sheet.js';
import { createStockQuiver } from './quiverwin.js';
import { delveEntries, rightClick, createDelveRouter, DELVE_HINT, REMOVE_HINT } from './delve.js';
import { createStockItemInfo } from './iteminfo.js';
import { createStockTrainer, pairLeft } from './trainwin.js';
import { createStockTalk, healerTalk } from './talk.js';
import { chatLine, createStockGroup, createPlainGroup, createInvitePrompt } from './group.js';
import { createMapWindow } from './mapwin.js';
import { createSpellPanel, createCastBar, castGuard, castEventEffect, findSpell } from './spells.js';

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

export const money = (c) => {
  const g = Math.floor(c / 10000), s = Math.floor((c % 10000) / 100), cu = c % 100;
  return [g && g + 'g', (g || s) && s + 's', cu + 'c'].filter(Boolean).join(' ');
};

// conColor is how a creature of a level looks to a character of another, as
// the game colours names: grey, green, blue, yellow, orange, red.
export function conColor(mob, me) {
  const d = mob - me;
  if (d <= -9) return '#9aa3ad';
  if (d <= -4) return '#7bd47b';
  if (d <= -1) return '#7fb4ff';
  if (d <= 1) return '#ffe066';
  if (d <= 3) return '#ffa24a';
  return '#ff5a5a';
}

export function createUI(net, { log, onTargetNext, stock, getTarget, mapSource, keyboard, playerAt } = {}) {
  const root = el('div', 'game-ui');
  document.body.appendChild(root);

  // --- chat ---
  // Either the stock chat window, when the converted interface is there, or
  // the plain one below. Both give say / open / close and a typing flag.
  // Windows can be dragged by their title and remember where they were left;
  // /resetui puts them all back.
  let storage;
  try { storage = localStorage; } catch { storage = undefined; }
  const mover = createMover({ store: createPositionStore(storage), viewport: () => ({ w: innerWidth, h: innerHeight }) });
  addEventListener('resize', () => mover.reclamp());
  const sendLine = (t) => {
    if (t.trim() === '/resetui') { mover.resetAll(); say('Window positions reset.', 'sys'); return; }
    if (t.startsWith('!')) net.chat('all', t.slice(1).trim());
    else net.chat('say', t);
  };
  let chatApi;
  if (stock) {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem('ui.chat.size') || 'null'); } catch { saved = null; }
    chatApi = createStockChat(document, stock, { onSend: sendLine, viewport: () => ({ w: innerWidth, h: innerHeight }),
      onResize: (w, h) => { try { localStorage.setItem('ui.chat.size', JSON.stringify({ w, h })); } catch { /* not kept */ } } });
    if (saved && saved.w > 0) chatApi.setSize(saved.w, saved.h);
    Object.assign(chatApi.el.style, { position: 'fixed', left: '12px', top: Math.max(10, innerHeight - chatApi.size.h - 150) + 'px', zIndex: 12 });
    root.appendChild(chatApi.el);
    mover.makeMovable(chatApi.el, 'chat', 20, chatApi.handle);
    mover.restore('chat');
  } else {
    const chat = el('div', 'chat');
    const lines = el('div', 'lines');
    const input = el('input', 'line');
    input.type = 'text'; input.maxLength = 200; input.placeholder = 'Enter to talk · ! to shout · /who';
    input.autocomplete = 'off';
    chat.append(lines, input);
    root.appendChild(chat);
    let isTyping = false;
    const closeChat = () => { isTyping = false; chat.classList.remove('open'); input.blur(); input.value = ''; };
    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        const t = input.value.trim();
        if (t) sendLine(t);
        closeChat();
      } else if (e.key === 'Escape') closeChat();
    });
    input.addEventListener('keyup', (e) => e.stopPropagation());
    chatApi = {
      say(text, cls = '', color) {
        const row = el('div', cls, text);
        if (color) row.style.color = color;
        lines.appendChild(row);
        while (lines.childElementCount > 9) lines.firstChild.remove();
      },
      open(prefill = '') { isTyping = true; chat.classList.add('open'); input.value = prefill; input.focus(); },
      close: closeChat,
      get typing() { return isTyping; },
    };
  }
  const say = (text, cls = '', color) => chatApi.say(text, cls, color);
  const openChat = (prefill = '') => chatApi.open(prefill);
  net.on.chat = (m) => {
    const l = chatLine(m);
    say(l.text, l.kind);
  };
  // Right-click on an item, spell, style, ability or effect: the server's answer
  // opens in the stock summary window, or goes to the log when there is none, the
  // name of a piece of gear in its con colour against the player's own level.
  // Answers come back in the order asked, so the router knows which is which.
  let itemInfo = null;
  const abilityPic = (name) => ABILITY_ICON[String(name).toLowerCase()] ?? MISC_ICON;
  // delveEffect asks about a lasting effect, by the number the server gave it. A
  // server that gives none cannot be asked.
  const delveEffect = (r, pic, badge) => { if (r.id) net.delve('effect', { id: String(r.id) }, pic, badge); };
  const delves = createDelveRouter();
  const sendDelve = net.delve.bind(net);
  // pic is the picture the window shows it with, el what was clicked: its place is
  // taken now, as the element may be redrawn before the answer comes.
  net.delve = (from, what, pic = 0, el = null) => {
    delves.push(itemInfo ? { pic, at: el?.getBoundingClientRect?.() } : 'log');
    sendDelve(from, what);
  };
  // The picture a spell in the book is drawn with.
  const spellPic = (id) => resolve({ k: 'spell', id }, { book: net.book })?.icon || 0;
  net.on.delveinfo = (m) => {
    const to = delves.next();
    if (to !== 'log') { itemInfo.show(m, to.pic, to.at); return; }
    for (const e of delveEntries(m, net.me?.level || 1, conColor)) say(e.text, e.kind, e.color);
  };
  // A refusal ends a run of buys: the quantity stops at the first the server turns down.
  net.on.err = (m) => {
    if (m.code === 'delve') delves.next();
    if (m.code === 'trade') pendingOffer = null;
    say(m.text, 'err'); stockShop?.fail(); if (!stock) log?.(m.text, 'info');
  };

  // --- vitals ---
  // The stock summary window replaces the built-in bars when it is there.
  let summary = null, menuBar = null, compassWin = null, clockWin = null, charWins = null;
  if (stock) {
    summary = createStockSummary(document, stock);
    Object.assign(summary.el.style, { position: 'fixed', right: '12px', left: 'auto', top: '12px', zIndex: 12, pointerEvents: 'none' });
    root.appendChild(summary.el);
    // The menu bar across the top carries the experience and the money, so
    // the separate experience window is not needed.
    charWins = createStockCharWindows(document, stock, { onCast: (id) => castSpell(id), onAssign: (id) => setSpellSlot(id, -1), onDelve: (kind, id, pic, row) => net.delve(kind, { id: String(id) }, pic || (kind === 'ability' ? abilityPic(id) : 0), row), mover, styleIcon,
      onAction: (a) => {
        if (a === 'concentration') concWin.toggle();
        else if (a === 'pet') { if (!petWin.isOpen) say('You have no pet.', 'sys'); }
        else if (a === 'pray') sendLine('/pray');
        else if (a === 'bind') sendLine('/bind');
        else if (a === 'quiver') { if (stockQuiver) stockQuiver.toggle(); else say('You have no quiver window.', 'sys'); }
      } });
    root.appendChild(charWins.el);
    menuBar = createStockMenuBar(document, stock, { onAction: (a) => { if (a === 'inventory') togglePack(); else if (a === 'group') toggleGroup(); else if (a === 'journal') toggleTasks(); else if (a === 'map') mapWin.toggle(); else if (a === 'mainmenu') mainMenu.toggle(); else charWins.toggle(a); } });
    Object.assign(menuBar.el.style, { position: 'fixed', left: '50%', top: '0px', marginLeft: '-400px', zIndex: 12 });
    root.appendChild(menuBar.el);
    summary.el.style.top = '34px';
    compassWin = createStockCompass(document, stock);
    Object.assign(compassWin.el.style, { position: 'fixed', left: '50%', top: '34px', marginLeft: '-64px', zIndex: 12, pointerEvents: 'none' });
    root.appendChild(compassWin.el);
    clockWin = createStockClock(document, stock);
    Object.assign(clockWin.el.style, { position: 'fixed', right: '12px', left: 'auto', top: '132px', zIndex: 12, pointerEvents: 'none' });
    root.appendChild(clockWin.el);
    for (const id of ['you-box', 'target-box']) {
      const b = document.getElementById(id);
      if (b) b.style.display = 'none';
    }
  }
  const you = document.getElementById('you-box');
  const endBar = el('div', 'bar thin end'); endBar.appendChild(el('i'));
  const xpBar = el('div', 'bar thin xp'); xpBar.appendChild(el('i'));
  const powBar = el('div', 'bar thin pow'); powBar.appendChild(el('i')); powBar.style.display = 'none';
  const lvl = el('small', 'lvl');
  you.append(endBar, powBar, xpBar);
  you.querySelector('.name').prepend(lvl);

  // --- quickbars ---
  // Three bars of ten slots with ten pages each, as the stock client has them:
  // any slot holds a style, a spell or an ability (quickbars.js). The layout is
  // the player's, kept per character in the browser.
  const guard = castGuard();
  const castSpell = (id) => {
    if (!guard.ask(id, performance.now())) return;
    const t = getTarget ? getTarget() : null;
    net.cast(id, t && !t.dead ? t.id : 0);
  };
  const useAbility = (use) => {
    const shot = { 'critical shot': 'critical', 'rapid fire': 'rapid' }[use];
    if (shot) net.shoot(shot); else net.chat('say', '/' + use);
  };
  let heldBuffs = new Set(); // spell ids of the buffs held by concentration, marked on the bars
  const qbKey = () => 'quickbars:' + (net.me && net.me.name);
  const qbCtx = () => ({
    bar: net.bar, also: net.barAlso, book: net.book, song: net.song, held: heldBuffs, recasts: net.recasts,
    abilities: net.stats ? sheetView(net.stats).abilities.filter((a) => a.use).map((a) => a.use) : [],
  });
  const saveBars = (l) => { try { localStorage.setItem(qbKey(), JSON.stringify(l)); } catch { /* not remembered */ } };
  const quickbars = createQuickbars(document, stock, {
    onUse: (e, r) => {
      if (e.k === 'style') { if (r.locked) say(r.title.replace(/\s*\(needs/, ': needs').replace(/\)$/, '.'), 'err'); else net.styleId(e.id); }
      else if (e.k === 'spell') castSpell(e.id);
      else useAbility(e.id);
    },
    onDelve: (e, pic, cell) => net.delve(e.k, { id: String(e.id) }, pic, cell),
    onChange: saveBars,
  });
  for (const b of quickbars.els) root.appendChild(b);
  let qbLoaded = '';
  // refreshBars loads the character's layout once their name is known, places
  // what they have newly gained, and redraws.
  const refreshBars = () => {
    let l = quickbars.layout;
    const name = net.me && net.me.name;
    if (name && qbLoaded !== name) {
      qbLoaded = name;
      let raw = null, legacy = null;
      try { raw = localStorage.getItem(qbKey()); legacy = JSON.parse(localStorage.getItem('spellbar:' + name) || 'null'); } catch { /* private window */ }
      l = parseLayout(raw);
      if (!raw && Array.isArray(legacy)) l = fillNew(l, qbCtx(), legacy);
    }
    if (!name) { quickbars.set(l, qbCtx()); return; }
    const next = fillNew(l, qbCtx());
    if (next !== l || l !== quickbars.layout) saveBars(next);
    quickbars.set(next, qbCtx());
  };
  // The bars move like the windows, by the grip on their page number, and keep
  // their places; one never moved follows the screen to its default place.
  quickbars.place(innerWidth, innerHeight);
  const qbItems = quickbars.els.map((b, i) => mover.makeMovable(b, 'quickbar' + (i + 1), 0, quickbars.grips[i]));
  const placeBars = () => {
    barPlaces(innerWidth, innerHeight).forEach((p, i) => {
      qbItems[i].home.x = p.left;
      qbItems[i].home.y = p.top;
      if (!qbItems[i].restore()) Object.assign(quickbars.els[i].style, { left: p.left + 'px', top: p.top + 'px' });
    });
  };
  placeBars();
  addEventListener('resize', placeBars);
  quickbars.set(null, qbCtx()); // the empty bars show from the start
  net.on.bar = () => { refreshBars(); if (charWins) charWins.update(net.me, net.stats, net.bar, net.barAlso, net.book, net.song); };
  // --- spells ---
  // The cast bar; the plain panel stands in for the stock SPELLS window when the
  // converted interface is absent.
  const castBox = createCastBar(document, stock, { mover });
  root.appendChild(castBox.el);
  // A spell asked for a bar (shift-click, or the window's assign) goes to the
  // first empty slot of the second bar's open page, else of any of its pages.
  function setSpellSlot(id) {
    if (!findSpell(net.book, id)) return;
    const l = quickbars.layout;
    const pages = [l.page[1], ...Array.from({ length: 10 }, (_, i) => i).filter((p) => p !== l.page[1])];
    for (const p of pages) {
      const s = l.bars[1][p].findIndex((x) => !x);
      if (s >= 0) { const next = placeEntry(l, 1, p, s, { k: 'spell', id }); saveBars(next); quickbars.set(next); return; }
    }
    say('Your second quickbar is full.', 'err');
  }
  let plainSpells = null;
  if (!stock) {
    plainSpells = createSpellPanel(document, { onCast: castSpell, onAssign: (id) => setSpellSlot(id, -1), onDelve: (id) => net.delve('spell', { id: String(id) }) });
    root.appendChild(plainSpells.el);
  }
  const toggleSpells = () => {
    if (charWins) { charWins.toggle('spells'); return; }
    plainSpells.toggle();
    plainSpells.render(net.book, net.song);
  };
  net.on.book = () => {
    refreshBars();
    if (plainSpells) plainSpells.render(net.book, net.song);
    if (charWins) charWins.update(net.me, net.stats, net.bar, net.barAlso, net.book, net.song);
  };
  // A song or chant coming on or going off is marked on the bar and in the window.
  net.on.song = () => {
    quickbars.set(null, qbCtx());
    if (plainSpells) plainSpells.render(net.book, net.song);
    if (charWins) charWins.update(net.me, net.stats, net.bar, net.barAlso, net.book, net.song);
  };
  let cast = null; // the spell being cast: { name, start, dur }, in seconds of the page's clock
  const castEvent = (ev) => {
    const e = castEventEffect(ev, net.me.id);
    if (!e) return;
    cast = e.what === 'start' ? { name: e.name, start: performance.now() / 1000, dur: e.dur } : null;
  };

  // Abilities used on a target (Guard, Protect, Intercept, Engage) and the
  // others a player uses (Berserk, Critical Shot) sit on the quickbars too.
  const renderAbilities = () => refreshBars();

  // --- pack ---
  const pack = el('div', 'panel pack');
  pack.append(el('h2', '', 'Pack'));
  const worn = el('div', 'worn'), bag = el('div', 'bag'), cash = el('div', 'cash');
  pack.append(worn, bag, cash);
  root.appendChild(pack);
  // The stock paper doll replaces the plain pack when the interface is there.
  let stockPack = null;
  if (stock) {
    // The summary and details windows a right-click opens.
    if (stock.window('MiniInfo') && stock.window('Info')) {
      itemInfo = createStockItemInfo(document, stock, { mover, colorFor: (lv) => conColor(lv, net.me?.level || 1) });
      root.append(itemInfo.mini.el, itemInfo.info.el);
    }
    stockPack = createStockPack(document, stock, {
      onMove: (from, to) => net.equip(from, to),
      onUse: (slot) => {
        if (tradeOpen()) { net.tradeOp('add', { slot }); return; }
        if (shopOpen()) { net.sell(slot); return; }
        if (vaultOpen()) { toVault(slot); return; }
        const it = net.inv.items.find((i) => i.slot === slot);
        if (it && (it.k === 'weapon' || it.k === 'shield' || it.k === 'armour')) net.equip(slot, -2);
        else if (it && it.k === 'poison') net.useItem(slot);
      },
      onDestroy: (slot) => net.equip(slot, -1),
      onDelve: (slot, cell) => net.delve('inv', { slot }, itemIcon(net.inv.items.find((i) => i.slot === slot)), cell),
      onAutoEquip: (slot) => net.equip(slot, -2),
      onDropOut: (slot, x, y) => offerDropped(slot, x, y),
      onCoin: (i) => offerCoin(i),
      onUnequip: (slot) => {
        const free = stockPack.freeSlot();
        if (free >= 0) net.equip(slot, free);
      },
    });
    Object.assign(stockPack.el.style, { position: 'fixed', right: '12px', top: '160px', zIndex: 14 });
    root.appendChild(stockPack.el);
  }
  const renderInv = () => {
    refreshShop();
    if (stockPack) { stockPack.render(net.inv); return; }
    const bySlot = new Map(net.inv.items.map((i) => [i.slot, i]));
    worn.replaceChildren(); bag.replaceChildren();
    for (const s of Object.keys(SLOT_NAMES).map(Number)) {
      const it = bySlot.get(s);
      const c = el('div', 'cell worn' + (it ? ' full' : ''));
      c.append(el('small', '', SLOT_NAMES[s]), el('span', '', it ? it.nm : '—'));
      if (it) {
        c.title = it.nm + (it.d ? ' — ' + it.d : '') + '\n' + DELVE_HINT;
        c.addEventListener('click', () => {
          const free = [...Array(PACK).keys()].find((k) => !bySlot.has(k));
          if (free !== undefined) net.equip(s, free);
        });
        c.addEventListener('contextmenu', (e) => { e.preventDefault(); net.delve('inv', { slot: s }); });
      }
      worn.appendChild(c);
    }
    for (let i = 0; i < PACK; i++) {
      const it = bySlot.get(i);
      const c = el('div', 'cell' + (it ? ' full ' + (it.k || '') : ''));
      if (it) {
        c.textContent = it.nm + (it.n > 1 ? ' ×' + it.n : '');
        c.title = it.nm + (it.d ? ' — ' + it.d : '') + '\nclick: equip · shift-click: destroy · ' + DELVE_HINT;
        c.addEventListener('contextmenu', (e) => { e.preventDefault(); net.delve('inv', { slot: i }); });
        // Dragged out onto a player or the trade window, it is offered in a trade.
        c.draggable = true;
        c.addEventListener('dragend', (e) => offerDropped(i, e.clientX, e.clientY));
        c.addEventListener('click', (e) => {
          if (e.shiftKey) { net.equip(i, -1); return; }
          if (tradeOpen()) { net.tradeOp('add', { slot: i }); return; }
          if (shopOpen()) { net.sell(i); return; }
          if (vaultOpen()) { toVault(i); return; }
          if (it.k === 'weapon' || it.k === 'shield' || it.k === 'armour') net.equip(i, -2);
          else if (it.k === 'poison') net.useItem(i);
        });
      }
      bag.appendChild(c);
    }
    cash.textContent = 'Money: ' + money(net.inv.mo || 0);
  };
  // A change to the pack is a buy gone through, so the next of a quantity is asked for.
  net.on.inv = (...a) => { renderInv(...a); stockShop?.ack(); stockQuiver?.update(net.inv); };
  let toggleTasks = () => {}; // set where the task window is built
  const togglePack = () => {
    if (stockPack) { stockPack.toggle(); renderInv(); return; }
    pack.classList.toggle('open');
    renderInv();
  };

  // --- loot ---
  const lootWin = el('div', 'panel loot');
  root.appendChild(lootWin);
  // The stock loot window when the interface is there.
  let stockLoot = null;
  if (stock) {
    stockLoot = createStockLoot(document, stock, { onTake: (id, slot) => net.loot(id, slot), onDelve: (id, slot, it, row) => net.delve('loot', { corpse: id, slot }, itemIcon(it), row), onClose: () => { net.corpse = null; }, formatMoney: money });
    Object.assign(stockLoot.el.style, { position: 'fixed', left: '50%', top: '180px', marginLeft: '-135px', zIndex: 15 });
    root.appendChild(stockLoot.el);
  }
  const renderLoot = (m) => {
    if (stockLoot) { stockLoot.show(m); return; }
    if (!m || (!m.items?.length && !m.mo)) { lootWin.classList.remove('open'); return; }
    lootWin.replaceChildren(el('h2', '', m.nm));
    if (m.mo) {
      const r = el('div', 'row', money(m.mo)); r.addEventListener('click', () => net.loot(m.id, -1)); lootWin.appendChild(r);
    }
    (m.items || []).forEach((it) => {
      const r = el('div', 'row', it.nm + (it.d ? ' — ' + it.d : ''));
      r.addEventListener('click', () => net.loot(m.id, it.slot));
      r.addEventListener('contextmenu', (e) => { e.preventDefault(); net.delve('loot', { corpse: m.id, slot: it.slot }); });
      lootWin.appendChild(r);
    });
    const all = el('button', '', 'Take all');
    all.addEventListener('click', () => {
      if (m.mo) net.loot(m.id, -1);
      (m.items || []).slice().reverse().forEach((it) => net.loot(m.id, it.slot));
    });
    const close = el('button', '', 'Close');
    close.addEventListener('click', () => { lootWin.classList.remove('open'); net.corpse = null; });
    lootWin.append(all, close);
    lootWin.classList.add('open');
  };
  net.on.corpse = renderLoot;

  // --- shop ---
  // A merchant's window: the stock frame when the interface is there, a plain
  // panel when not. Buying is a click on a row; selling is a click on a pack
  // item while it is open (see the pack handlers above).
  const shopPanel = el('div', 'panel shop');
  root.appendChild(shopPanel);
  let stockQuiver = null;
  if (stock && stock.window('quiver')) {
    stockQuiver = createStockQuiver(document, stock, { onMove: (from, to) => net.equip(from, to), mover });
    root.appendChild(stockQuiver.el);
  }
  let stockShop = null;
  if (stock) {
    stockShop = createStockShop(document, stock, { onBuy: (id) => net.buy(id), onDelve: (id, it, row) => net.delve('shop', { id }, itemIcon(it), row), onClose: () => hideShop(), formatMoney: money, mover });
    root.appendChild(stockShop.el);
  }
  const shopOpen = () => (stockShop ? stockShop.isOpen : shopPanel.classList.contains('open'));
  const hideShop = () => {
    if (stockShop) stockShop.hide(); else shopPanel.classList.remove('open');
    net.shop = null;
  };
  const renderPlainShop = (m) => {
    const cash = net.inv.mo || 0;
    shopPanel.replaceChildren(el('h2', '', m.nm));
    for (const it of m.items || []) {
      const r = el('div', 'row', it.nm + (it.d ? ' — ' + it.d : '') + '  ' + money(it.pr || 0));
      if ((it.pr || 0) > cash) r.style.opacity = '.55';
      r.addEventListener('click', () => net.buy(it.id));
      r.addEventListener('contextmenu', (e) => { e.preventDefault(); net.delve('shop', { id: it.id }); });
      shopPanel.appendChild(r);
    }
    const close = el('button', '', 'Close');
    close.addEventListener('click', hideShop);
    shopPanel.append(close);
    shopPanel.classList.add('open');
  };
  // Prices go red when the character cannot pay, so a change of money redraws.
  const refreshShop = () => {
    if (!net.shop || !shopOpen()) return;
    if (stockShop) stockShop.setMoney(net.inv.mo || 0); else renderPlainShop(net.shop);
  };
  const renderShop = (m) => {
    if (!m) { hideShop(); return; }
    if (stockShop) { stockShop.setMoney(net.inv.mo || 0); stockShop.show(m); } else renderPlainShop(m);
    if (stockShop && stockTalk?.hasOffer) {
      // A merchant with a quest: what they say beside what they sell.
      const at = pairLeft(innerWidth, 384, 350);
      Object.assign(stockTalk.el.style, { left: at.talk + 'px', marginLeft: '0px' });
      Object.assign(stockShop.el.style, { left: at.train + 'px', marginLeft: '0px' });
    }
    // Something to sell: bring the pack up beside it.
    if (stockPack && !stockPack.isOpen) togglePack();
  };
  net.on.shop = renderShop;
  net.on.shopclose = hideShop;

  // --- vault ---
  // The character's vault beside the pack: the stock frame when the interface
  // is there, a plain panel when not. A click on a pack item stores it while
  // the vault is open (see the pack handlers above); a click on a vault item
  // takes it, and cells can be dragged onto one another.
  const vaultWin = createVault(document, stock || null, {
    onMove: (from, to) => net.equip(from, to),
    onClose: () => hideVault(),
    onDelve: (slot, pic, row) => net.delve('inv', { slot }, pic, row),
    getInv: () => net.inv, mover,
  });
  if (stock && !stock.window('vault_window')) Object.assign(vaultWin.el.style, { position: 'fixed', left: '50%', top: '110px', marginLeft: '-170px', zIndex: 15 });
  root.appendChild(vaultWin.el);
  const vaultOpen = () => vaultWin.isOpen;
  const toVault = (slot) => {
    const free = firstFreeVault(net.vault);
    if (free >= 0) net.equip(slot, free);
  };
  const hideVault = () => { vaultWin.hide(); net.vault = null; };
  net.on.vault = (m) => {
    vaultWin.show(m);
    // Something to store: bring the pack up beside it.
    if (stockPack) { if (!stockPack.isOpen) togglePack(); } else if (!pack.classList.contains('open')) togglePack();
  };
  net.on.vaultclose = hideVault;

  // --- trade, friends and the duel prompt ---
  // The trade is the stock window over the skin's trade art when the interface
  // is there, else a plain panel. A click on a pack item adds it to your offer
  // while a trade is open; so does dropping it on the window, and dropping one
  // on another player opens a trade with them.
  const tradeDelve = (side, slot, cell, it) => net.delve('trade', { id: side, slot }, it ? itemIcon(it) : 0, cell);
  const tradeOps = (op, x) => net.tradeOp(op, x);
  const stockTrade = stock && stock.art('skin1/trade.bmp') ? createStockTrade(document, stock, { onOp: tradeOps, onDelve: tradeDelve, mover }) : null;
  const tradeWin = stockTrade || createTrade(document, { onOp: tradeOps, onDelve: tradeDelve, mover });
  root.appendChild(tradeWin.el);
  const chooser = stockTrade && stock.window('value_chooser') ? createValueChooser(document, stock, { mover }) : null;
  if (chooser) root.appendChild(chooser.el);
  const tradeOpen = () => tradeWin.isOpen;
  // A drop on a player opens the trade first; the item goes in once the server
  // says the trade with them is open (and is forgotten if it refuses).
  let pendingOffer = null;
  function offerDropped(slot, x, y) {
    if (tradeOpen() && tradeWin.contains(x, y)) { net.tradeOp('add', { slot }); return; }
    // Only a drop on the world itself, not on another window over it.
    const under = document.elementFromPoint ? document.elementFromPoint(x, y) : null;
    if (under && under.tagName !== 'CANVAS') return;
    const p = playerAt?.(x, y);
    if (!p) return;
    if (tradeOpen()) {
      if (net.trade && net.trade.with === p.name) net.tradeOp('add', { slot });
      else say('You are already trading.', 'err');
      return;
    }
    pendingOffer = { name: p.name, slot };
    net.tradeOp('open', { id: p.id });
  }
  // A click on a coin in the pack offers coins of that kind, through the stock
  // Choose Quantity window.
  function offerCoin(i) {
    if (!tradeOpen() || !chooser) return;
    const unit = COIN_UNITS[i];
    const offered = () => net.trade?.mine?.mo || 0;
    chooser.open({
      title: COIN_NAMES[i],
      max: chooserMax(net.inv.mo || 0, offered(), unit),
      onAccept: (n) => { if (tradeOpen()) net.tradeOp('money', { cu: offered() + n * unit }); },
      // Beside the pack's money row, clear of the trade window's buttons.
      at: (() => { const r = stockPack?.el.getBoundingClientRect?.(); return r ? { x: r.left - 134, y: r.bottom - 100 } : null; })(),
    });
  }
  net.on.trade = (m) => {
    tradeWin.show(m);
    if (pendingOffer && m.with === pendingOffer.name) {
      const slot = pendingOffer.slot;
      pendingOffer = null;
      net.tradeOp('add', { slot });
    }
    if (stockPack) { if (!stockPack.isOpen) togglePack(); } else if (!pack.classList.contains('open')) togglePack();
  };
  net.on.tradeclose = () => { tradeWin.hide(); chooser?.close(); pendingOffer = null; };
  const friendsWin = createFriends(document, { onAdd: (n) => net.chat('say', '/friend ' + n), mover });
  root.appendChild(friendsWin.el);
  net.on.friends = (m) => friendsWin.set(m);
  if (net.friends) friendsWin.set(net.friends); // one that came before this window existed
  const guildWin = createGuild(document, { onCommand: (line) => net.chat('say', line), mover });
  root.appendChild(guildWin.el);
  net.on.guild = (m) => guildWin.set(m);
  if (net.guild) guildWin.set(net.guild);
  let stockTalk = null; // the talk window, built below when the interface is there
  const questWin = createQuests(document, { onOp: (op, id, n) => net.questOp(op, id, n), mover });
  root.appendChild(questWin.el);
  net.on.quests = (m) => questWin.set(m);
  // An offer is said in the talk window; the quest panel holds it without one.
  net.on.questoffer = (m) => {
    if (!stockTalk) { questWin.offer(m); return; }
    if (!stockTalk.isOpen) Object.assign(stockTalk.el.style, { left: '50%', marginLeft: '-192px' });
    stockTalk.offer(m);
  };
  net.on.questofferclose = () => { stockTalk?.clearOffer(); questWin.closeOffer(); };
  net.on.questreward = (m) => questWin.reward(m);
  const craftWin = createCraft(document, { onOp: (op, id) => net.craftOp(op, id), mover });
  root.appendChild(craftWin.el);
  net.on.craft = (m) => { craftWin.set(m); if (m.offer && !craftWin.isOpen) craftWin.show(); };
  net.on.craftprog = (m) => craftWin.started(m.s);
  net.on.craftdone = (m) => craftWin.done(m);
  net.on.craftclose = () => craftWin.masterGone();
  const duelPrompt = createDuelPrompt(document, { onAnswer: (yes) => net.chat('say', yes ? '/accept' : '/decline') });
  root.appendChild(duelPrompt.el);
  net.on.duelask = (m) => duelPrompt.show(m.from, m.secs);

  // --- blacksmith ---
  // What the player holds that has worn, with the price of each. A click asks
  // for the price; the server's answer is shown here to accept or turn down.
  const smithPanel = el('div', 'panel smith');
  root.appendChild(smithPanel);
  let quote = null;
  const hideSmith = () => { smithPanel.classList.remove('open'); net.smith = null; quote = null; };
  const renderSmith = () => {
    const m = net.smith;
    if (!m) { hideSmith(); return; }
    smithPanel.replaceChildren(el('h2', '', 'Repairs — ' + m.nm));
    if (!(m.items || []).length) smithPanel.append(el('div', 'row', 'Nothing you carry needs repair.'));
    for (const it of m.items || []) {
      const r = el('div', 'row', it.nm + ' — ' + (it.d || '') + '  ' + money(it.pr || 0));
      if ((it.pr || 0) > (net.inv?.mo || 0)) r.style.opacity = '.55';
      r.addEventListener('click', () => { quote = null; net.repair(it.slot); });
      smithPanel.append(r);
    }
    if (quote) {
      const q = el('div', 'quote', 'Repair ' + quote.nm + ' for ' + money(quote.price) + '?');
      const yes = el('button', '', 'Accept'), no = el('button', '', 'Cancel');
      yes.addEventListener('click', () => { const p = quote; quote = null; net.repair(p.slot, p.price); });
      no.addEventListener('click', () => { quote = null; renderSmith(); });
      q.append(' ', yes, no);
      smithPanel.append(q);
    }
    const close = el('button', '', 'Close');
    close.addEventListener('click', hideSmith);
    smithPanel.append(close);
    smithPanel.classList.add('open');
  };
  net.on.smith = (m) => { quote = null; renderSmith(m); };
  net.on.repairquote = (q) => { quote = q; renderSmith(); };
  net.on.smithclose = hideSmith;

  // --- character sheet, trainer, healer ---
  // Plain panels; stock windows for them can come later and fall back to these.
  const sheetPanel = el('div', 'panel sheet');
  const trainPanel = el('div', 'panel trainer');
  const healPanel = el('div', 'panel healer');
  root.append(sheetPanel, trainPanel, healPanel);
  const closeButton = (panel) => {
    const b = el('button', '', 'Close');
    b.addEventListener('click', () => panel.classList.remove('open'));
    return b;
  };
  const renderSheet = () => {
    const v = sheetView(net.stats);
    if (!v) return;
    sheetPanel.replaceChildren(el('h2', '', v.title));
    const grid = el('div', 'stats');
    for (const s of v.stats) {
      const r = el('div', 'stat');
      const b = el('b', '', String(s.value));
      if (s.colour) b.style.color = s.colour; // green buffed, red debuffed
      r.append(el('span', '', s.name), b);
      if (s.diff) r.title = 'base ' + s.base + (s.diff > 0 ? ', +' : ', ') + s.diff + ' from levels, items, deaths and spells';
      grid.appendChild(r);
    }
    sheetPanel.append(grid);
    if (v.resists.length) {
      sheetPanel.append(el('h3', '', 'Resists'));
      const res = el('div', 'stats');
      for (const s of v.resists) {
        const r = el('div', 'stat');
        const b = el('b', '', s.value + '%');
        if (s.colour) b.style.color = s.colour;
        r.append(el('span', '', s.name), b);
        res.appendChild(r);
      }
      sheetPanel.append(res);
    }
    for (const l of v.lines) sheetPanel.append(el('div', 'line', l));
    sheetPanel.append(el('h3', '', 'Specializations (' + v.points + ' points to spend)'));
    for (const s of v.specs) sheetPanel.append(el('div', 'line', s.text));
    sheetPanel.append(el('h3', '', 'Abilities'));
    for (const a of v.abilities) {
      const row = el('div', 'line' + (a.on ? '' : ' off'), a.text + (a.on ? '' : ' (not yet in this game)'));
      row.title = DELVE_HINT;
      row.addEventListener('contextmenu', (e) => { e.preventDefault(); net.delve('ability', { id: a.name }); });
      if (a.use) {
        const b = el('button', 'use', 'Use'); b.title = 'Use (/' + a.use + ')'; b.addEventListener('click', () => useAbility(a.use)); row.append(' ', b);
        row.draggable = true; row.title = 'Drag onto a quickbar · ' + DELVE_HINT;
        row.addEventListener('dragstart', (e) => e.dataTransfer?.setData('text/plain', 'ability:' + a.use));
      }
      sheetPanel.append(row);
    }
    sheetPanel.append(closeButton(sheetPanel));
  };
  net.on.stats = () => { renderAbilities(); if (charWins) charWins.update(net.me, net.stats, net.bar, net.barAlso, net.book, net.song); if (sheetPanel.classList.contains('open')) renderSheet(); if ((stockTrainer ? stockTrainer.isOpen : trainPanel.classList.contains('open')) && net.trainer) renderTrainer(net.trainer); };
  // C opens the stock attributes window when the converted interface is there, the plain sheet when not.
  const toggleSheet = () => {
    if (charWins) { charWins.toggle('attributes'); return; }
    sheetPanel.classList.toggle('open');
    renderSheet();
  };
  // The trainer: a greeting when opened (in the talk window beside the Train
  // window), the Train window, lines in the log when TRAIN or INFO cannot act,
  // and both closed when the server says the player walked away.
  let stockTrainer = null, trainerSay = '';
  if (stock && stock.window('train')) {
    stockTrainer = createStockTrainer(document, stock, {
      onTrain: (key) => net.train(key, 1), onMessage: (text) => say(text, 'info'), mover,
    });
    root.appendChild(stockTrainer.el);
  }
  const renderTrainer = (m) => {
    const v = trainerView(m);
    if (v.say) trainerSay = v.say;
    if (stockTrainer) {
      if (v.say && stockTalk) {
        // The greeting and the Train window side by side, centred together
        // (a window the player has moved stays where they put it).
        const at = pairLeft(innerWidth);
        Object.assign(stockTalk.el.style, { left: at.talk + 'px', marginLeft: '0px' });
        Object.assign(stockTrainer.el.style, { left: at.train + 'px', marginLeft: '0px' });
      }
      stockTrainer.show(v);
      if (v.say && stockTalk) {
        stockTalk.show({ title: v.title, text: v.say, npc: m.npc, kind: 'trainer' });
      } else if (v.say) {
        say(v.title + ': ' + v.say, 'info');
      }
      return;
    }
    trainPanel.replaceChildren(el('h2', '', v.title));
    if (trainerSay) trainPanel.append(el('div', 'line', trainerSay));
    trainPanel.append(el('div', 'line', v.points + ' specialization points to spend'));
    for (const r of v.rows) {
      const row = el('div', 'row' + (r.can ? '' : ' off'));
      const info = el('button', '', 'Info');
      info.addEventListener('click', (e) => { e.stopPropagation(); for (const l of infoLines(r)) say(l, 'info'); });
      row.append(el('span', '', r.text), el('small', '', r.cost + ' pts'), info);
      row.title = r.hint;
      row.addEventListener('click', () => { if (r.can) net.train(r.key, 1); else say(r.reason, 'info'); });
      trainPanel.appendChild(row);
    }
    trainPanel.append(closeButton(trainPanel));
    trainPanel.classList.add('open');
  };
  net.on.trainer = renderTrainer;
  net.on.trainclose = () => {
    trainerSay = '';
    stockTrainer?.hide();
    trainPanel.classList.remove('open');
    stockTalk?.clear('trainer');
  };
  if (stock && stock.window('interact')) {
    stockTalk = createStockTalk(document, stock, {
      onAccept: (npc) => net.restore(npc),
      onQuest: (id) => net.questOp('accept', id), onDecline: (id) => net.questOp('decline', id), mover,
    });
    root.appendChild(stockTalk.el);
  }
  const renderHealer = (m) => {
    if (stockTalk) {
      Object.assign(stockTalk.el.style, { left: '50%', marginLeft: '-192px' });
      stockTalk.show({ ...healerTalk(m, money), npc: m.npc, kind: 'healer' });
      return;
    }
    healPanel.replaceChildren(el('h2', '', m.nm), el('div', 'line', healerText(m, money)));
    const ok = el('button', '', 'Accept');
    ok.addEventListener('click', () => { net.restore(m.npc); healPanel.classList.remove('open'); });
    healPanel.append(ok, closeButton(healPanel));
    healPanel.classList.add('open');
  };
  net.on.healer = renderHealer;
  net.on.healclose = () => { stockTalk?.clear('healer'); healPanel.classList.remove('open'); };

  // --- group ---
  // The stock group window and invitation when the interface is there, plain
  // panels when not. INVITE asks for the targeted player, or opens the chat
  // with /invite to type a name.
  const groupHandlers = {
    onInvite: () => {
      const t = getTarget ? getTarget() : null;
      if (t && t.isPlayer) net.groupOp('invite', { id: t.id });
      else openChat('/invite ');
    },
    onDisband: () => net.groupOp('leave'),
  };
  const groupWin = stock ? createStockGroup(document, stock, groupHandlers) : createPlainGroup(document, groupHandlers);
  if (stock) Object.assign(groupWin.el.style, { position: 'fixed', left: '12px', top: '80px', zIndex: 14 });
  root.appendChild(groupWin.el);
  const invite = createInvitePrompt(document, stock, {
    onAccept: () => net.groupOp('accept'),
    onDecline: () => net.groupOp('decline'),
  });
  if (stock) Object.assign(invite.el.style, { position: 'fixed', left: '50%', top: '30%', marginLeft: '-130px', zIndex: 18 });
  root.appendChild(invite.el);
  let grouped = false;
  net.on.group = (members) => {
    groupWin.update(members);
    // Joining a group brings its window up; leaving one puts it away.
    if (!!members.length !== grouped) groupWin.toggle(members.length > 0);
    grouped = members.length > 0;
  };
  net.on.groupinv = (m) => invite.show(m.from, m.secs);
  // The Command window (Shift-M): sit, sprint, attack, pray and release in one place.
  const commandWin = createCommandWindow(document, stock, {
    mover,
    onAction: (a) => {
      if (a === 'sit') sendLine('/sit');
      else if (a === 'sprint') sendLine('/sprint');
      else if (a === 'follow') sendLine('/follow');
      else if (a === 'face') sendLine('/face');
      else if (a === 'stick') sendLine('/stick');
      else if (a === 'pray') sendLine('/pray');
      else if (a === 'release') net.release();
      else if (a === 'attack') {
        const t = getTarget ? getTarget() : null;
        if (net.me.attacking) net.attack(false);
        else if (t && !t.dead) { net.target(t.id); net.attack(true); } else say('You have no target.', 'sys');
      }
    },
  });
  if (!stock) Object.assign(commandWin.el.style, { position: 'fixed', left: '12px', top: '34%', zIndex: 12 });
  root.appendChild(commandWin.el);
  // The map (M): the zone from above, with you and your group.
  const mapWin = createMapWindow(document, stock, { source: mapSource, noMap: stock && stock.base ? stock.base + 'maps/no_map.png' : null, mover });
  if (!stock) Object.assign(mapWin.el.style, { right: '12px', top: '160px' });
  else Object.assign(mapWin.el.style, { left: '50%', top: '80px', marginLeft: '-162px' });
  root.appendChild(mapWin.el);
  // The buffs a caster holds by concentration: a list to open (K), marked on the spell bar.
  const concWin = createConcWindow(document, stock, { onCancel: (id) => net.concCancel(id), onDelve: (id, row) => net.delve('spell', { id: String(id) }, spellPic(id), row), mover });
  if (stock && !stock.window('concentration')) Object.assign(concWin.el.style, { left: '12px', top: '300px', zIndex: 14 });
  root.appendChild(concWin.el);
  net.on.conc = (m) => {
    concWin.update(m);
    heldBuffs = heldSpells(m);
    quickbars.set(null, qbCtx());
  };
  // The pet: a window that opens when there is one and closes when it is gone.
  const petWin = createPetWindow(document, stock, { onOrder: (cmd) => net.petOrder(cmd), onDelve: (r, pic, cell) => delveEffect(r, pic, cell), mover });
  root.appendChild(petWin.el);
  net.on.pet = (m) => petWin.update(m, net.now());
  setInterval(() => petWin.refresh(net.now()), 500);
  // The task window opens from the journal button; the converted interface has no window of its own for it.
  const taskWin = createTaskWindow(document, stock, { onAbandon: () => net.abandonTask(), mover });
  root.appendChild(taskWin.el);
  net.on.task = (m) => taskWin.update(m);
  if (net.task) taskWin.update(net.task); // the one sent at login arrived before the window existed
  setInterval(() => taskWin.tick(), 1000);
  toggleTasks = () => taskWin.toggle();
  // A resurrection offered to a dead character uses the same prompt.
  const rezPrompt = createInvitePrompt(document, stock, {
    onAccept: () => net.rezAnswer(true),
    onDecline: () => net.rezAnswer(false),
  });
  if (stock) Object.assign(rezPrompt.el.style, { position: 'fixed', left: '50%', top: '40%', marginLeft: '-130px', zIndex: 19 });
  root.appendChild(rezPrompt.el);
  net.on.rezoffer = (m) => {
    if (m.secs > 0) rezPrompt.show(m.from, m.secs, `${m.from} offers to resurrect you with ${m.health || 0}% of your health.`);
    else rezPrompt.hide();
  };
  const toggleGroup = () => { groupWin.update(net.group); groupWin.toggle(); };

  // --- death ---
  // The plain banner: a release button and the time left, since the server now
  // waits for a resurrection and releases a dead character only after 15 minutes.
  const dead = el('div', 'death');
  const deadTimer = el('div', 'small', '');
  const releaseBtn = document.createElement('button');
  releaseBtn.textContent = 'Release';
  releaseBtn.addEventListener('click', () => net.release());
  dead.append(el('div', '', 'You have died.'), releaseBtn, deadTimer);
  root.appendChild(dead);
  let deadSince = null;
  // The stock Release window replaces the banner when the interface is there.
  let release = null;
  if (stock) {
    release = createStockRelease(document, stock, { onRelease: () => net.release() });
    Object.assign(release.el.style, { position: 'fixed', left: '50%', top: '22%', marginLeft: '-142px', zIndex: 20 });
    root.appendChild(release.el);
  }

  // --- per frame ---
  const fill = (b, f) => { b.firstElementChild.style.width = (100 * Math.max(0, Math.min(1, f))).toFixed(1) + '%'; };
  function update() {
    const me = net.me;
    if (!me) return;
    if (menuBar) menuBar.update(me, net.inv.mo || 0);
    mapWin.update({ x: me.x, y: me.y, yaw: me.yaw }, net.group, net.zone);
    // The game's time of day when the server has sent it, the player's own otherwise.
    if (clockWin) clockWin.update(net.clock ? clockFace(gameSeconds(net.clock, net.now())) : undefined);
    if (summary) {
      const t = getTarget ? getTarget() : null;
      summary.update(me, t, t ? (t.isPlayer ? '#9fe3ff' : t.friendly ? '#c8d0da' : conColour(t.e?.con) || conColor(t.level, me.level)) : undefined, !!me.attacking);
    }
    fill(endBar, me.end / me.maxEnd);
    powBar.style.display = me.maxPower ? '' : 'none';
    if (me.maxPower) fill(powBar, me.power / me.maxPower);
    fill(xpBar, me.xpNext ? me.xp / me.xpNext : 0);
    lvl.textContent = 'L' + me.level;
    if (release) release.update(me.dead, performance.now() / 1000);
    else {
      dead.classList.toggle('on', me.dead);
      const now = performance.now() / 1000;
      if (!me.dead) deadSince = null;
      else {
        deadSince ??= now;
        deadTimer.textContent = releaseLine(RESPAWN_SECONDS - (now - deadSince));
      }
    }
    castBox.update(cast, performance.now() / 1000);
    if (duelPrompt && [...net.ents.values()].some((e) => e.foe)) duelPrompt.hide(); // the duel has begun, however it was answered
    quickbars.update(me, performance.now() / 1000); // a Savage spell is paid in hit points; slotLook knows
    // A corpse window closes when you walk away from it.
    const lootOpen = stockLoot ? stockLoot.isOpen : lootWin.classList.contains('open');
    if (lootOpen && net.corpse) {
      const v = net.ents.get(net.corpse.id);
      if (!v || Math.hypot(v.x - me.x, v.y - me.y) > 600) {
        if (stockLoot) stockLoot.hide(); else lootWin.classList.remove('open');
        net.corpse = null;
      }
    }
  }

  // The main menu (the menu bar's button, or a plain Menu button without the
  // converted interface) and the Keyboard Configuration window it opens.
  const keyWin = keyboard ? createKeyWindow(document, stock, keyboard, { say: (t) => say(t, 'sys'), mover }) : null;
  if (keyWin) root.appendChild(keyWin.el);
  const mainMenu = createMainMenu(document, stock, { onPick: (id) => { if (id === 'keyboard' && keyWin) keyWin.toggle(true); } });
  root.appendChild(mainMenu.el);
  if (!stock) {
    const menuBtn = el('button', 'menu-button');
    menuBtn.textContent = 'Menu';
    menuBtn.title = 'The main menu: keyboard and options';
    menuBtn.addEventListener('click', () => mainMenu.toggle());
    root.appendChild(menuBtn);
  }

  // The keymap actions the UI performs: its windows.
  const charWin = (which) => () => { if (charWins) charWins.toggle(which); else toggleSheet(); };
  const windowKeys = {
    showInventory: togglePack,
    journal: () => { toggleTasks(); questWin.toggle(); },
    map: () => mapWin.toggle(),
    commandWindow: () => commandWin.toggle(),
    concWindow: () => concWin.toggle(), // the buffs held by concentration
    showSpells: () => toggleSpells(),
    friendsWindow: () => friendsWin.toggle(),
    guildWindow: () => guildWin.toggle(),
    craft: () => craftWin.toggle(),
    showStats: () => toggleSheet(),
    showSkills: charWin('skills'),
    showCombat: charWin('styles'),
    showGroup: () => toggleGroup(),
  };

  // Keys the UI owns; returns true when it used the event.
  function key(e) {
    if (chatApi.typing) return true;
    if (e.code === 'Enter') { openChat(); e.preventDefault(); return true; }
    if (e.code === 'Slash') { openChat('/'); e.preventDefault(); return true; }
    // The windows, on whatever keys the keymap gives them.
    if (keyboard && dispatch(keyboard.map, e, windowKeys)) return true;
    // 1 to 0 use the first quickbar's slot, with Shift the second's, with Alt the
    // third's. 1 on an empty first slot falls through to the attack key.
    const ks = keySlot(e);
    if (ks) {
      const r = quickbars.entryAt(ks.bar, ks.slot);
      if (!r && ks.bar === 0 && ks.slot === 0) return false;
      if (e.preventDefault) e.preventDefault(); // Alt+digit must not reach the browser
      if (r && !e.repeat) quickbars.use(r);
      return true;
    }
    return false;
  }

  // The bar, pack and corpse may have arrived before this UI existed.
  if (net.bar.length) net.on.bar(net.bar);
  if (net.inv.items.length) renderInv();
  if (net.corpse) renderLoot(net.corpse);
  if (net.stats) net.on.stats(net.stats);
  if (net.book.lines.length) net.on.book();

  // The compass follows the camera; the viewer gives its heading each frame.
  const setHeading = (deg) => { if (compassWin) compassWin.setHeading(deg); };
  // fxTop is where the row of your effects starts: under the stock summary and
  // clock windows, which are at the right edge, else a fixed place.
  const fxTop = () => {
    let bottom = 144;
    for (const w of [summary, clockWin]) if (w) bottom = Math.max(bottom, Math.ceil(w.el.getBoundingClientRect().bottom) + 8);
    return bottom;
  };
  return { update, setHeading, key, say, castEvent, fxTop, delveEffect, toggleSpells, get typing() { return chatApi.typing; }, renderLoot, togglePack, toggleSheet, toggleGroup };
}
