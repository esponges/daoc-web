// The Interact window: what an NPC says, in the stock Interact window (a title
// and a scrolling text area), with a button or two for what can be done about
// it: a trainer's greeting, a healer's offer, and a quest offered in the NPC's
// own words with the phrase that accepts it highlighted.

import { buildWindow, button } from './uiwin.js';
import { healerText } from './sheet.js';
import { offerProse } from './quest.js';

// healerTalk is the Interact content for a healer's offer: the title, the text
// and the one thing that can be accepted.
export function healerTalk(h, formatMoney = String) {
  return { title: h.nm, text: healerText(h, formatMoney), accept: 'ACCEPT' };
}

// composeTalk is the window's content from what the NPC is saying (base:
// {title, text, accept}) and what quest they offer (a `questoffer`), either of
// which may be absent. Null when there is neither.
export function composeTalk(base, offer) {
  if (!base && !offer) return null;
  const parts = [];
  if (base?.text) parts.push(base.text);
  if (offer) {
    parts.push(offerProse(offer.text));
    if (offer.reward) parts.push('Reward: ' + offer.reward);
  }
  return { title: base?.title || offer.npc, text: parts.join('\n\n'), accept: base?.accept || '', quest: offer?.id || '' };
}

// Where the buttons go: below the text area, which is grown to leave room.
const WIN = { w: 384, h: 350 };
const BTN_Y = 322;

// createStockTalk builds the window, hidden.
//   show({title, text, accept, npc, kind})  what an NPC says
//   offer(questoffer)                       a quest, added to what that NPC says
//   clear(kind), clearOffer()               the server withdrew one of the two
//   hide()                                  the player closed the window
// onAccept(npc) is the button, onQuest(id) the highlighted phrase, onDecline(id)
// closing on a quest not taken.
export function createStockTalk(doc, data, { onAccept, onQuest, onDecline, mover } = {}) {
  const win = buildWindow(doc, data, 'interact', { onClose: () => api.hide() });
  win.resize(WIN.w, WIN.h);
  Object.assign(win.el.style, { position: 'fixed', left: '50%', top: '120px', marginLeft: '-192px', zIndex: 15, display: 'none' });
  mover?.makeMovable(win.el, 'interact');
  let open = false, base = null, quest = null;
  const draw = () => {
    const v = composeTalk(base, quest);
    if (!v) {
      open = false;
      win.el.style.display = 'none';
      return;
    }
    open = true;
    win.setText('interact_title', v.title || '');
    const area = win.area('1000');
    if (area) area.setText(v.text, v.quest ? { onHot: () => { api.clearOffer(); onQuest?.(v.quest); } } : {});
    if (accept) accept.style.display = v.accept ? '' : 'none'; // a greeting has nothing to accept
    win.el.style.display = 'block';
    mover?.restore('interact');
  };
  const api = {
    el: win.el,
    get isOpen() { return open; },
    get hasOffer() { return !!quest; },
    show(v) {
      base = v;
      if (quest && quest.nid !== v.npc) quest = null; // someone else is talking now
      draw();
      return v;
    },
    offer(m) {
      if (base && base.npc !== m.nid) base = null;
      quest = m;
      draw();
    },
    clear(kind) {
      if (base?.kind !== kind) return;
      base = null;
      draw();
    },
    clearOffer() {
      if (!quest) return;
      quest = null;
      draw();
    },
    hide() {
      const declined = quest;
      base = quest = null;
      draw();
      if (declined) onDecline?.(declined.id);
    },
  };
  // The window has no buttons of its own: ACCEPT does the offer, CLOSE walks away.
  const put = (label, x, fn) => {
    const b = button(doc, data, 'button_large', x, BTN_Y, fn, label);
    win.el.appendChild(b);
    return b;
  };
  const accept = put('ACCEPT', 120, () => { const b = base; if (!b) return; onAccept?.(b.npc); api.clear(b.kind); });
  put('CLOSE', 200, () => api.hide());
  return api;
}
