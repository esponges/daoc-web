// Headless checks of the interface renderer's data handling.
//   node web/uiwin.test.mjs
//
// The window-building code is run against a stand-in document; what it draws
// is looked at in a browser.

import { readFileSync, existsSync } from 'node:fs';
import { UIData, nineSlice, layoutText, place, pngPath, buildWindow, child, num, str, hrCells, tileSpans, hrButton, compassOffset, registerDrawer, missingDrawing, forgetReported, icon, resolveIcon, itemIcon, itemIconNumber, styleIcon, styleIconNumber, spellIconRef } from './uiwin.js';

let failed = 0;
const check = (name, ok, extra = '') => {
  if (!ok) {
    failed++;
    console.log(`FAIL ${name} ${extra}`);
  } else console.log(`ok   ${name}`);
};
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// n builds a tree node: n('X', {A: 1}) or n('X', 'text') or n('X', [children]).
const n = (t, body) => {
  if (Array.isArray(body)) return { t, c: body };
  if (body && typeof body === 'object') return { t, c: Object.entries(body).map(([k, v]) => n(k, v)) };
  return { t, x: String(body) };
};

const layout = {
  skin: 'test',
  sizes: { 'atlantis/a.tga': [256, 256] },
  bitmap: {
    f: { file: 'fonts/f.tga', h: 10, g: [{ c: 65, x: 0, y: 0, w: 6 }, { c: 66, x: 6, y: 0, w: 5 }, { c: 63, x: 11, y: 0, w: 4 }] },
  },
  elements: [
    n('Texture', { Name: 'page1', File: 'atlantis/a.tga' }),
    n('TTFFont', { Name: 'chat_small', File: 'fonts/MyriadPro-Regular.ttf', Height: 10 }),
    n('FullResizeImageTemplate', {
      Name: 'box',
      TopHeight: 4, MiddleHeight: 2, BottomHeight: 4,
      LeftWidth: 3, MiddleWidth: 2, RightWidth: 3,
      Texture: [
        n('TextureName', 'page1'),
        n('TopLeft', { X: 10, Y: 20 }), n('TopMiddle', { X: 13, Y: 20 }), n('TopRight', { X: 15, Y: 20 }),
        n('MiddleLeft', { X: 10, Y: 24 }), n('MiddleMiddle', { X: 13, Y: 24 }), n('MiddleRight', { X: 15, Y: 24 }),
        n('BottomLeft', { X: 10, Y: 26 }), n('BottomMiddle', { X: 13, Y: 26 }), n('BottomRight', { X: 15, Y: 26 }),
      ],
    }),
    n('ImageAreaTemplate', { Name: 'dot', Size: { X: 8, Y: 6 }, TopLeft: { X: 1, Y: 2 }, TextureName: 'page1' }),
    n('ButtonTemplate', {
      Name: 'btn', Size: { X: 14, Y: 14 },
      Texture: [n('TextureName', 'page1'), n('Normal', { X: 0, Y: 43 }), n('Pressed', { X: 14, Y: 43 }), n('NormalHighlit', { X: 0, Y: 43 }), n('PressedHighlit', { X: 28, Y: 43 })],
    }),
    n('HorizontalResizeImageTemplate', { Name: 'red_full', Height: 6, LeftWidth: 0, RepeatWidth: 100, RightWidth: 0, Texture: [n('TextureName', 'page1'), n('Left', { X: 154, Y: 219 }), n('Repeat', { X: 154, Y: 219 }), n('Right', { X: 154, Y: 219 })] }),
    n('HorizontalResizeImageTemplate', { Name: 'red_back', Height: 6, LeftWidth: 0, RepeatWidth: 100, RightWidth: 0, Texture: [n('TextureName', 'page1'), n('Left', { X: 154, Y: 213 }), n('Repeat', { X: 154, Y: 213 }), n('Right', { X: 154, Y: 213 })] }),
    n('StatusBarTemplate', { Name: 'red_status', ForegroundHResizeTemplate: 'red_full', BackgroundHResizeTemplate: 'red_back', Height: 16, ForegroundOffset: { X: 0, Y: 0 } }),
    n('HorizontalResizeImageTemplate', { Name: 'hr_n', Height: 16, LeftWidth: 9, RepeatWidth: 10, RightWidth: 9, Texture: [n('TextureName', 'page1'), n('Left', { X: 0, Y: 223 }), n('Repeat', { X: 12, Y: 223 }), n('Right', { X: 51, Y: 223 })] }),
    n('HorizontalResizeImageTemplate', { Name: 'hr_p', Height: 16, LeftWidth: 9, RepeatWidth: 10, RightWidth: 9, Texture: [n('TextureName', 'page1'), n('Left', { X: 0, Y: 240 }), n('Repeat', { X: 12, Y: 240 }), n('Right', { X: 51, Y: 240 })] }),
    n('HorizontalResizeButtonTemplate', { Name: 'hrb', Height: 16, Font: [n('Name', 'f'), n('ColorNormal', { R: 192, G: 192, B: 192, A: 255 }), n('ColorPressed', { R: 255, G: 192, B: 0, A: 255 }), n('ColorHighlit', { R: 255, G: 255, B: 255, A: 255 }), n('ColorDisabled', { R: 128, G: 128, B: 128, A: 255 })], Normal: 'hr_n', Pressed: 'hr_p', NormalHighlit: 'hr_n', PressedHighlit: 'hr_p', Disabled: 'undefined' }),
    n('WindowTemplate', [
      n('Name', 'bars'), n('WindowId', 'Bars'), n('Width', 160), n('Height', 90),
      n('StatusBarDef', [n('TemplateName', 'red_status'), n('AdapterName', 'hits'), n('Width', 125), n('Position', { X: 26, Y: 31 })]),
      n('ScalarLabelDef', [n('FontName', 'f'), n('Adapter', 'hits'), n('Width', 40), n('Height', 12), n('TextCentered', 'true'), n('Position', { X: 5, Y: 28 })]),
      n('ScalarLabelDef', [n('FontName', 'f'), n('Adapter', 'hits'), n('Width', 40), n('Height', 12), n('Position', { X: 5, Y: 50 })]),
    ]),
    n('WindowTemplate', [
      n('Name', 'win'), n('WindowId', 'Win'), n('Width', 100), n('Height', 60),
      n('FullResizeImageDef', [n('TemplateName', 'box'), n('ControlId', 'bg'), n('Width', 100), n('Height', 60), n('Position', { X: 0, Y: 0 }), n('Alignment', { GrowWidth: 'true', GrowHeight: 'true' })]),
      n('ButtonDef', [n('TemplateName', 'btn'), n('ControlId', 'close'), n('Position', { X: 3, Y: 4 }), n('Alignment', { OffsetRight: 'true' })]),
      n('LabelDef', [n('FontName', 'f'), n('ControlId', 'title'), n('Width', 50), n('Height', 10), n('Position', { X: 5, Y: 5 })]),
    ]),
  ],
};

