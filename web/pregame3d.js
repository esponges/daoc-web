// The figure on the character selection screen: the selected character, in
// their race's base model and their gear, turning slowly over the backdrop.
// It is the viewer's own drawing (remote.js) fed one made-up entity, so what is
// drawn here is what other players see in the world.

import { createRemote } from './remote.js';
import { helpers, perspective, lookAt, mul } from './glutil.js';

const FOV = 28 * Math.PI / 180;
const ID = 1;

// create sets up the figure on a canvas. It rejects when WebGL2 is missing,
// and the caller carries on without a figure.
export async function create(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true });
  if (!gl) throw new Error('no WebGL2');
  const remote = createRemote(gl, helpers);
  const ents = new Map();
  let shown = null; // the character asked for
  let raf = 0, t0 = 0, last = 0;
  const home = { turn: 0, zoom: 1, lift: 0 };
  let cam = { ...home };

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000 || 0.016);
    last = now;
    const e = ents.get(ID);
    // The race table and the model load a little after the character is
    // chosen; sync keeps trying until the view has a model.
    remote.sync({ ents });
    const v = remote.views.get(ID);
    gl.viewport(-130, 0, canvas.width, canvas.height); // a little left of centre, clear of the slot list
    gl.clearColor(0, 0, 0, 0);
    gl.clearDepth(1);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!v || !v.anim || !e) return;
    e.yaw = Math.PI + cam.turn + 0.6 * Math.sin((now - t0) / 2500); // faces the camera, swaying
    remote.update(dt);
    const h = v.type.ch.height * v.scale;
    // The frame hides the top and bottom of the stage, leaving about 610 of
    // its 768 pixels; the figure is drawn about 55% of the stage's height.
    const dist = h / (2 * Math.tan(FOV / 2) * 0.55) / cam.zoom;
    const eye = [0, h * (0.55 + cam.lift), dist], target = [0, h * (0.48 + cam.lift), 0];
    const view = lookAt(eye, target);
    const proj = perspective(FOV, canvas.width / canvas.height, 10, dist * 6);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    remote.draw({ camPos: eye, viewProj: mul(proj, view), fogColor: [0, 0, 0], fogStart: 1e9, fogEnd: 2e9, light: null });
  }

  function stop() {
    if (!raf) return;
    cancelAnimationFrame(raf);
    raf = 0;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }

  return {
    // show draws a character from the account list, or nothing for null.
    show(c) {
      ents.clear();
      remote.views.clear();
      if (!c || !shown || c.race !== shown.race || !!c.female !== !!shown.female) cam = { ...home };
      shown = c;
      if (!c) return stop();
      ents.set(ID, { id: ID, k: 'p', x: 0, y: 0, z: 0, yaw: Math.PI, speed: 0, scale: 1, name: c.name, level: c.level,
        state: 'idle', race: c.race, female: !!c.female, face: c.face || 0, hair: c.hair || 0, char: c.arch, eq: c.eq || [] });
      if (!raf) {
        t0 = performance.now();
        raf = requestAnimationFrame(frame);
      }
    },
    // camera turns the figure, zooms or moves the view up and down.
    camera(what, by) {
      if (what === 'zoom') cam.zoom = Math.min(4, Math.max(0.8, cam.zoom * by));
      else if (what === 'lift') cam.lift = Math.min(0.45, Math.max(-0.35, cam.lift + by));
      else cam.turn += by;
    },
    resetCamera() { cam = { ...home }; },
    get shown() { return shown; },
    get ready() { const v = remote.views.get(ID); return !!(v && v.anim); },
  };
}
