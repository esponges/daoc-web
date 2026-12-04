// The quest window: the journal of your quests and the current step of each,
// the offer an NPC makes you, and the choice of reward a finished quest gives.
// A plain panel drawn from the server's `quests`, `questoffer` and
// `questreward` messages (docs/protocol.md); the pure parts are here for node.

// questView is the journal's content from a `quests` message.
export function questView(m) {
  if (!m) return { rows: [], done: [] };
  return {
    rows: (m.active || []).map((q) => ({
      id: q.id, title: q.nm,
      text: q.text + (q.need > 1 ? ' (' + (q.have || 0) + ' of ' + q.need + ')' : ''),
    })),
    done: m.done || [],
  };
}

// offerProse is the offer's text with a phrase to click: the one the quest
// marks in [brackets], or a closing question when it marks none.
export function offerProse(text) {
  const t = String(text ?? '');
  return /\[[^\]]+\]/.test(t) ? t : (t ? t + '\n\n' : '') + 'Will you [help]?';
}

// offerView is the prompt for a `questoffer`.
export function offerView(m) {
  return { id: m.id, head: m.nm + ' - ' + m.npc, text: m.text, reward: m.reward ? 'Reward: ' + m.reward : '' };
}

const el = (doc, tag, cls, text) => {
  const e = doc.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

// createQuests builds the window, hidden.
//   onOp(op, id, n)   a quest request: "accept", "decline", "abandon", "choose" or "journal"
// offer(m) shows an offer here only when there is no stock talk window.
export function createQuests(doc, { onOp, mover } = {}) {
  const root = el(doc, 'div', 'panel quests');
  Object.assign(root.style, { position: 'fixed', left: '50%', top: '110px', marginLeft: '-210px', width: '420px', zIndex: 16, display: 'none' });
  if (mover && mover.makeMovable) mover.makeMovable(root, 'quests');
  const title = el(doc, 'h2', '', 'Quests');
  const offer = el(doc, 'div');
  const list = el(doc, 'div', 'items');
  Object.assign(list.style, { maxHeight: '220px', overflowY: 'auto' });
  const done = el(doc, 'div', 'dim');
  const reward = el(doc, 'div');
  let open = false, offered = '';
  const hide = () => { open = false; root.style.display = 'none'; };
  const close = el(doc, 'button', 'close', 'Close');
  close.addEventListener('click', () => {
    if (offered) onOp && onOp('decline', offered);
    clearOffer();
    reward.replaceChildren(); // the journal offers it again
    hide();
  });
  const clearOffer = () => { offered = ''; offer.replaceChildren(); };
  root.append(title, offer, reward, list, done, close);
  const show = () => { open = true; root.style.display = 'block'; };
  const btn = (label, fn) => { const b = el(doc, 'button', '', label); b.addEventListener('click', fn); return b; };
  return {
    el: root,
    get isOpen() { return open; },
    set(m) {
      const v = questView(m);
      list.replaceChildren(...(v.rows.length ? v.rows.map((r) => {
        const d = el(doc, 'div', 'row');
        d.append(el(doc, 'b', '', r.title), el(doc, 'div', '', r.text), btn('Abandon', () => onOp && onOp('abandon', r.id)));
        return d;
      }) : [el(doc, 'div', 'dim', 'No quests.')]));
      done.textContent = v.done.length ? 'Done: ' + v.done.join(', ') : '';
    },
    offer(m) {
      const v = offerView(m);
      const accept = () => { clearOffer(); onOp && onOp('accept', v.id); };
      const prose = el(doc, 'div');
      prose.style.whiteSpace = 'pre-wrap';
      for (const [i, part] of offerProse(v.text).split(/\[([^\]]+)\]/).entries()) {
        const s = el(doc, 'span', i % 2 ? 'hot' : '', part);
        if (i % 2) { Object.assign(s.style, { color: '#ffd76a', textDecoration: 'underline', cursor: 'pointer' }); s.addEventListener('click', accept); }
        prose.appendChild(s);
      }
      offered = v.id;
      offer.replaceChildren(el(doc, 'b', '', v.head), prose, el(doc, 'div', 'dim', v.reward),
        btn('Accept', accept),
        btn('Decline', () => { clearOffer(); onOp && onOp('decline', v.id); }));
      show();
    },
    // closeOffer drops an offer the server withdrew, and the window with it
    // when the offer was why it was open.
    closeOffer() {
      if (!offered) return;
      clearOffer();
      if (!reward.firstChild) hide();
    },
    reward(m) {
      reward.replaceChildren(el(doc, 'b', '', 'Choose your reward for ' + m.nm),
        ...(m.choose || []).map((c) => btn(c.nm, () => { reward.replaceChildren(); onOp && onOp('choose', m.id, c.n); })));
      show();
    },
    toggle() { open = !open; root.style.display = open ? 'block' : 'none'; if (open) onOp && onOp('journal'); },
  };
}