// A stand-in document: enough surface for the builders. Setting textContent
// to '' clears the children, as in a browser.
const doc = {
  createElement(tag) {
    const e = {
      tag, style: {}, dataset: {}, children: [], listeners: {},
      appendChild(c) { this.children.push(c); return c; },
      append(...cs) { cs.forEach((c) => this.children.push(c)); },
      addEventListener(t, f) { this.listeners[t] = f; },
    };
    let text = '';
    Object.defineProperty(e, 'textContent', { get: () => text, set: (v) => { text = v; if (v === '') e.children = []; } });
    return e;
  },
};

const data = new UIData(layout, 'data/ui/test');

check('base gets a slash', data.base === 'data/ui/test/');
check('texture resolves', eq(data.texture('page1'), { url: 'data/ui/test/atlantis/a.png', w: 256, h: 256 }), JSON.stringify(data.texture('page1')));
check('unknown texture', data.texture('nope') === undefined);
check('png path is lower case', pngPath('Fonts\\MyriadPro.TGA') === 'fonts/myriadpro.png');
check('window by id', data.windows.has('Win'));
check('ttf font by name', data.fonts.get('chat_small').file === 'fonts/myriadpro-regular.ttf');

// Nine-slice: corners keep their size, the middle stretches.
const cells = nineSlice(data.tpl('FullResizeImageTemplate', 'box'), 20, 30);
check('nine cells', cells.length === 9, String(cells.length));
const mid = cells[4];
check('middle stretches', mid.dx === 3 && mid.dy === 4 && mid.dw === 14 && mid.dh === 22, JSON.stringify(mid));
check('middle source', mid.sx === 13 && mid.sy === 24 && mid.sw === 2 && mid.sh === 2);
check('corner keeps size', eq([cells[8].dx, cells[8].dy, cells[8].dw, cells[8].dh], [17, 26, 3, 4]), JSON.stringify(cells[8]));
const tiny = nineSlice(data.tpl('FullResizeImageTemplate', 'box'), 4, 6);
check('smaller than the corners drops the middle', tiny.length < 9 && tiny.every((c) => c.dw > 0 && c.dh > 0));

