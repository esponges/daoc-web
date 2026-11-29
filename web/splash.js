// The loading splash: while a character's zone loads (?play=ID), one of the
// install's splash images covers the page with the stock loading text on it.
//
// It lives apart from the viewer. This module installs globalThis.daocLoading
// before viewer.js runs, and the viewer reports its steps to it and says when
// the first frame is drawn. Without the converted pregame data nothing is
// shown and the plain "loading" heading stays as it was.

import { loadUI, buildWindow } from './uiwin.js';

const play = new URLSearchParams(location.search).get('play');

let message = '';
let text = null;     // the loading text, once the overlay is up
let overlay = null;
let closed = false;

const hook = {
  // What it was told, in order, and whether the splash was ever drawn: a record
  // for looking at what happened after the fact.
  history: [],
  shown: false,
  // step says what is being loaded now.
  step(t) {
    message = t;
    hook.history.push(t);
    if (text) text.setText(t);
  },
  // done takes the splash away: the world is drawn, or loading failed.
  done() {
    closed = true;
    hook.history.push('done');
    if (overlay) overlay.remove();
    overlay = null;
  },
};

if (play) {
  globalThis.daocLoading = hook;
  show().catch((e) => console.info('no loading splash:', e.message));
}

async function show() {
  const data = await loadUI('data/ui/pregame/');
  const images = data && data.layout.splash;
  if (!data || !images || !images.length || closed) return;
  const pick = images[Math.floor(Math.random() * images.length)];

  const root = document.createElement('div');
  root.style.cssText = 'position:fixed;inset:0;z-index:1000;background:#000;overflow:hidden';
  const stage = document.createElement('div');
  stage.style.cssText = `position:absolute;width:1024px;height:768px;transform-origin:0 0;background:url("${data.base}${pick}") no-repeat;background-size:1024px 768px`;
  const fit = () => {
    const k = Math.min(innerWidth / 1024, innerHeight / 768);
    stage.style.transform = `scale(${k})`;
    stage.style.left = Math.max(0, (innerWidth - 1024 * k) / 2) + 'px';
    stage.style.top = Math.max(0, (innerHeight - 768 * k) / 2) + 'px';
  };
  addEventListener('resize', fit);
  fit();

  // The art has the game's logo top left and its copyright at the bottom
  // centre: the text goes on a bar along the bottom left.
  const bar = document.createElement('div');
  bar.style.cssText = 'position:absolute;left:0;top:704px;width:1024px;height:64px;background:linear-gradient(transparent,rgba(0,0,0,.75) 45%)';
  const w = buildWindow(document, data, 'Splash');
  Object.assign(w.el.style, { left: '14px', top: '730px', width: '600px', height: '30px' });
  stage.append(bar, w.el);
  root.appendChild(stage);
  if (closed) return;
  document.body.appendChild(root);
  overlay = root;
  hook.shown = true;
  text = w.area('loading_text');
  if (text) text.setText(message || 'Loading');
}