// Text.
const font = data.bitmapFont('f');
const lay = layoutText(font, 'AB A?x');
check('advances add up', lay.glyphs.length === 4 && lay.glyphs[1].x === 6 && lay.glyphs[2].x === 11 + 3, JSON.stringify(lay.glyphs.map((g) => g.x)));
check('width counts space and unknown', lay.width === 6 + 5 + 3 + 6 + 4 + 4, String(lay.width));
check('no font', data.bitmapFont('missing') === undefined);
const dash = layoutText({ h: 10, glyphs: new Map([[0x97, { c: 0x97, x: 0, y: 0, w: 7 }]]) }, '—');
check('cp1252 mapping', dash.glyphs.length === 1 && dash.width === 7, JSON.stringify(dash));

// Placement.
const win = data.windows.get('Win');
const bg = child(win, 'FullResizeImageDef');
check('grow width and height', eq(place(bg, 140, 90, 100, 60), { x: 0, y: 0, w: 140, h: 90 }));
const close = child(win, 'ButtonDef');
check('offset from the right', place(close, 140, 90, 100, 60).x === 140 - 3 - 0);

// Building.
const w = buildWindow(doc, data, 'Win');
check('window size', w.el.style.width === '100px' && w.el.style.height === '60px');
check('controls by id', 'bg' in w.ctl && 'close' in w.ctl && 'title' in w.ctl);
check('frame has nine cells', w.ctl.bg.children.length === 9, String(w.ctl.bg.children.length));
check('button is sprited', w.ctl.close.style.backgroundImage.includes('a.png'));
w.resize(140, 90);
check('resize rebuilds', w.el.style.width === '140px' && w.ctl.bg.style.width === '140px' && w.ctl.bg.children.length === 9);
check('unknown window throws', (() => { try { buildWindow(doc, data, 'Nope'); } catch { return true; } return false; })());


// Windows are found by WindowId or, when ids repeat or are missing, by Name.
{
  const dup = new UIData({ skin: 't', elements: [
    n('WindowTemplate', [n('Name', 'stats_spells'), n('WindowId', 'c_windowInvalid'), n('Width', 10), n('Height', 10)]),
    n('WindowTemplate', [n('Name', 'stats_combat'), n('WindowId', 'c_windowInvalid'), n('Width', 20), n('Height', 20)]),
    n('WindowTemplate', [n('Name', 'siege'), n('Width', 30), n('Height', 30)]),
  ] }, 'x');
  check('window by name when the id repeats', num(dup.window('stats_combat'), 'Width') === 20 && num(dup.window('stats_spells'), 'Width') === 10);
  check('window by name when it has no id', num(dup.window('siege'), 'Width') === 30);
  check('no such window', dup.window('nope') === undefined);
  check('a window with a repeated id builds by name', buildWindow(doc, dup, 'stats_combat').width === 20);
}

// A control type nobody draws is reported once; the rest of the window still draws.
{
  forgetReported();
  const logged = [];
  const orig = console.warn;
  console.warn = (m) => logged.push(m);
  const odd = new UIData({ skin: 't', elements: [
    n('WindowTemplate', [n('Name', 'odd'), n('WindowId', 'Odd'), n('Width', 50), n('Height', 50),
      n('MysteryDef', [n('ControlId', 'm1')]), n('MysteryDef', [n('ControlId', 'm2')]), n('OtherDef', [n('ControlId', 'o')]),
      n('InvisibleButtonDef', [n('ControlId', 'ok'), n('Width', 5), n('Height', 5), n('Position', { X: 1, Y: 1 })])]),
  ] }, 'x');
  const ow = buildWindow(doc, odd, 'Odd');
  buildWindow(doc, odd, 'Odd');
  console.warn = orig;
  check('each unknown type is reported once', eq(logged, ['uiwin: no drawing for MysteryDef', 'uiwin: no drawing for OtherDef']), JSON.stringify(logged));
  check('the rest of the window still draws', 'ok' in ow.ctl && !('m1' in ow.ctl));
  check('the settings of a window are not reported', !logged.some((m) => /Width|Name|WindowId/.test(m)));
  // A drawer can be registered for a type.
  registerDrawer('MysteryDef', (env, c, r) => { const e = env.doc.createElement('div'); e.style.left = r.x + 'px'; return e; });
  check('a registered drawer takes over', 'm1' in buildWindow(doc, odd, 'Odd').ctl);
  forgetReported();
  check('missingDrawing returns what has been reported', missingDrawing('X', () => {}).has('X'));
  forgetReported();
}

// A window built with onClose has a close button in its corner that calls it.
{
  let closed = 0;
  const cw2 = buildWindow(doc, data, 'Win', { onClose: () => closed++ });
  const cb = cw2.el.children[cw2.el.children.length - 1];
  check('the close button is the last thing drawn', cb.title === 'Close' && cb.style.left === '86px', cb.style.left);
  cb.listeners.pointerenter(); cb.listeners.pointerdown(); cb.listeners.pointerup();
  check('pressing it closes the window', closed === 1);
  cw2.resize(140, 90);
  check('and it follows the corner when the window grows', cw2.el.children[cw2.el.children.length - 1].style.left === '126px');
  check('no onClose, no button', buildWindow(doc, data, 'Win').el.children.every((x) => x.title !== 'Close'));
}

// Bars and labels bound to adapters.
const bw = buildWindow(doc, data, 'Bars');
check('adapter known', bw.has('hits') && !bw.has('nope'));
bw.setBar('hits', 0.5);
const barEl = bw.el.children[0];
check('bar clips to the fraction', barEl.children[1].style.width === '62.5px', barEl.children[1].style.width);
check('bar back is full width', barEl.children[0].style.width === '125px');
bw.setBar('hits', 7);
check('bar clamps above one', barEl.children[1].style.width === '125px');
bw.setBar('hits', NaN);
check('bar treats NaN as empty', barEl.children[1].style.width === '0px');
bw.setText('hits', 42);
check('every label on the adapter updates', bw.el.children[1].children.length === 1 && bw.el.children[2].children.length === 1, bw.el.children.map((c) => c.children.length).join());
// A colour paints the text; an empty one goes back to the label's own colour
// (the attributes window's green and red for what spells change).
const glyphColour = () => bw.el.children[1].children[0].children[0].style.backgroundColor;
bw.setText('hits', 'A', 'rgb(0,255,0)');
check('a colour paints the label', glyphColour() === 'rgb(0,255,0)', glyphColour());
bw.setText('hits', 'A', '');
check('an empty colour restores the template colour', glyphColour() === 'rgb(255,255,255)', glyphColour());
bw.setText('hits', '');
check('empty text clears', bw.el.children[1].children.length === 0);
bw.resize(180, 90);
check('adapters survive a resize', bw.has('hits'));
bw.setText('nope', 'x');

// Status bars.
const bubbles = tileSpans(90, 9);
check('status bar: a short segment repeats', bubbles.length === 10 && bubbles[9].dx === 81 && bubbles.every((t) => t.dw === 9 && t.sw === 9));
check('status bar: the last repeat is cut short', tileSpans(50, 22).map((t) => t.sw).join() === '22,22,6');
check('status bar: a long segment is one span', tileSpans(90, 100).length === 1 && tileSpans(90, 100)[0].sw === 100);

// Stretchable buttons.
const hr = hrCells(data.tpl('HorizontalResizeImageTemplate', 'hr_n'), 120);
check('hr cells: ends and middle', hr.h === 16 && hr.cells.length === 3 && hr.cells[1].dx === 9 && hr.cells[1].dw === 102 && hr.cells[2].dx === 111, JSON.stringify(hr.cells.map((c) => [c.dx, c.dw])));
check('hr cells: too narrow drops the right end', hrCells(data.tpl('HorizontalResizeImageTemplate', 'hr_n'), 12).cells.length === 1);
let hrClicks = 0;
const hb = hrButton(doc, data, 'hrb', 'AB', 120, () => hrClicks++);
check('hr button size', hb.el.style.width === '120px' && hb.el.style.height === '16px');
check('hr button draws a label', hb.el.children[5].children.length === 1, String(hb.el.children[5].children.length));
hb.el.listeners.pointerenter(); hb.el.listeners.pointerdown(); hb.el.listeners.pointerup();
check('hr button clicks once', hrClicks === 1);
hb.disable();
hb.el.listeners.pointerdown(); hb.el.listeners.pointerup();
check('disabled hr button does not click', hrClicks === 1);
check('missing state falls back to normal', hb.el.children[4].children.length === 3);

// The compass: north is 32 pixels into a 512-pixel strip, east is 128 further on.
// At scale 1 and a window 128 wide, heading h puts strip pixel 32 + h * 512/360 in the middle.
check('compass north centred', compassOffset(0, 128, 512, 32, 1) === ((32 - 64) % 512 + 512) % 512, String(compassOffset(0, 128, 512, 32, 1)));
check('compass east centred', compassOffset(90, 128, 512, 32, 1) === 160 - 64);
check('compass wraps a full turn', compassOffset(360, 128, 512, 32, 1) === compassOffset(0, 128, 512, 32, 1));
check('compass negative heading', compassOffset(-90, 128, 512, 32, 1) === compassOffset(270, 128, 512, 32, 1));
check('compass scales', compassOffset(90, 128, 512, 32, 2) === 320 - 64);
check('compass stays in one turn', [0, 45, 135, 200, 359].every((d) => { const o = compassOffset(d, 128, 512, 32, 1); return o >= 0 && o < 512; }));

// Button states.
let clicks = 0;
const b = buildWindow(doc, data, 'Win', { onClick: () => clicks++ }).ctl.close;
b.listeners.pointerenter(); b.listeners.pointerdown();
check('pressed look', b.style.backgroundPosition === '-28px -43px', b.style.backgroundPosition);
b.listeners.pointerup();
check('click reported once', clicks === 1);
b.listeners.pointerdown(); b.listeners.pointerleave(); b.listeners.pointerup();
check('release off the button is no click', clicks === 1);

// The pregame's pictures and held buttons.
const pdata = new UIData({
  skin: 'pre',
  sizes: { 'pregame.mpk/shot.tga': [100, 40], 'atlantis/a.tga': [256, 256] },
  bitmap: layout.bitmap,
  elements: [
    n('Texture', { Name: 'page1', File: 'atlantis/a.tga' }),
    n('Canvas', { Name: 'shot_canvas', File: 'pregame.mpk/shot.tga' }),
    n('ButtonTemplate', { Name: 'radio', Size: { X: 20, Y: 20 }, Font: [n('Name', 'f'), n('ColorPressed', { R: 255, G: 192, B: 0, A: 255 })], Texture: [n('TextureName', 'page1'), n('Normal', { X: 0, Y: 0 }), n('Pressed', { X: 20, Y: 0 }), n('PressedHighlit', { X: 20, Y: 0 })] }),
    n('WindowTemplate', [
      n('Name', 'pre'), n('WindowId', 'Pre'), n('Width', 300), n('Height', 120),
      n('StaticFileImageDef', [n('ControlId', 1000), n('Canvasname', 'shot_canvas'), n('Position', { X: -1, Y: 0 })]),
      n('StaticFileImageDef', [n('ControlId', 1001), n('Canvasname', 'missing_canvas'), n('Position', { X: 0, Y: 0 })]),
      n('ButtonDef', [n('TemplateName', 'radio'), n('ControlId', 1030), n('Position', { X: 5, Y: 5 })]),
    ]),
  ],
}, 'data/ui/pregame');
check('canvas resolves', eq(pdata.canvas('shot_canvas'), { url: 'data/ui/pregame/pregame.mpk/shot.png', w: 100, h: 40 }), JSON.stringify(pdata.canvas('shot_canvas')));
const pw = buildWindow(doc, pdata, 'Pre', {});
check('canvas is centred by an X of -1', pw.ctl['1000'].style.left === '100px' && pw.ctl['1000'].style.width === '100px', pw.ctl['1000'].style.left);
check('canvas is the background image', pw.ctl['1000'].style.backgroundImage.includes('shot.png'));
check('an undefined canvas is skipped', !('1001' in pw.ctl));
pw.setPressed('1030');
pw.ctl['1030'].listeners.pointerenter();
check('setPressed holds the pressed look', pw.ctl['1030'].style.backgroundPosition === '-20px 0px', pw.ctl['1030'].style.backgroundPosition);
pw.setPressed('1030', false);
pw.ctl['1030'].listeners.pointerleave();
check('and lets go', pw.ctl['1030'].style.backgroundPosition === '0px 0px', pw.ctl['1030'].style.backgroundPosition);
const centred = n('LabelDef', [n('Position', { X: 854, Y: 5 }), n('Width', 100), n('Height', 10), n('Alignment', [n('CenterHorizontally', 'true')])]);
check('a skin centres a CenterHorizontally control', place(centred, 1024, 768, 1024, 768).x === 1316);
check('the pregame keeps its own place', place(centred, 1024, 768, 1024, 768, false).x === 854);
check('which is which comes from the layout', new UIData({ skin: 'pregame', elements: [] }, '').centres === false && new UIData({ skin: 'atlantis', elements: [] }, '').centres === true);

// The real converted chat window, when the converter has been run.
const real = 'web/data/ui/atlantis/layout.json';
if (existsSync(real)) {
  const rd = new UIData(JSON.parse(readFileSync(real, 'utf8')), 'data/ui/atlantis/');
  const chat = rd.windows.get('Chat');
  check('real chat window', chat && num(chat, 'Width') === 350 && num(chat, 'Height') === 200);
  const cw = buildWindow(doc, rd, 'Chat');
  check('real chat controls', '1000' in cw.ctl && '1002' in cw.ctl, Object.keys(cw.ctl).join());
  check('real chat frame drawn', cw.ctl['1000'].children.length === 9, String(cw.ctl['1000'].children.length));
  check('real bitmap fonts', rd.bitmapFont('arial11') && rd.bitmapFont('arial11').glyphs.size >= 223);
  check('real icon sheets', rd.layout.icons.length === 19);
} else console.log('skip real layout (run go run ./cmd/uiconv)');

// The real converted pregame, when the converter has been run.
const realPre = 'web/data/ui/pregame/layout.json';
if (existsSync(realPre)) {
  const pd = new UIData(JSON.parse(readFileSync(realPre, 'utf8')), 'data/ui/pregame/');
  for (const id of ['Splash', 'CharacterSelection', 'CharacterCreation', 'CharacterCustomizeStats', 'CharacterLocation', 'DeleteConfirm']) {
    check('real pregame window ' + id, (() => { try { return buildWindow(doc, pd, id).el.children.length > 0; } catch { return false; } })());
  }
  const sel = buildWindow(doc, pd, 'CharacterSelection', { labels: true });
  check('real selection canvas', sel.ctl['1001'] && sel.ctl['1001'].style.width === '1024px' && sel.ctl['1001'].style.height === '768px', sel.ctl['1001'] && sel.ctl['1001'].style.width);
  check('real selection has ten radio slots', [1030, 1031, 1032, 1033, 1034, 1035, 1036, 1037, 1038, 1039].every((i) => String(i) in sel.ctl), Object.keys(sel.ctl).join());
  const cre = buildWindow(doc, pd, 'CharacterCreation', { labels: true });
  check('real creation has its name box and descriptions', !!cre.edit('name_edit') && !!cre.area('race_desc_text') && !!cre.area('class_desc_text'));
} else console.log('skip real pregame layout (run go run ./cmd/uiconv)');

// Icons: a number the server sends goes through the install's tables (made-up
// numbers here) to a picture, a border and badges; without the tables, or for
// a number they do not know, the picture chosen by kind is drawn.
{
  const lay = {
    skin: 'atlantis', elements: [], icons: [{ kind: 'wpn', first: 900, file: 'icons/wpn_900.png' }, { kind: 'cbt', first: 500, file: 'icons/cbt_500.png' }, { kind: 'itm', first: 1200, file: 'icons/itm_1200.png' }],
    iconMap: { obj: { 7: 20 }, style: { 3: 30 }, spell: { 5: 40 }, icon: { 20: [905, -1], 30: [512, -1, 1, -1, -1, -1, -1, 6], 40: [550, 2] } },
    iconParts: { border: 'icons/brdr_0.png', badges: 'icons/wgsm_0.png' },
  };
  const d = new UIData(lay, 'u/');
  check('an item model reaches its picture', eq(resolveIcon(d, itemIcon({ m: 7, ot: 11 })), { n: 905, border: -1, badges: [] }));
  check('an unknown model falls back to the picture by kind', resolveIcon(d, itemIcon({ m: 8, ot: 11 })).n === itemIconNumber({ ot: 11 }));
  check('an item without a model is drawn by kind', itemIcon({ ot: 11 }) === itemIconNumber({ ot: 11 }));
  check('a style reaches its picture and badges', eq(resolveIcon(d, styleIcon({ icon: 3, spec: 'Axe' })), { n: 512, border: -1, badges: [1, -1, -1, -1, -1, 6] }));
  check('a spell reaches its picture and border', eq(resolveIcon(d, spellIconRef(5, 24)), { n: 550, border: 2, badges: [] }));
  check('a spell without an icon number keeps its kind', spellIconRef(0, 24) === 24);
  check('without the tables a style is drawn by its line', resolveIcon(new UIData({ ...lay, iconMap: undefined }, 'u/'), styleIcon({ icon: 3, spec: 'Axe' })).n === styleIconNumber('Axe'));
  const st = icon(doc, d, styleIcon({ icon: 3, spec: 'Axe' }));
  check('the badges are drawn at their places', st.children.length === 2 && st.children[0].style.left === '0px' && st.children[1].style.top === '22px' && st.children[1].style.backgroundPosition === '-60px 0px', JSON.stringify(st.children.map((c) => c.style)));
  const sp = icon(doc, d, spellIconRef(5, 24));
  check('the border is drawn over the picture', sp.children.length === 1 && sp.children[0].style.backgroundPosition === '-64px 0px' && sp.style.backgroundPosition === '0px -160px', sp.style.backgroundPosition);
}

console.log(failed ? `${failed} FAILED` : 'all passed');
process.exit(failed ? 1 : 0);
