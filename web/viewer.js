// Minimal WebGL2 viewer for a converted DAoC zone.
//
// Deliberately dependency-free: the point of this spike is to prove the
// extract -> convert -> render pipeline works, so it should not be able to
// fail because a CDN is unreachable.
//
// Coordinate mapping: DAoC is Z-up with the zone spanning 0..65536 on X and Y.
// Here that becomes a Y-up scene: world X -> GL x, world Y -> GL z, height -> GL y.

import { createCharacter, modelMatrix } from './character.js';
import { createProps } from './props.js';
import { createNPCs, bodyRadius, pickNPC } from './npc.js';
import { createRing } from './ring.js';
import { pickGround } from './groundtarget.js';
import { createCombat } from './combat.js';
import { Animator } from './animator.js';
import { LIGHT_GLSL, LIGHT_UNIFORMS, bindLight, createShadows, setSkyLight, setInteriorLight, setPointLights, SUN_DIR } from './lighting.js';
import { createSky } from './sky.js';
import { gameSeconds, nightness, nightLook, createDarken } from './daynight.js';
import { createGrass } from './grass.js';
import { createParticles } from './particles.js';
import { createSpellFx, createDirector, bonePoint } from './spellfx.js';
import { loadInterior } from './interior.js';
import { NetClient } from './net.js';
import { loadOutdoorCollision, withFloors } from './collision.js';
import { createRemote, eventAnim, postureFor, combatStance } from './remote.js';
import { candidates, skinFor } from './race.js';
import { createUI, conColor, money } from './ui.js';
import { buildPicture } from './mapwin.js';
import { ownCastLine } from './spells.js';
import { eventLine, conColour } from './sheet.js';
import { effectRows, effectIcon, effectChangeLines, spellLine, castLine, petLine, petNames } from './effects.js';
import { loadUI, registerFonts, icon, spellIconRef } from './uiwin.js';
import { DELVE_HINT } from './delve.js';
import { torchStrength, torchLights, nearestLights, savedTorch, saveTorch } from './torch.js';
import { load as loadKeymap, loadPresets, dispatch, pressed, heldActionOf, moveAxes, runLockAfter, releaseOnModifier, bindingName } from './keymap.js';

// The game's typeface for page text (the zone picker, names over heads), when
// the interface has been converted; the offline viewer has no stock windows
// but takes the type all the same.
fetch('data/ui/atlantis/fonts/myriadpro-regular.ttf', { method: 'HEAD' })
  .then((r) => { if (r.ok) document.body.classList.add('stock'); })
  .catch(() => {});

// ?play=ID joins the game server as that character; without it the viewer
// runs alone, as it always has. In network mode the server decides the zone,
// where everything stands and every fight; this page predicts the player's
// own movement and draws what the server reports.
const PLAY = (new URLSearchParams(location.search).get('play') || '').replace(/\D/g, '');

// Which converted zone: ?zone=9 opens data/zone009, as worldconv writes it.
// Vale of Mularn, zone 100, is the default and the only one with NPCs.
const ZONE_ARG = new URLSearchParams(location.search).get('zone');
const ZONE_NUM = ZONE_ARG && /^\d+$/.test(ZONE_ARG) ? Number(ZONE_ARG) : 100;
const ZONE = 'data/zone' + String(ZONE_NUM).padStart(3, '0');

// Which converted character to load. ?char=norseman switches back without a
// rebuild; each one carries its own animations, so the clips follow the model.
const CHARACTER = 'data/char/' +
  (new URLSearchParams(location.search).get('char') || 'troll-warrior')
    .replace(/[^a-zA-Z0-9_-]/g, '');

// DAoC's own movement rates, in world units per second. A zone is 65536 units
// across and the Norseman model is 71.8 tall, which puts a unit at roughly an
// inch and makes these numbers read as sensible human speeds.
const WALK = 85;
const RUN = 191;
const SPRINT = 420;

// Ground distance covered by one complete two-step gait cycle. Taken from the
// model's leg length so the feet keep pace with the ground instead of skating.
const STRIDE = 105;

// How long a change of gait takes to cross-fade. Long enough that the switch
// is not a snap, short enough that the character still feels responsive to the
// key that caused it; a stride is about a second, so this is a fifth of one.
const FADE = 0.18;

// Clips that are stride cycles, and so can hand their phase to one another.
const LOCOMOTION = new Set(['walk', 'run', 'back', 'strafeL', 'strafeR']);

// Clips the game plays for stepping backward and sideways. They are walks,
// shared by every player race, so their pace is read off their own feet.
const STEPS = ['back', 'strafeL', 'strafeR'];

// Vertical field of view, shared by the projection and click-picking.
const FOV = Math.PI / 3;

// How fast A and D turn the character, in radians per second: half a turn
// in a little over a second.
const TURN = 2.8;

// How fast a camera swung away by a right-drag eases back behind the
// character once it moves, per second.
const CAM_RETURN = 3;

// Ground detail is painted out to DETAIL_NEAR and fades into the colour
// atlas by DETAIL_FAR, in world units. Beyond that the layers would only
// shimmer, and the atlas is what they average to anyway.
const DETAIL_NEAR = 4000;
const DETAIL_FAR = 9000;

// The player's hit points. A grey wolf takes a third of them in a fair fight.
const PLAYER_HP = 220;

const $ = (id) => document.getElementById(id);

// The loading splash (splash.js), when the page has one: told what is loading
// and when the first frame is drawn. Otherwise there is nothing to tell.
const loading = globalThis.daocLoading || { step() {}, done() {} };

function fail(msg) {
  loading.done();
  const el = $('err');
  el.textContent = 'viewer error\n\n' + msg;
  el.style.display = 'grid';
  console.error(msg);
}

// ---------------------------------------------------------------- mat4 helpers

function perspective(fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ]);
}

function lookAt(eye, center, up) {
  let zx = eye[0] - center[0], zy = eye[1] - center[1], zz = eye[2] - center[2];
  let zl = Math.hypot(zx, zy, zz) || 1;
  zx /= zl; zy /= zl; zz /= zl;
  let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
  let xl = Math.hypot(xx, xy, xz) || 1;
  xx /= xl; xy /= xl; xz /= xl;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  return new Float32Array([
    xx, yx, zx, 0,
    xy, yy, zy, 0,
    xz, yz, zz, 0,
    -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
    -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
    -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
    1,
  ]);
}

function mul(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
  }
  return o;
}

// --------------------------------------------------------------- gl boilerplate

function compile(gl, type, src, label) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(label + ' failed to compile:\n' + gl.getShaderInfoLog(s));
  }
  return s;
}

function program(gl, vsSrc, fsSrc, label) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vsSrc, label + ' vertex shader'));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fsSrc, label + ' fragment shader'));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(label + ' failed to link:\n' + gl.getProgramInfoLog(p));
  }
  return p;
}

// ------------------------------------------------------------------- shaders

const TERRAIN_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec2 aUV;
uniform mat4 uViewProj;
uniform vec3 uCamPos;
out vec3 vNormal;
out vec2 vUV;
out vec2 vWorld;
out vec3 vPos;
out float vDist;
void main() {
  vNormal = aNormal;
  vUV = aUV;
  vWorld = aPos.xz;
  vPos = aPos;
  vDist = length(aPos - uCamPos);
  gl_Position = uViewProj * vec4(aPos, 1.0);
}
`;

const TERRAIN_FS = `#version 300 es
precision highp float;
in vec3 vNormal;
in vec2 vUV;
in vec2 vWorld;
in vec3 vPos;
in float vDist;
uniform sampler2D uAtlas;
${LIGHT_GLSL}
// Ground detail (see zoneconv/splat.go): the layer textures, the masks that
// say where each lies, and per sector which layer each slot paints and how
// often it repeats across the zone.
uniform mediump sampler2DArray uLayers;
uniform mediump sampler2DArray uMasks;
uniform highp sampler2D uSlots;
uniform float uSectors;
uniform float uZone;
uniform float uMaskPx;
uniform float uDetail; // 0 when the zone has no detail layers
uniform float uBlend; // 1 where layers average by their mask weights
uniform vec2 uDetailFade; // distance over which detail gives way to the atlas
uniform vec3 uFogColor;
uniform float uFogStart;
uniform float uFogEnd;
uniform float uWireframe;
out vec4 outColor;
vec3 detail() {
  vec2 zuv = vWorld / uZone;
  vec2 sec = clamp(floor(zuv * uSectors), 0.0, uSectors - 1.0);
  // Mask texels stay inside their own sector: the neighbour's channels
  // belong to different layers.
  float h = 0.5 / uMaskPx;
  vec2 muv = (sec + clamp(zuv * uSectors - sec, h, 1.0 - h)) / uSectors;
  int row = int(sec.y * uSectors + sec.x);
  vec3 c = vec3(0.0);
  vec4 m = vec4(0.0);
  float wsum = 0.0;
  for (int i = 0; i < 12; i++) {
    vec2 s = texelFetch(uSlots, ivec2(i, row), 0).rg;
    if (s.x < 0.0) break;
    if (i % 3 == 0) m = texture(uMasks, vec3(muv, float(i / 3)));
    // Painted, the first layer is laid solid and each later one over the
    // stack by its mask. Averaged, every layer counts by its mask, the first
    // included (see internal/ground), which never quite drops to nothing so
    // a texel no mask covers shows the first layer.
    float w = i == 0 ? mix(1.0, max(m.r, 0.001), uBlend) : m[i % 3];
    if (w <= 0.0) continue;
    // Repeats are counted across the zone, so the grass tiles every 256
    // units wherever it is painted.
    vec3 l = texture(uLayers, vec3(zuv * s.y, s.x)).rgb;
    c = mix(mix(c, l, w), c + l * w, uBlend);
    wsum += w;
  }
  // Kept branch-free: the D3D shader compiler behind ANGLE hung the page on
  // a version of this loop that branched on the blend rule.
  return c / mix(1.0, wsum, uBlend);
}

void main() {
  vec3 base = texture(uAtlas, vUV).rgb;
  if (uDetail > 0.5) {
    float far = smoothstep(uDetailFade.x, uDetailFade.y, vDist);
    if (far < 1.0) base = mix(detail(), base, far);
  }
  if (uWireframe > 0.5) base = vec3(0.55, 0.62, 0.70);
  vec3 n = normalize(vNormal);
  vec3 lit = base * lightAt(n, vPos, false);
  float fog = clamp((vDist - uFogStart) / max(uFogEnd - uFogStart, 1.0), 0.0, 1.0);
  outColor = vec4(mix(lit, uFogColor, fog), 1.0);
}
`;

const WATER_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
uniform mat4 uViewProj;
uniform vec3 uCamPos;
out float vDist;
out vec2 vXZ;
void main() {
  vDist = length(aPos - uCamPos);
  vXZ = aPos.xz;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}
`;

const WATER_FS = `#version 300 es
precision highp float;
in float vDist;
in vec2 vXZ;
uniform vec3 uFogColor;
uniform float uFogStart;
uniform float uFogEnd;
uniform float uTime;
out vec4 outColor;
void main() {
  // Two low-frequency waves at an angle to each other, kept subtle: a single
  // separable sin*sin product reads as a checkerboard rather than as water.
  float a = sin(dot(vXZ, vec2(0.00042, 0.00031)) * 6.2831 + uTime * 0.9);
  float b = sin(dot(vXZ, vec2(-0.00026, 0.00049)) * 6.2831 + uTime * 0.6);
  float r = 0.5 + 0.25 * (a + b) * 0.5;
  vec3 water = mix(vec3(0.07, 0.22, 0.32), vec3(0.13, 0.35, 0.46), r);
  float fog = clamp((vDist - uFogStart) / max(uFogEnd - uFogStart, 1.0), 0.0, 1.0);
  outColor = vec4(mix(water, uFogColor, fog), 0.78);
}
`;

// loadDetail uploads the ground layers, their masks and the slot table.
// The two images are strips -- one layer or mask plane under the next -- which
// texImage3D slices into an array by height.
async function loadDetail(gl, zone, sp, aniso) {
  const [layersImg, masksImg] = await Promise.all([
    loadImage(zone + '/' + sp.layers),
    loadImage(zone + '/' + sp.masks),
  ]);
  const array = (img, side, depth, mips) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, side, side, depth, 0, gl.RGBA, gl.UNSIGNED_BYTE, img);
    if (mips) {
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    } else {
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  };
  const layers = array(layersImg, sp.layerPx, sp.names.length, true);
  const masks = array(masksImg, sp.sectors * sp.maskPx, sp.planes, false);

  // Slot table: a row per sector, [layer, repeats] per slot, -1 past the end.
  const n = sp.sectors * sp.sectors, data = new Float32Array(n * 12 * 2).fill(-1);
  sp.slots.forEach((row, r) => row.forEach(([l, t], i) => {
    data[(r * 12 + i) * 2] = l; data[(r * 12 + i) * 2 + 1] = t;
  }));
  const slots = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, slots);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, 12, n, 0, gl.RG, gl.FLOAT, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.bindTexture(gl.TEXTURE_2D, null);
  return { layers, masks, slots, sectors: sp.sectors, maskPx: sp.maskPx, weighted: sp.blend === 'weighted' };
}

// Stand-ins for a zone without ground detail. The terrain shader samples
// the detail textures only when uDetail is set, but WebGL refuses a draw
// whose samplers of different types share a unit, and unset samplers all
// sit on unit 0 with the atlas: without these the terrain is not drawn.
function noDetail(gl) {
  const array = () => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, 1, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    return t;
  };
  const layers = array(), masks = array();
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
  const slots = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, slots);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, 1, 1, 0, gl.RG, gl.FLOAT, new Float32Array([-1, -1]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.bindTexture(gl.TEXTURE_2D, null);
  return { layers, masks, slots, sectors: 1, maskPx: 1 };
}

// ---------------------------------------------------------------------- main

// --- zone picker -----------------------------------------------------------

// The zones worldconv converted, from the zones.json it writes. Picking one
// reloads the viewer on it, keeping the other URL options; a fresh page is
// the simplest way to let go of the old zone's GPU data. It is set up before
// the zone loads, so a zone that fails can still be left.
async function zonePicker() {
  const sel = $('zone-pick'), prev = $('zone-prev'), next = $('zone-next');
  let zones = [];
  try {
    zones = await fetchJSON('data/zones.json');
  } catch {
    // Not written yet: offer the current zone alone.
  }
  if (!zones.some((z) => z.num === ZONE_NUM)) zones.push({ num: ZONE_NUM, name: 'Zone ' + ZONE_NUM });
  zones.sort((a, b) => a.num - b.num);
  for (const z of zones) {
    const o = document.createElement('option');
    o.value = z.num;
    let label = String(z.num).padStart(3, '0') + '  ' + z.name + (z.frontier ? ' (frontier)' : '');
    // Cities and dungeons say which they are; outdoor zones say nothing.
    if (z.kind) label += ' (' + z.kind + ')';
    // Say so where much of the scenery did not convert.
    if (z.placements && z.converting < z.placements * 0.95) {
      label += '  · ' + Math.round((100 * z.converting) / z.placements) + '% props';
    }
    o.textContent = label;
    sel.append(o);
  }
  sel.value = String(ZONE_NUM);
  const at = zones.findIndex((z) => z.num === ZONE_NUM);
  const go = (num) => {
    const p = new URLSearchParams(location.search);
    p.set('zone', num);
    location.search = p.toString();
  };
  sel.addEventListener('change', () => go(sel.value));
  // Letters would jump the list to another zone, and reload; the game's
  // keys are for moving, so they only move.
  sel.addEventListener('keydown', (e) => {
    if (!['ArrowUp', 'ArrowDown', 'Enter', 'Escape', 'Tab', ' ', 'Home', 'End'].includes(e.key)) {
      e.preventDefault();
      sel.blur();
    }
  });
  prev.disabled = at <= 0;
  next.disabled = at < 0 || at >= zones.length - 1;
  prev.addEventListener('click', () => at > 0 && go(zones[at - 1].num));
  next.addEventListener('click', () => at < zones.length - 1 && go(zones[at + 1].num));
  addEventListener('keydown', (e) => {
    if (e.target instanceof Element && e.target.closest('#zones')) return;
    if (e.code === 'BracketLeft') prev.click();
    if (e.code === 'BracketRight') next.click();
  });
}

// --- the outdoor world -------------------------------------------------------

// loadOutdoor builds a zone with a heightmap: its terrain, ground detail and
// water, where the ground is, where to start and what the HUD says about it.
// Everything that knows about the heightmap lives here, so main() can run an
// interior the same way; see interior.js.
async function loadOutdoor(gl, man) {
  const [heightBuf, atlasImg] = await Promise.all([
    fetchBuffer(ZONE + '/' + man.heights),
    loadImage(ZONE + '/' + man.atlas),
  ]);

  const grid = man.grid;
  const heights = new Uint16Array(heightBuf);
  if (heights.length !== grid * grid) {
    throw new Error('heights.u16 holds ' + heights.length + ' samples, manifest says ' + grid * grid);
  }
  const cell = man.cellUnits;
  const H = (x, y) => heights[Math.min(grid - 1, Math.max(0, y)) * grid + Math.min(grid - 1, Math.max(0, x))];

  // The height of the ground as drawn. Each cell of the mesh below is two
  // triangles split along the (x+1, y)-(x, y+1) diagonal, so this
  // interpolates across the same two triangles. Bilinear sampling would agree
  // at the samples but not between them -- by up to a quarter of the cell's
  // twist, tens of units on a steep hillside -- which left the target ring
  // buried under the slope it was meant to lie on, and feet a little in or
  // above the visible ground.
  const groundAt = (wx, wy) => {
    const fx = wx / cell, fy = wy / cell;
    const x0 = Math.floor(fx), y0 = Math.floor(fy);
    const tx = fx - x0, ty = fy - y0;
    const h00 = H(x0, y0), h10 = H(x0 + 1, y0), h01 = H(x0, y0 + 1), h11 = H(x0 + 1, y0 + 1);
    if (tx + ty <= 1) return h00 + (h10 - h00) * tx + (h01 - h00) * ty;
    return h11 + (h01 - h11) * (1 - tx) + (h10 - h11) * (1 - ty);
  };

  // --- terrain mesh ---
  const vertCount = grid * grid;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  for (let y = 0; y < grid; y++) {
    for (let x = 0; x < grid; x++) {
      const i = y * grid + x;
      positions[i * 3 + 0] = x * cell;
      positions[i * 3 + 1] = H(x, y);
      positions[i * 3 + 2] = y * cell;
      // Central differences; the 2*cell span cancels into the normalise.
      const nx = (H(x - 1, y) - H(x + 1, y));
      const nz = (H(x, y - 1) - H(x, y + 1));
      const ny = 2 * cell;
      const len = Math.hypot(nx, ny, nz) || 1;
      normals[i * 3 + 0] = nx / len;
      normals[i * 3 + 1] = ny / len;
      normals[i * 3 + 2] = nz / len;
      uvs[i * 2 + 0] = x / (grid - 1);
      uvs[i * 2 + 1] = y / (grid - 1);
    }
  }
  const quads = (grid - 1) * (grid - 1);
  const indices = new Uint32Array(quads * 6);
  let k = 0;
  for (let y = 0; y < grid - 1; y++) {
    for (let x = 0; x < grid - 1; x++) {
      const a = y * grid + x, b = a + 1, c = a + grid, d = c + 1;
      indices[k++] = a; indices[k++] = c; indices[k++] = b;
      indices[k++] = b; indices[k++] = c; indices[k++] = d;
    }
  }

  // Separate line-index buffer so the debug toggle draws a real wireframe
  // rather than reinterpreting triangle indices as line pairs.
  const lineIdx = new Uint32Array(quads * 4);
  let m = 0;
  for (let y = 0; y < grid - 1; y++) {
    for (let x = 0; x < grid - 1; x++) {
      const a = y * grid + x;
      lineIdx[m++] = a; lineIdx[m++] = a + 1;      // along x
      lineIdx[m++] = a; lineIdx[m++] = a + grid;   // along y
    }
  }

  const terrainProg = program(gl, TERRAIN_VS, TERRAIN_FS, 'terrain');
  const terrainVAO = gl.createVertexArray();
  gl.bindVertexArray(terrainVAO);
  bindAttrib(gl, 0, positions, 3);
  bindAttrib(gl, 1, normals, 3);
  bindAttrib(gl, 2, uvs, 2);
  const ibo = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  const lbo = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, lbo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, lineIdx, gl.STATIC_DRAW);
  gl.bindVertexArray(null);

  // --- atlas texture ---
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  // No Y flip: the converter stitched the atlas in heightmap row order, so
  // atlas row 0 corresponds to heightmap row 0, which is v = 0.
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlasImg);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  if (aniso) {
    const maxA = gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
    gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, maxA));
  }

  // --- ground detail ---
  // Optional: zones converted before splat.go, or without layer tables,
  // draw from the atlas alone.
  let detail = null;
  if (man.splat) {
    try {
      detail = await loadDetail(gl, ZONE, man.splat, aniso);
    } catch (e) {
      console.warn('ground detail not loaded:', e.message);
    }
  }
  const ground = detail ? null : noDetail(gl);

  // --- water surfaces ---
  // SECTOR.DAT gives each body as two index-aligned shore chains. The surface
  // is the strip between them, so it covers only the actual lake rather than
  // flooding every part of the zone that happens to sit below the waterline.
  const waterProg = program(gl, WATER_VS, WATER_FS, 'water');
  const extent = man.zoneUnits;
  const waters = [];
  for (const w of man.waters || []) {
    const L = w.left || [], R = w.right || [];
    const n = Math.min(L.length, R.length);
    if (n < 2) continue;
    const verts = [];
    const push = (p) => verts.push(p[0] * cell, w.height, p[1] * cell);
    for (let i = 0; i < n - 1; i++) {
      push(L[i]); push(R[i]); push(L[i + 1]);
      push(L[i + 1]); push(R[i]); push(R[i + 1]);
    }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    bindAttrib(gl, 0, new Float32Array(verts), 3);
    gl.bindVertexArray(null);
    waters.push({ ...w, vao, count: verts.length / 3 });
  }

  // Whether a point is under one of the lakes: inside its shoreline's box and
  // below its surface. NPCs use it to stay out of the water.
  const wetBoxes = waters.map((w) => {
    const pts = [...(w.left || []), ...(w.right || [])];
    return {
      h: w.height,
      x0: Math.min(...pts.map((p) => p[0])) * cell, x1: Math.max(...pts.map((p) => p[0])) * cell,
      y0: Math.min(...pts.map((p) => p[1])) * cell, y1: Math.max(...pts.map((p) => p[1])) * cell,
    };
  });
  const isWet = (wx, wy) => wetBoxes.some((b) =>
    wx >= b.x0 && wx <= b.x1 && wy >= b.y0 && wy <= b.y1 && groundAt(wx, wy) < b.h);
  // The surface over a point, or null: the height a swimmer floats at.
  const waterAt = (wx, wy) => {
    const b = wetBoxes.find((q) => wx >= q.x0 && wx <= q.x1 && wy >= q.y0 && wy <= q.y1 && groundAt(wx, wy) < q.h);
    return b ? b.h : null;
  };


  // Spawn on the rising ground south-east of the lake, which is open enough
  // to see the gait and close enough to walk to the shore. Other zones carry
  // no start point the converters read, so they start in the middle.
  const SPAWN = ZONE_NUM === 100 ? [112 * cell, 118 * cell] : [128 * cell, 128 * cell];

  const mid = extent / 2;
  const overview = { pos: [mid - 26000, man.maxHeight + 9000, mid + 34000], target: [mid, man.minHeight + 1500, mid] };

  const tU = uniforms(gl, terrainProg, ['uViewProj', 'uCamPos', 'uAtlas', 'uFogColor', 'uFogStart', 'uFogEnd', 'uWireframe',
    'uLayers', 'uMasks', 'uSlots', 'uBlend', 'uSectors', 'uZone', 'uMaskPx', 'uDetail', 'uDetailFade', ...LIGHT_UNIFORMS]);
  const wU = uniforms(gl, waterProg, ['uViewProj', 'uCamPos', 'uFogColor', 'uFogStart', 'uFogEnd', 'uTime']);

  // The shadow pass draws it too, as a caster: a hill shades the valley
  // behind it. That pass wants depth only, so no ground detail.
  const drawGround = ({ viewProj, light, shadowPass, eye, fogColor, fogStart, fogEnd, wireframe, detailOn }) => {
    gl.useProgram(terrainProg);
    gl.uniformMatrix4fv(tU.uViewProj, false, viewProj);
    gl.uniform3fv(tU.uCamPos, eye);
    gl.uniform3fv(tU.uFogColor, fogColor);
    gl.uniform1f(tU.uFogStart, fogStart);
    gl.uniform1f(tU.uFogEnd, fogEnd);
    bindLight(gl, tU, light);
    gl.uniform1f(tU.uWireframe, wireframe && !shadowPass ? 1 : 0);
    gl.uniform1i(tU.uAtlas, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1f(tU.uDetail, detail && detailOn && !shadowPass ? 1 : 0);
    // Bound whether or not the zone has detail; see noDetail.
    const d = detail || ground;
    gl.uniform1i(tU.uLayers, 1);
    gl.uniform1i(tU.uMasks, 2);
    gl.uniform1i(tU.uSlots, 3);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, d.layers);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, d.masks);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, d.slots);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1f(tU.uSectors, d.sectors);
    gl.uniform1f(tU.uZone, man.zoneUnits);
    gl.uniform1f(tU.uMaskPx, d.maskPx);
    gl.uniform1f(tU.uBlend, d.weighted ? 1 : 0);
    gl.uniform2f(tU.uDetailFade, DETAIL_NEAR, DETAIL_FAR);
    gl.bindVertexArray(terrainVAO);
    if (wireframe && !shadowPass) {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, lbo);
      gl.drawElements(gl.LINES, lineIdx.length, gl.UNSIGNED_INT, 0);
    } else {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_INT, 0);
    }
  };

  const drawWater = ({ vp, eye, fogColor, fogStart, fogEnd, time }) => {
    if (!waters.length) return;
    gl.useProgram(waterProg);
    gl.uniformMatrix4fv(wU.uViewProj, false, vp);
    gl.uniform3fv(wU.uCamPos, eye);
    gl.uniform3fv(wU.uFogColor, fogColor);
    gl.uniform1f(wU.uFogStart, fogStart);
    gl.uniform1f(wU.uFogEnd, fogEnd);
    gl.uniform1f(wU.uTime, time);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.CULL_FACE);
    for (const wb of waters) {
      gl.bindVertexArray(wb.vao);
      gl.drawArrays(gl.TRIANGLES, 0, wb.count);
    }
    gl.enable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
  };

  const hud = [
    ['i-grid', grid + ' x ' + grid + ' @ ' + cell + 'u'],
    ['i-height', man.minHeight + ' .. ' + man.maxHeight + 'u'],
    ['i-tris', (quads * 2).toLocaleString()],
    ['i-atlas', man.atlasPx + ' x ' + man.atlasPx],
    ['i-align', man.orientation.replace(/\s+/g, ' ')],
    ['i-water', waters.length
      ? waters.map((w) => w.name + ' @ ' + w.height).join(', ')
      : 'none'],
  ];

  return {
    kind: 'outdoor', cell, grid, extent, heights, overview, hud, atlasImg, atlasPx: man.atlasPx,
    spawn: SPAWN,
    // The heightmap sample at a cell, for the console helpers.
    heightAtCell: (cx, cy) => H(Math.round(cx), Math.round(cy)),
    groundAt: (wx, wy) => groundAt(wx, wy),
    isWet,
    waterAt,
    clamp: (x, y) => [Math.max(0, Math.min(extent, x)), Math.max(0, Math.min(extent, y))],
    drawGround, drawWater,
  };
}

async function main() {
  if (PLAY) $('zones').style.display = 'none';
  else zonePicker().catch((e) => console.warn('zone picker:', e.message));
  const canvas = $('gl');
  const gl = canvas.getContext('webgl2', { antialias: true, depth: true });
  if (!gl) throw new Error('WebGL2 is not available in this browser.');
  // Moving between zones reloads the page. Hand the GPU memory back as it
  // goes rather than when the browser gets round to it: a zone is a few
  // hundred MB of textures, and after a dozen zones in one tab the GPU
  // stalled.
  addEventListener('pagehide', () => {
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
  });

  // --- the game server ---
  // Joined before anything is loaded, since the server says which zone this
  // character is in and which character to draw.
  let groundFn = (x, y, z) => z || 0, clampFn = (x, y) => [x, y], waterFn = () => null;
  let net = null, welcome = null;
  // The keymap: the saved one, else the stock RPG default once the converted
  // presets arrive, else the built-in keys. The keyboard window changes map.
  const keyStore = (() => { try { return window.localStorage; } catch { return { getItem: () => null, setItem() {} }; } })();
  const keyboard = { map: loadKeymap(keyStore, null), presets: null, store: keyStore };
  const presetsReady = loadPresets().then((p) => { keyboard.presets = p; keyboard.map = loadKeymap(keyStore, p); });
  if (PLAY) {
    const ws = new WebSocket((location.protocol === 'https:' ? 'wss:' : 'ws:') + '//' + location.host + '/ws');
    net = new NetClient({ ws, ground: { groundAt: (x, y, z) => groundFn(x, y, z), clamp: (x, y) => clampFn(x, y), waterAt: (x, y) => waterFn(x, y) } });
    loading.step('Connecting to the server');
    try {
      welcome = await net.hello(Number(PLAY));
    } catch (e) {
      location.replace('login.html?msg=' + encodeURIComponent(e.message));
      return;
    }
    loading.step('Entering the world');
    if (welcome.zone !== ZONE_NUM) { location.replace('?zone=' + welcome.zone + '&play=' + PLAY); return; }
    net.on.zone = (m) => location.replace('?zone=' + m.zone + '&play=' + PLAY);
    // A /quit that ran its time: back to the character selection.
    net.on.quit = () => location.replace('login.html');
    net.on.close = () => { if (!net.quitting) fail('The connection to the game server was lost. Reload the page to play again.'); };
  }

  // --- load converted data ---
  const man = await fetchJSON(ZONE + '/zone.json').catch((e) => {
    throw new Error(`zone ${ZONE_NUM} is not converted (${e.message}); run go run ./cmd/worldconv`);
  });
  loading.step('Loading ' + (man.name || 'the zone'));
  // A city or dungeon has no heightmap; its zone.json says which it is.
  const world = man.kind
    ? await loadInterior(man, ZONE, { fetchJSON, fetchBuffer })
    : await loadOutdoor(gl, man);
  // Prediction walks into the same trees and walls the server's player does,
  // and stands on the same bridge decks and house floors.
  let outdoorCol = null;
  if (net && world.kind === 'outdoor') {
    outdoorCol = await loadOutdoorCollision(ZONE, { fetchJSON, fetchBuffer }, 65536).catch(() => null);
    if (outdoorCol && outdoorCol.floor) world.groundAt = withFloors(world.groundAt, outdoorCol.floor);
  }
  const { cell, grid, extent, groundAt, isWet } = world;
  groundFn = world.groundAt; clampFn = world.clamp; waterFn = world.waterAt || (() => null);
  if (net) net.mover = world.kind === 'outdoor' ? outdoorCol : world.mover || null;
  if (world.kind !== 'outdoor') setInteriorLight();
  const SPAWN = world.spawn;

  // --- character ---
  // In play you are drawn with the base for your race and gender, dressed from
  // what you wear; with no such base converted, with the outfit the server named.
  let char, dressed = false;
  if (welcome) {
    const races = await fetch('data/races.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const dirs = candidates(races, { race: welcome.rc || 0, female: !!welcome.fm, char: welcome.char });
    for (const dir of dirs) {
      try {
        char = await createCharacter(gl, 'data/char/' + dir.replace(/[^a-zA-Z0-9_-]/g, ''), { program, uniforms, loadImage });
        dressed = dir !== welcome.char;
        break;
      } catch (e) {
        console.warn('character ' + dir + ' not loaded:', e.message);
      }
    }
    if (!char) throw new Error('no character could be loaded for ' + welcome.name);
  } else {
    char = await createCharacter(gl, CHARACTER, { program, uniforms, loadImage });
  }
  const selfGear = {}; // the gear cache for your own figure, like a remote view's
  if (char.missingJoints.length) {
    console.warn('skeleton is missing expected joints:', char.missingJoints.join(', '));
  }

  // --- scenery ---
  loading.step('Placing the scenery');
  // Props are optional: a zone that has not been through propconv should
  // still render its terrain rather than failing to start.
  let props = null;
  try {
    props = await createProps(gl, ZONE + '/props');
  } catch (e) {
    console.warn('scenery not loaded:', e.message);
  }

  // Fire, smoke and sparks from the scenery's own emitters.
  const particles = props ? createParticles(gl, props, { program, uniforms }) : null;

  // What spells look like: the converted effects (effectconv). Without them casting
  // still animates, and nothing else changes.
  let spellfx = null;
  if (net) createSpellFx(gl, { program, uniforms }).then((fx) => { spellfx = fx; }).catch((e) => console.warn('spell effects:', e.message));

  // --- grass ---
  // Optional too: zones converted before grass.go have none.
  let grass = null;
  if (man.grass) {
    try {
      grass = await createGrass(gl, ZONE, man.grass, { cell, grid, groundAt, isWet },
        { program, uniforms, loadImage });
    } catch (e) {
      console.warn('grass not loaded:', e.message);
    }
  }
  // V toggles it.
  let grassOn = true;

  // --- NPCs ---
  // Also optional: they need their characters converted, and the zone is
  // worth seeing without them.
  let npcs = null;
  try {
    // ?npcs=0 leaves them out, for looking at the zone on its own.
    // The spawn file is Mularn's; elsewhere its coordinates mean nothing.
    if (!net && ZONE_NUM === 100 && new URLSearchParams(location.search).get('npcs') !== '0') {
      npcs = await createNPCs(gl, 'spawns/zone100.json', { program, uniforms, loadImage },
        { cell, extent, groundAt, isWet });
    }
  } catch (e) {
    console.warn('npcs not loaded:', e.message);
  }

  const anim = new Animator(char, { carry: LOCOMOTION, fade: FADE });
  const postureClips = net ? postureFor(anim) : null;
  // Ground speed of each step clip at 1x, in model units per second.
  const stepPace = {};
  for (const n of STEPS) if (char.clips[n]) stepPace[n] = char.groundSpeed(n);
  anim.t = 0;
  const player = {
    x: welcome ? welcome.x : SPAWN[0], y: welcome ? welcome.y : SPAWN[1], // world X and Y, i.e. heightmap cells
    // Height of the feet: inside, the floor is sought from here, so a
    // character on a bridge stays on it rather than dropping to the floor
    // beneath.
    z: welcome ? welcome.z : world.spawnZ,
    yaw: welcome ? welcome.yaw : world.spawnYaw ?? Math.PI, phase: 0, gait: 0, clip: null, blend: 1,
    // A fighter, as combat.js sees one. What it holds sets the numbers:
    // a warhammer hits harder and swings slower than a fist, and a shield
    // blocks some of what comes from the front. They are this project's
    // numbers, not the game's.
    name: 'you', hp: PLAYER_HP, maxHp: PLAYER_HP,
    damage: char.armed ? [15, 27] : [9, 17], swing: char.armed ? 3.0 : 2.2,
    blockChance: char.shield ? 0.2 : 0,
    hitChance: 0.85, body: bodyRadius(char, char.scale), dead: false, anim,
  };

  // --- combat ---
  const logEl = $('log');
  // With the stock interface, game messages go to its chat window.
  let chatOut = null;
  const log = (text, kind = 'info') => {
    if (chatOut) { chatOut(text, kind); return; }
    const line = document.createElement('div');
    line.className = kind;
    line.textContent = text;
    logEl.appendChild(line);
    while (logEl.childElementCount > 7) logEl.firstChild.remove();
  };
  let combat = npcs ? createCombat({
    player, npcs, log,
    // Back on your feet where you started, as at a bindstone.
    onPlayerDeath: () => { [player.x, player.y] = SPAWN; },
  }) : null;
  // In network mode the server runs the fight. The same handle is given the
  // keys and clicks here, but each one asks the server, and what they read
  // is what its last snapshot said.
  let remote = null, ui = null, selfView = null;
  if (net) {
    remote = createRemote(gl, { program, uniforms, loadImage }, { cell });
    npcs = {
      get npcs() { return remote.pickables; }, get drawn() { return remote.drawn; }, get gearSkipped() { return remote.gearSkipped; },
      types: remote.types, update() {}, draw() {},
    };
    const me = net.me;
    const dist = (v) => Math.hypot(v.x - player.x, v.y - player.y);
    // The player as a target, shaped like a view: what the ring, the target
    // window and a click on your own figure read.
    selfView = () => ({
      id: me.id, name: me.name, isPlayer: true, self: true, x: player.x, y: player.y, e: { z: player.z },
      body: player.body, type: { ch: char }, scale: char.scale, level: me.level,
      hp: me.maxHp ? me.hp / me.maxHp : 0, maxHp: 1, dead: me.dead,
    });
    combat = {
      state: {},
      get target() {
        if (!me.target) return null;
        if (me.target === me.id) return selfView();
        return remote.views.get(me.target) || null;
      },
      get attacking() { return me.attacking; },
      // The nearest living creature in front of the camera; again to cycle.
      targetNext(viewYaw = player.yaw) {
        const live = remote.pickables.filter((v) => !v.dead && !v.friendly && dist(v) < 3000);
        if (!live.length) { net.target(0); return null; }
        const score = (v) => {
          let d = Math.atan2(v.x - player.x, -(v.y - player.y)) - viewYaw;
          d = Math.abs(((d + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI);
          return dist(v) * (d > Math.PI / 2 ? 4 : 1);
        };
        live.sort((a, b) => score(a) - score(b));
        const i = live.indexOf(this.target);
        const v = live[(i + 1) % live.length];
        net.target(v.id);
        return v;
      },
      clearTarget() { net.target(0); net.attack(false); },
      select(v) { if (v) net.target(v.id); return v; },
      toggleAttack(viewYaw) {
        if (me.dead) return false;
        if (me.attacking) { net.attack(false); log('You stop attacking.', 'info'); return false; }
        if (!this.target || this.target.dead || this.target.self) this.targetNext(viewYaw);
        if (!this.target) { log('You have no target.', 'info'); return false; }
        net.attack(true);
        log('You prepare to attack the ' + this.target.name + '.', 'info');
        return true;
      },
      update() {},
    };
    // The game's own windows when uiconv has been run; the built-in ones if not.
    const stock = await loadUI();
    await presetsReady;
    if (stock) { registerFonts(document, stock); document.body.classList.add('stock'); }
    else console.info('stock interface not converted (go run ./cmd/uiconv); using the built-in one');
    ui = createUI(net, { log, stock, keyboard, playerAt, getTarget: () => combat.target, mapSource: () => (world.kind === 'outdoor' && world.atlasImg ? { name: man.name, extent: world.extent, canvas: buildPicture(document, { heights: world.heights, grid: world.grid, cell: world.cell, atlasImg: world.atlasImg, atlasPx: world.atlasPx }) } : { name: man.name }) });
    if (stock) { chatOut = (t, k) => ui.say(t, k); logEl.style.display = 'none'; }
    if (savedTorch(window.localStorage) === 'off') net.chat('say', '/torch off');
    const keyOf = (id, none) => bindingName(keyboard.map.bind[id]) || none;
    log('Welcome, ' + welcome.name + '. Enter talks, ' + keyOf('combatMode', '1') + ' attacks, 1-0 use your first quickbar (Shift and Alt the second and third), ' +
      keyOf('showInventory', 'nothing') + ' opens your pack, ' + keyOf('journal', 'nothing') + ' your task. Keys are set in the main menu, on the menu bar.', 'info');
    // Lasting spells: a row of badges by kind under the vitals, counting down,
    // and a line when a hold or slow begins or ends.
    const fxEl = document.createElement('div');
    fxEl.id = 'effects';
    document.body.appendChild(fxEl);
    let lastFx = { list: [] };
    const drawFx = () => {
      fxEl.replaceChildren(...effectRows(net.effects, net.now()).map((r) => {
        const b = document.createElement('div');
        b.className = 'fx ' + (r.harmful ? 'bad' : 'good') + (stock ? ' icon' : '');
        b.title = r.title + ' · ' + DELVE_HINT;
        const ref = spellIconRef(r.ic, effectIcon(r.kind));
        b.addEventListener('contextmenu', (e) => { e.preventDefault(); ui.delveEffect(r, ref, b); });
        if (stock) {
          // The spell's own picture, or the spell sheet's picture for the kind.
          const pic = icon(document, stock, ref);
          pic.style.position = 'absolute';
          b.append(pic);
        } else {
          b.style.background = r.colour;
          b.textContent = r.label;
        }
        const t = document.createElement('span');
        t.textContent = r.text;
        b.append(t);
        return b;
      }));
      // Under the summary and the clock, wherever they are drawn.
      fxEl.style.top = ui.fxTop() + 'px';
    };
    net.on.effects = (fx) => {
      for (const l of effectChangeLines(lastFx, fx)) log(l.text, l.cls);
      lastFx = fx;
      drawFx();
    };
    setInterval(drawFx, 250);
  }
  const ring = combat ? createRing(gl, { program, uniforms }) : null;

  // --- cameras ---
  // Two modes: an orbit camera chasing the character, and the original
  // free-fly for looking at the zone as a whole.
  // The chase camera's heading is the character's plus an offset: A and D
  // turn the character and the camera with it, and a right-drag swings the
  // offset to look around without turning anyone.
  const orbit = { yaw: Math.PI, off: 0, pitch: 0.30, dist: 320 };
  const cam = {
    pos: world.overview.pos,
    yaw: 0, pitch: 0,
    speed: 4000, // world units per second
  };
  {
    const t = world.overview.target;
    const dx = t[0] - cam.pos[0], dy = t[1] - cam.pos[1], dz = t[2] - cam.pos[2];
    cam.yaw = Math.atan2(dx, -dz);
    cam.pitch = Math.atan2(dy, Math.hypot(dx, dz));
  }
  let followMode = true;
  let lastEye = [...cam.pos];
  // Where the camera was last frame, for turning a click into a ray.
  const view = { eye: null, target: null };

  // Shortest-way-round turn, so the character never spins the long way to
  // face a new heading.
  const turnToward = (cur, target, maxStep) => {
    let d = (target - cur) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return cur + Math.max(-maxStep, Math.min(maxStep, d));
  };

  // Debug handle: lets you jump the camera from the console, e.g.
  //   daoc.goto(120, 90, 800)   // heightmap cell x, y, metres above ground
  globalThis.daoc = {
    get spellfx() { return spellfx; },
    cam, orbit, player, char, props, npcs, combat, anim, manifest: man, world, grass, particles, net, remote,
    heightAt: world.heightAtCell,
    groundAt,
    // Put the character on a given heightmap cell, e.g. daoc.warp(60, 70).
    warp(cx, cy) {
      player.x = cx * cell;
      player.y = cy * cell;
      return { x: player.x, y: player.y, ground: groundAt(player.x, player.y) };
    },
    goto(cx, cy, above = 1200) {
      cam.pos = [cx * cell, world.heightAtCell(cx, cy) + above, cy * cell];
      return cam.pos;
    },
    look(cx, cy) {
      const dx = cx * cell - cam.pos[0];
      const dz = cy * cell - cam.pos[2];
      const dy = world.heightAtCell(cx, cy) - cam.pos[1];
      cam.yaw = Math.atan2(dx, -dz);
      cam.pitch = Math.atan2(dy, Math.hypot(dx, dz));
    },
  };

  const keys = new Set();
  // A key released while the page is not focused never sends its keyup --
  // Alt-Tabbing away is the usual way -- so drop everything on blur rather
  // than leave a key held down for good.
  addEventListener('blur', () => keys.clear());
  let wireframe = false;
  // G toggles ground detail, to compare against the atlas alone.
  let detailOn = true;
  // Running is the default; the Walk action toggles walking.
  let walkMode = false;
  // Run Lock moves forward with no key held, until a back key (or a second
  // press) stops it.
  let runLock = false;
  let groundArmed = false; // Ground Target was pressed: the next click on the ground sets it
  // The developer panel (zone, grid, triangles, key help) is out of the way
  // while playing; backquote (when no action has it) or Ctrl-backquote brings
  // it back. The offline viewer, which is a developer's tool, starts with it up.
  const devPanel = $('hud');
  if (welcome) devPanel.style.display = 'none';
  const devOpen = () => devPanel.style.display !== 'none';
  const say = (c) => net && net.chat('say', c);
  // The actions the world performs (the UI performs the windows').
  const worldKeys = {
    walk: () => { walkMode = !walkMode; },
    runLock: () => { runLock = runLockAfter(keyboard.map, runLock, 'runLock'); },
    runLock2: () => { runLock = runLockAfter(keyboard.map, runLock, 'runLock2'); },
    sprint: () => say('/sprint'),
    sit: () => say('/sit'),
    follow: () => say('/follow'),
    stick: () => say('/stick'),
    face: () => say('/face'),
    stealth: () => say('/stealth'),
    combatMode: () => { if (combat) combat.toggleAttack(orbit.yaw); },
    targetEnemy: () => { // Tab would otherwise move focus out of the page
      if (!combat) return;
      const t = combat.targetNext(orbit.yaw);
      if (t) log('You target ' + 'the ' + t.name + '.', 'info');
    },
    shoot: () => net && net.shoot(net.me && net.me.drawing ? 'stop' : ''),
    criticalShot: () => net && net.shoot('critical'),
    rapidFire: () => net && net.shoot('rapid'),
    torch: () => { // the stock keyboard's Torch action
      if (!net) return;
      saveTorch(window.localStorage, !net.me.torch);
      say('/torch');
    },
    groundTarget: () => { if (net) { groundArmed = true; log('Click the ground to set your ground target (Esc cancels).', 'info'); } },
    clearGround: () => { if (net) { net.clearGround(); groundArmed = false; log('You clear your ground target.', 'info'); } },
  };
  // Developer toggles, on keys no action has, only while the panel is shown.
  const devKey = (e) => {
    if (e.code === 'KeyF') wireframe = !wireframe;
    if (!net && e.code === 'KeyG') detailOn = !detailOn;
    if (e.code === 'KeyL' && shadows && shadows.ok && world.kind === 'outdoor') shadowsOn = !shadowsOn;
    if (e.code === 'KeyV') grassOn = !grassOn;
    if (e.code === 'KeyC' && e.shiftKey) {
      followMode = !followMode;
      // Hand the free camera the view it was just looking from, so toggling
      // does not teleport.
      if (!followMode) {
        cam.pos = [...lastEye];
        cam.yaw = orbit.yaw;
        cam.pitch = -orbit.pitch;
      }
    }
  };
  addEventListener('keydown', (e) => {
    if (ui && ui.key(e)) return;
    const map = keyboard.map;
    if (e.code === 'Backquote' && !e.repeat && (e.ctrlKey || !worldKeys[pressed(map, e)])) {
      devPanel.style.display = devOpen() ? 'none' : '';
      return;
    }
    releaseOnModifier(map, e.code, keys);
    keys.add(e.code);
    const move = heldActionOf(map, e.code);
    if (move) {
      if (net) e.preventDefault(); // jump, not a page scroll; arrows, not a scroll
      if (!e.repeat) runLock = runLockAfter(map, runLock, move);
    }
    if (e.code === 'Escape') { groundArmed = false; if (combat) combat.clearTarget(); return; }
    if (dispatch(map, e, worldKeys)) return;
    // With nothing on the first quickbar slot, 1 still attacks.
    if (combat && e.code === 'Digit1' && !e.repeat && !e.shiftKey && !e.altKey && !e.ctrlKey) { combat.toggleAttack(orbit.yaw); return; }
    if (!move && devOpen()) devKey(e);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  // A left click selects whatever NPC is under the cursor. A right click
  // does too, and then asks it to do what it does (a merchant opens its
  // shop); a right-drag turns the camera and nothing else. In free-fly either
  // button looks around.
  let dragging = false;
  const downAt = {}; // where each button went down, until it comes up
  // rayAt is the direction of a ray from the eye through a screen point, built
  // from the camera's own basis and field of view.
  function rayAt(x, y) {
    const r = canvas.getBoundingClientRect();
    const nx = ((x - r.left) / r.width) * 2 - 1;
    const ny = 1 - ((y - r.top) / r.height) * 2;
    const [ex, ey, ez] = view.eye, [tx, ty, tz] = view.target;
    let f = [tx - ex, ty - ey, tz - ez];
    const fl = Math.hypot(...f); f = f.map((v) => v / fl);
    let s = [-f[2], 0, f[0]]; // forward x up(0,1,0)
    const sl = Math.hypot(...s) || 1; s = s.map((v) => v / sl);
    const u = [s[1] * f[2] - s[2] * f[1], s[2] * f[0] - s[0] * f[2], s[0] * f[1] - s[1] * f[0]];
    const k = Math.tan(FOV / 2), aspect = r.width / r.height;
    return [0, 1, 2].map((i) => f[i] + s[i] * nx * k * aspect + u[i] * ny * k);
  }
  // playerAt is the living other player whose figure is under a screen point,
  // as {id, name}, or null: where an item dropped from the pack lands.
  function playerAt(x, y) {
    if (!remote || !view.eye) return null;
    const others = [...remote.views.values()].filter((v) => v.isPlayer && v.anim && !v.dead);
    const o = pickNPC(others, view.eye, rayAt(x, y), groundAt);
    return o ? { id: o.id, name: o.name } : null;
  }
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 2 || (e.button === 0 && !followMode)) dragging = true;
    if (e.button === 0 || e.button === 2) downAt[e.button] = [e.clientX, e.clientY];
    e.preventDefault();
  });
  addEventListener('mouseup', (e) => {
    if (e.button === 2 || !followMode) dragging = false;
    if (e.button !== 0 && e.button !== 2) return;
    const start = downAt[e.button];
    downAt[e.button] = null;
    if (!start || !combat || !view.eye) return;
    const moved = Math.hypot(e.clientX - start[0], e.clientY - start[1]);
    if (moved > 4) return;
    const dir = rayAt(e.clientX, e.clientY);
    if (groundArmed && net && e.button === 0) {
      groundArmed = false;
      const g = pickGround(view.eye, dir, groundAt);
      if (g) net.setGround(g.x, g.y, g.z); else log('There is no ground there.', 'info');
      return;
    }
    let hit = pickNPC(npcs.npcs, view.eye, dir, groundAt);
    if (!hit && remote) {
      // A corpse can be clicked to loot it.
      const corpses = remote.pickables.filter((v) => v.dead).map((v) => Object.create(v, { dead: { value: false } }));
      const c = pickNPC(corpses, view.eye, dir, groundAt);
      if (c) { net.target(c.id); return; }
      // Another player can be clicked to target them, to invite them, and a dead
      // one too, so a healer can raise them.
      const others = [...remote.views.values()].filter((v) => v.isPlayer && v.anim)
        .map((v) => (v.dead ? Object.create(v, { dead: { value: false } }) : v));
      const o = pickNPC(others, view.eye, dir, groundAt);
      if (o) { net.target(o.id); log('You target ' + o.name + '.', 'info'); return; }
      // Last your own figure, so anything in front of it is taken first.
      const me = selfView();
      if (pickNPC([{ ...me, dead: false }], view.eye, dir, groundAt)) {
        if (net.me.target !== me.id) { net.target(me.id); log('You target yourself.', 'info'); }
        return;
      }
    }
    if (hit && hit !== combat.target) {
      combat.select(hit);
      log('You target the ' + hit.name + '.', 'info');
    }
    if (e.button === 2 && hit && hit.kind && net) net.interact(hit.id);
    else if (e.button === 2 && hit && hit.friendly && net) net.askTask(hit.id); // a guard or townsman may have a task
  });
  addEventListener('mousemove', (e) => {
    if (!dragging) return;
    if (followMode) {
      orbit.off -= e.movementX * 0.005;
      orbit.pitch = Math.max(-0.35, Math.min(1.25, orbit.pitch + e.movementY * 0.004));
    } else {
      cam.yaw -= e.movementX * 0.0028;
      cam.pitch = Math.max(-1.5, Math.min(1.5, cam.pitch - e.movementY * 0.0028));
    }
  });
  canvas.addEventListener('wheel', (e) => {
    if (followMode) {
      orbit.dist = Math.max(90, Math.min(4000, orbit.dist * (e.deltaY > 0 ? 1.12 : 0.89)));
    } else {
      cam.speed = Math.max(200, Math.min(60000, cam.speed * (e.deltaY > 0 ? 0.85 : 1.18)));
    }
    e.preventDefault();
  }, { passive: false });

  // --- HUD ---
  // The region's sky, if zoneconv found one. It also decides the fog and the
  // light: SECTOR.DAT's fog is a darker teal the sky file overrides, and
  // with the sky's colour the far hills fade into the horizon behind them.
  let sky = null;
  if (man.sky) {
    try {
      sky = await createSky(gl, ZONE, man.sky, { program, uniforms, loadImage });
      setSkyLight(sky.ambient, sky.sun);
    } catch (e) {
      console.warn('sky not loaded:', e.message);
    }
  }
  const fog = man.fog;
  const fogColor = world.fog ? world.fog.color : sky ? sky.fog : [fog.r / 255, fog.g / 255, fog.b / 255];
  // Night: the day's fog is the base the night look is blended from; a flat blue
  // veil darkens the day sky where no night sky art is converted.
  const fogBase = [...fogColor];
  const darken = sky ? createDarken(gl) : null;
  let nightAlpha = 0;
  $('title').textContent = man.name + '  (zone ' + man.zone + ')';
  for (const [id, text] of world.hud) $(id).textContent = text;
  $('i-props').textContent = props
    ? props.instanceCount + ' placed, ' + props.models.length + ' models, ' +
      props.triangleCount.toLocaleString() + ' tris, ' + props.drawCalls + ' draws'
    : 'none';
  $('i-char').textContent = char.manifest.source + '  ' +
    char.triangles + ' tris, ' + char.boneCount + ' bones, ' +
    char.height.toFixed(1) + 'u, drawn at ' + char.scale + 'x';

  // --- uniform locations ---

  // Sun shadows; see lighting.js. ?shadows=0 turns them off, ?shadow=4096
  // asks for a sharper map.
  const params = new URLSearchParams(location.search);
  const shadowSize = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), Number(params.get('shadow')) || 2048);
  const shadows = params.get('shadows') === '0' ? null
    : createShadows(gl, { size: shadowSize, radius: 2400 * Math.sqrt(shadowSize / 2048) });
  if (shadows && !shadows.ok) console.warn('shadow map framebuffer incomplete; drawing without shadows');
  // No sun reaches an interior, so nothing there casts its shadow.
  let shadowsOn = !!(shadows && shadows.ok) && world.kind === 'outdoor';

  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  gl.cullFace(gl.BACK);

  // --- network mode: what the server says happened ---
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  // The figure of an entity: the player's own, or another's as remote.js draws it.
  const figureOf = (id) => {
    if (net && id === net.me.id) return { anim, ch: char, moving: player.gait > 0, view: { x: player.x, y: player.y, z: player.z, yaw: player.yaw, scale: char.scale } };
    const v = remote && remote.views.get(id);
    if (!v || !v.anim || !v.type) return null;
    return { anim: v.anim, ch: v.type.ch, moving: v.e.speed > 5, view: { x: v.x, y: v.y, z: v.e.z, yaw: v.yaw, scale: v.scale } };
  };
  // Where an effect's anchor {id, bone} is in the world, [x, y, height]: a bone
  // of the figure, or the middle of the body for a hit.
  const locateFx = (a) => {
    const f = figureOf(a.id);
    if (!f) return null;
    return bonePoint(f.ch.skeleton, a.chest ? '' : a.bone, f.view, { chest: a.chest || a.bone === 'rootnode' ? 0 : f.ch.height * 0.55 })
      .map((v, k) => (k === 2 && a.chest ? v + f.ch.height * f.view.scale * 0.55 : v));
  };
  const director = net ? createDirector({ getFx: () => spellfx, figure: figureOf, locate: locateFx }) : null;
  const labelEls = [];
  function handleEvents(list, nowS) {
    const me = net.me;
    remote.events(list, me.id);
    const the = (id) => {
      if (id === me.id) return 'you';
      const v = remote.views.get(id);
      return v && v.isPlayer ? v.name : 'the ' + (v?.name || 'creature'); // a player is named, a creature is "the" one
    };
    const pets = petNames(net.pet);
    for (const ev of list) {
      const mine = ev.from === me.id, toMe = ev.to === me.id;
      director.event(ev, nowS);
      const pl = petLine(ev, pets, the, me.id);
      if (pl) { log(pl.text, pl.cls); continue; }
      switch (ev.k) {
        case 'swing':
          if (mine) eventAnim(anim, ev, player.gait > 0);
          break;
        case 'prep':
          if (toMe) log(ev.n === 1 ? 'You will perform ' + ev.x + ' as a backup.' : ev.n === 2 ? 'You no longer prepare ' + ev.x + '.' : 'You prepare to perform ' + ev.x + '.', 'style');
          break;
        case 'emote':
          if (mine) eventAnim(anim, ev, false);
          break;
        case 'hit':
          if (toMe) eventAnim(anim, ev, player.gait > 0);
          if (mine) log('You hit ' + the(ev.to) + (ev.x ? ' with ' + ev.x : '') + ' for ' + (ev.n || 0) + ' damage!' + (ev.c ? ' Critical!' : ''), ev.x ? 'style' : 'hit');
          else if (toMe) log(cap(the(ev.from)) + ' hits you for ' + (ev.n || 0) + ' damage!', 'hit-in');
          break;
        case 'miss':
          if (mine) log('You miss ' + the(ev.to) + '!', 'miss');
          else if (toMe) log(cap(the(ev.from)) + ' misses you!', 'miss-in');
          break;
        case 'block': case 'parry': case 'evade':
          if (mine) { eventAnim(anim, { k: 'block' }, true); log('You ' + ev.k + ' ' + the(ev.to) + "'s attack!", ev.k); }
          else if (toMe) log(cap(the(ev.from)) + ' ' + ev.k + (ev.k === 'evade' ? 's' : 's') + ' your attack.', 'miss');
          break;
        case 'death': {
          if (toMe) { log('You have been killed.', 'death'); break; }
          const v = remote.views.get(ev.to);
          if (v && !v.isPlayer && Math.hypot(v.x - player.x, v.y - player.y) < 1800) log(cap(the(ev.to)) + ' dies!', 'kill');
          break;
        }
        case 'fall': if (toMe) log(ev.x || 'You take ' + ev.n + ' damage from the fall!', 'hit-in'); break;
        case 'xp': if (toMe) log('You gain ' + ev.n + ' experience points.', 'xp'); break;
        case 'level': if (toMe) log(ev.x, 'level'); break;
        case 'loot': if (toMe) log(ev.x === 'money' ? 'You pick up ' + money(ev.n) + '.' : 'You pick up ' + ev.x + '.', 'loot'); break;
        case 'spell': case 'resist': case 'effect': {
          const l = spellLine(ev, me.id, the);
          if (l) log(l.text, l.cls);
          break;
        }
        case 'draw': case 'drawstop':
          if (mine) { ui?.castEvent(ev); if (net.me) net.me.drawing = ev.k === 'draw'; }
          break;
        case 'arrow':
          break;
        case 'cast': case 'interrupt': case 'castfail': {
          if (mine) {
            ui?.castEvent(ev);
            const l = ownCastLine(ev, me.id);
            if (l) log(l.text, l.cls);
            break;
          }
          if (ev.k === 'castfail') break;
          const v = remote.views.get(ev.from);
          if (ev.to === me.id || (v && Math.hypot(v.x - player.x, v.y - player.y) < 2500)) {
            const l = castLine(ev, the);
            if (l) log(l.text, l.cls);
          }
          break;
        }
        default: {
          const l = toMe ? eventLine(ev) : null;
          if (l) log(l.text, l.cls);
        }
      }
    }
  }
  // Names over heads: level and name, coloured by how hard a creature is.
  function updateLabels(vp) {
    if (!remote) return;
    const me = net.me, tgt = combat.target;
    const near = (v) => Math.hypot(v.x - player.x, v.y - player.y) < 3500;
    const list = [...remote.views.values()]
      .filter((v) => v.anim && near(v))
      .sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y))
      .slice(0, 24);
    // Gravestones always get a label, however crowded the town: it is all they have.
    for (const v of remote.views.values()) if (v.grave && near(v)) list.push(v);
    list.forEach((v, i) => {
      let el = labelEls[i];
      if (!el) { el = document.createElement('div'); el.className = 'label'; document.body.appendChild(el); labelEls[i] = el; }
      const x = v.x, y = v.e.z + (v.grave ? 60 : v.type.ch.height * v.scale + 28), z = v.y;
      const cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12];
      const cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13];
      const cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
      if (cw <= 0 || (v.dead && v !== tgt)) { el.style.display = 'none'; return; }
      el.style.display = 'block';
      el.style.left = ((cx / cw * 0.5 + 0.5) * innerWidth).toFixed(0) + 'px';
      el.style.top = ((1 - (cy / cw * 0.5 + 0.5)) * innerHeight).toFixed(0) + 'px';
      el.textContent = v.name + (v.level && !v.friendly ? '  ' + v.level : '') + (v.dead ? ' (dead)' : '');
      if (v.guild && !v.dead) { const g = document.createElement('div'); g.className = 'guild'; g.textContent = '<' + v.guild + '>'; el.append(g); }
      el.style.color = v.foe ? '#ff6a5c' : v.isPlayer ? '#9fe3ff' : v.friendly ? '#c8d0da' : conColour(v.e.con) || conColor(v.level, me.level);
      // A gravestone is only a label: click it to target it, then /pray.
      el.classList.toggle('grave', !!v.grave);
      if (v.grave) { el.textContent = '+ ' + v.name + (v.e.own ? ' (yours: /pray)' : ''); el.onclick = () => net.target(v.id); } else el.onclick = null;
      el.classList.toggle('target', v === tgt);
    });
    for (let i = list.length; i < labelEls.length; i++) labelEls[i].style.display = 'none';
  }

  let last = performance.now(), fpsAccum = 0, fpsFrames = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;

    // --- move the character ---
    // As in DAoC: A and D turn the character, W and S move it forward and
    // back along the way it faces, Q and E step sideways. The camera hangs
    // behind and turns with it.
    const control = followMode && !player.dead;
    if (player.dead) runLock = false;
    // The keys are whatever the keymap says (keyboard-mapping).
    const axes = moveAxes(keyboard.map, keys, runLock);
    let turn = control ? axes.turn : 0;
    const fwdKey = axes.fwd;
    const sideKey = axes.strafe;
    if (net) {
      // Network mode: the same steps the server will run, predicted here.
      const me = net.me;
      // Standing still in a fight, square up to the target with the turn
      // key, so the server's own copy of the turn matches.
      if (control && turn === 0 && fwdKey === 0 && sideKey === 0 && me.attacking && combat.target) {
        const t = combat.target;
        let d = Math.atan2(t.x - player.x, -(t.y - player.y)) - player.yaw;
        d = ((d + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
        if (Math.abs(d) > 0.06) turn = d > 0 ? 1 : -1;
      }
      const m = net.update(dt, control
        ? { fwd: fwdKey, strafe: sideKey, turn, run: !walkMode, jump: axes.jump }
        : { fwd: 0, strafe: 0, turn: 0, run: false });
      const sh = net.shown;
      player.x = sh.x; player.y = sh.y; player.yaw = sh.yaw;
      player.back = m.back; player.side = m.side;
      player.gait = m.speed;
      player.hp = me.hp; player.maxHp = me.maxHp; player.dead = me.dead;
      if (player.gait > 0) {
        player.phase += (player.gait * dt / STRIDE) * Math.PI * 2;
        orbit.off *= Math.max(0, 1 - CAM_RETURN * dt);
      }
    } else {
      player.yaw += turn * TURN * dt;
      const pf = [Math.sin(player.yaw), -Math.cos(player.yaw)];
      const pr = [Math.cos(player.yaw), Math.sin(player.yaw)];
      let mx = pf[0] * fwdKey + pr[0] * sideKey, my = pf[1] * fwdKey + pr[1] * sideKey;
      const moveLen = Math.hypot(mx, my);
      player.back = control && fwdKey < 0;
      player.side = control && fwdKey === 0 ? sideKey : 0;
      if (moveLen > 0 && control) {
        mx /= moveLen; my /= moveLen;
        const sprinting = keys.has('ShiftLeft') || keys.has('ShiftRight');
        // Backing up and sidestepping are always at a walk: their clips are
        // walks, and run at three times their pace they would scurry.
        const speed = player.back || player.side || walkMode ? WALK : sprinting ? SPRINT : RUN;
        const d = speed * dt;
        [player.x, player.y] = world.clamp(player.x + mx * d, player.y + my * d);
        // Phase advances with ground covered, not with time, so the feet keep
        // pace at any speed.
        player.phase += (d / STRIDE) * Math.PI * 2;
        player.gait = speed;
        // Moving brings a camera swung aside back round behind.
        orbit.off *= Math.max(0, 1 - CAM_RETURN * dt);
      } else {
        player.gait = 0;
      }
    }
    orbit.off = ((orbit.off + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    orbit.yaw = player.yaw + orbit.off;
    const intensity = Math.min(1, player.gait / RUN);

    // --- NPCs and the fight ---
    if (net) {
      remote.sync(net);
      handleEvents(net.takeEvents(), now / 1000);
      director.tick(now / 1000);
      remote.update(dt);
      ui.update();
      if (view.eye && view.target) ui.setHeading(Math.atan2(view.target[0] - view.eye[0], -(view.target[2] - view.eye[2])) * 180 / Math.PI);
      if (net.me.dead && !player.deathPlayed) { anim.play('death', { hold: true }); player.deathPlayed = true; }
      if (!net.me.dead && player.deathPlayed) { anim.clear(); player.deathPlayed = false; }
    } else {
      if (npcs) npcs.update(dt);
      // Turning counts as moving here, so the fight's own turn toward the
      // target does not wrestle the A and D keys.
      if (combat) combat.update(dt, { moving: player.gait > 0 || turn !== 0 });
    }

    // --- animation ---
    // Which clip the character should be in. Sprint has no cycle of its own,
    // so it reuses the run and lets the rate below carry the extra speed.
    // Standing in a fight is the combat stance rather than the idle.
    const fighting = net ? net.me.fighting || net.me.attacking
      : combat && (combat.attacking || npcs.npcs.some((n) => n.fight === player));
    if (net) anim.wield = net.me.wield; // a player swings and stands as the weapon held
    const still = (fighting && combatStance(anim)) || 'idle';
    const forward = player.gait <= WALK ? 'walk' : 'run';
    const strafe = player.side > 0 ? 'strafeR' : 'strafeL';
    let base = player.gait === 0 ? still
      : player.back ? (anim.has('back') ? 'back' : 'walk')
      : player.side ? (anim.has(strafe) ? strafe : forward)
      : forward;
    // Sitting, the air and the water have clips of their own (posture.js).
    if (postureClips) {
      const me = net.me;
      const posture = me.dead ? '' : me.seated ? 'sit'
        : me.air && (me.jumped || me.peakZ - me.z > 60) ? 'air' : net.swimming ? 'swim' : '';
      const pb = postureClips.step(dt, { posture, moving: player.gait > 0 });
      if (pb && anim.has(pb)) base = pb;
      // An emote ends when you move or change posture.
      if (anim.act && anim.act.startsWith('em_') && (player.gait > 0 || posture)) anim.clear();
    }
    anim.setBase(base);
    // A recorded clip is authored for one speed. Advancing its own clock in
    // proportion to how fast the character is actually moving keeps the feet
    // planted instead of skating -- the same rule as the procedural phase,
    // applied to a cycle someone else timed.
    anim.update(dt, (name) => {
      // Divided by the race's scale: a troll drawn 1.3x larger covers 1.3x
      // the ground per stride, so its cycle has to run that much slower.
      // With no clip for backing up, the walk plays in reverse.
      if (name === 'walk') return (player.back && !anim.has('back') ? -1 : 1) * Math.max(player.gait, WALK) / (WALK * char.scale);
      if (stepPace[name] > 5) return Math.max(player.gait, WALK) / (stepPace[name] * char.scale);
      if (name === 'run') return Math.max(player.gait, RUN) / (RUN * char.scale);
      return 1;
    });

    // Prefer DAoC's own animation; fall back to the procedural gait if
    // animconv has not been run.
    const blended = anim.pose();
    player.clip = blended ? anim.cur : null;
    player.blend = blended && anim.prev ? anim.fade : 1;
    if (!blended) {
      player.phase += player.gait > 0 ? (player.gait * dt / STRIDE) * Math.PI * 2 : 0;
      char.pose(player.phase, intensity);
    }

    // In the air or afloat the body is not on the ground: the server's height.
    // On it, the floor is sought from the server's height: from the height
    // drawn last, a move up to another floor (a release, a teleport) would
    // find none under it and leave the character where it was.
    const playerGround = net && (net.me.air || net.swimming) ? net.me.z : groundAt(player.x, player.y, net ? net.me.z : player.z);
    player.z = playerGround;
    // A small vertical bob, twice per stride, sells the weight transfer. The
    // recorded clips already carry their own, so this is only for the
    // procedural fallback.
    const bob = player.clip
      ? 0
      : 1.6 * intensity * (1 - Math.cos(player.phase * 2)) * 0.5;
    const charModel = modelMatrix(player.x, playerGround + bob, player.y, player.yaw, char.scale);

    // --- place the camera ---
    let eye, target;
    const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    const fwd = [Math.sin(cam.yaw) * cp, sp, -Math.cos(cam.yaw) * cp];
    if (followMode) {
      const op = Math.cos(orbit.pitch), os = Math.sin(orbit.pitch);
      const look = [Math.sin(orbit.yaw) * op, -os, -Math.cos(orbit.yaw) * op];
      // A seated figure is low: the camera looks lower with it, so it is not
      // left behind the chat window.
      player.seat = (player.seat || 0) + ((net && net.me.seated ? 1 : 0) - (player.seat || 0)) * Math.min(1, dt * 4);
      target = [player.x, playerGround + char.height * char.scale * 0.62 * (1 - 0.5 * player.seat), player.y];
      eye = [
        target[0] - look[0] * orbit.dist,
        target[1] - look[1] * orbit.dist,
        target[2] - look[2] * orbit.dist,
      ];
      // Never let the chase camera sink into the hillside behind.
      const floor = groundAt(eye[0], eye[2], eye[1]) + 40;
      if (eye[1] < floor) eye[1] = floor;
      // Inside, nor end up in a wall or over a ceiling: the clip comes last,
      // since lifting the eye off a stair behind can put it in the rock.
      if (world.clipCamera) eye = world.clipCamera(target, eye);
      lastEye = eye;
    } else {
      const right = [Math.cos(cam.yaw), 0, Math.sin(cam.yaw)];
      const v = cam.speed * (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 4 : 1) * dt;
      const step = (ax, s) => { cam.pos[0] += ax[0] * s; cam.pos[1] += ax[1] * s; cam.pos[2] += ax[2] * s; };
      if (keys.has('KeyW')) step(fwd, v);
      if (keys.has('KeyS')) step(fwd, -v);
      if (keys.has('KeyD')) step(right, v);
      if (keys.has('KeyA')) step(right, -v);
      if (keys.has('KeyE')) cam.pos[1] += v;
      if (keys.has('KeyQ')) cam.pos[1] -= v;
      eye = cam.pos;
      target = [cam.pos[0] + fwd[0], cam.pos[1] + fwd[1], cam.pos[2] + fwd[2]];
    }

    const w = canvas.clientWidth, h = canvas.clientHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    gl.viewport(0, 0, canvas.width, canvas.height);

    const far = 160000;
    const near = followMode ? 15 : 20;
    const vp = mul(perspective(FOV, w / h, near, far), lookAt(eye, target, [0, 1, 0]));
    view.eye = eye; view.target = target;
    if (sky && net && net.clock) {
      const n = nightness(gameSeconds(net.clock, net.now()));
      const look = nightLook({ fog: fogBase, ambient: sky.ambient, sun: sky.sun }, n);
      for (let i = 0; i < 3; i++) fogColor[i] = look.fog[i];
      setSkyLight(look.ambient, look.sun);
      nightAlpha = 0.8 * n;
    }
    const fogStart = world.fog ? world.fog.start : far * 0.25;
    const fogEnd = world.fog ? world.fog.end : far * 0.92;

    // The camera's right and up, for cards that turn to face it.
    const f = [target[0] - eye[0], target[1] - eye[1], target[2] - eye[2]];
    const fl = Math.hypot(...f) || 1;
    const r = [-f[2] / fl, 0, f[0] / fl];
    const rl = Math.hypot(...r) || 1;
    const camRight = r.map((x) => x / rl);
    const camUp = [
      (camRight[1] * f[2] - camRight[2] * f[1]) / fl,
      (camRight[2] * f[0] - camRight[0] * f[2]) / fl,
      (camRight[0] * f[1] - camRight[1] * f[0]) / fl,
    ];
    // Everything that stands in the world, drawn with a given camera: the
    // player's for the picture, the sun's for the shadow map.
    const drawWorld = (viewProj, light, shadowPass) => {
      const ctx = { viewProj, camPos: eye, camRight, camUp, fogColor, fogStart, fogEnd, light, shadowPass, time: now / 1000 };
      world.drawGround({ viewProj, light, shadowPass, eye, fogColor, fogStart, fogEnd, wireframe, detailOn });
      if (props) props.draw(ctx);
      // Grass casts no shadow: a few inches of blades would only speckle
      // the ground the map already darkens.
      if (grass && grassOn && !shadowPass) grass.draw(ctx);
      // The character goes in before the water so a submerged figure is
      // tinted by the translucent surface rather than drawn over it.
      // A hidden player sees themselves translucent, held items with them.
      const hiddenSelf = net && net.effects && net.effects.list.some((e) => e.k === 'stealth');
      const placed = { ...ctx, model: charModel, ...(hiddenSelf ? { alpha: 0.4 } : {}) };
      const eq = dressed && net && remote ? net.eq : null;
      const look = eq && eq.length ? remote.gear.lookFor(selfGear, eq, char) : null;
      const skin = welcome && (welcome.fc || welcome.hc) && remote
        ? skinFor(remote.looks.table, welcome.rc || 0, !!welcome.fm, welcome.fc || 0, welcome.hc || 0) : null;
      char.draw({ ...placed, ...(look ? { look } : {}), ...(skin ? { skin } : {}) });
      if (eq && eq.length) {
        // A held piece that cannot be drawn must not cost you your body.
        try { remote.gear.draw(selfGear, eq, char.skeleton, placed); } catch (e) { net.eq = []; console.warn('held item cannot be drawn:', e.message); }
      }
      if (npcs) npcs.draw(ctx);
      if (remote) remote.draw(ctx);
      // Particles cast no shadow, and go in last, over everything solid.
      if (particles && !shadowPass) particles.draw(ctx);
      if (spellfx && !shadowPass) spellfx.draw(ctx, locateFx);
    };

    // Inside, the zone's own lights nearest the eye; after dark (and always
    // inside), the lit torches of the players in view, yours among them.
    {
      const zoneLights = world.lightsNear ? world.lightsNear(eye) : [];
      let torches = [];
      if (net) {
        const indoor = world.kind !== 'outdoor';
        const strength = torchStrength(indoor || !net.clock ? 0 : nightness(gameSeconds(net.clock, net.now())), indoor);
        if (strength > 0) {
          const bearers = [];
          if (net.me.torch) bearers.push({ x: player.x, y: player.y, h: playerGround });
          for (const r of net.ents.values()) {
            if (r.k === 'p' && r.torch) bearers.push({ x: r.x, y: r.y, h: r.posture === 'air' || r.posture === 'swim' ? r.z : groundAt(r.x, r.y, r.z) });
          }
          torches = torchLights(bearers, strength, eye);
        }
      }
      if (world.lightsNear || torches.length) setPointLights(nearestLights([zoneLights, torches], eye));
      else setPointLights([]);
    }

    // --- shadow pass ---
    // Centred on the player, or under the free camera.
    let light = null;
    if (shadows && shadowsOn) {
      const c = followMode ? [player.x, playerGround, player.y] : [eye[0], groundAt(eye[0], eye[2], eye[1]), eye[2]];
      const l = shadows.begin(c);
      drawWorld(l.viewProj, null, true);
      shadows.end();
      gl.viewport(0, 0, canvas.width, canvas.height);
      light = l;
    }

    // Cleared here, after the shadow pass, which draws to its own target.
    gl.clearColor(fogColor[0], fogColor[1], fogColor[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (sky) sky.draw({ f: f.map((x) => x / fl), s: camRight, u: camUp }, FOV, w / h, SUN_DIR, now / 1000);
    if (darken) darken.draw(nightAlpha);
    drawWorld(vp, light, false);
    // The target's ring: gold when selected, red while it is a fight.
    const tgt = combat && combat.target;
    if (tgt && !tgt.gone) {
      const hostile = combat.attacking || tgt.fight === player || (net && tgt.fight);
      const color = tgt.dead ? [0.55, 0.55, 0.55] : hostile ? [0.95, 0.25, 0.2] : [1.0, 0.82, 0.25];
      ring.draw(vp, tgt.x, tgt.y, tgt.body * 1.15 + 10, groundAt, color, now / 1000);
    }

    const gtp = net && net.me && net.me.gt;
    if (gtp && ring) ring.draw(vp, gtp.x, gtp.y, 48, groundAt, [0.4, 0.85, 1.0], now / 1000);

    world.drawWater({ vp, eye, fogColor, fogStart, fogEnd, time: now / 1000 });
    if (net) updateLabels(vp);
    gl.bindVertexArray(null);

    fpsAccum += dt; fpsFrames++;
    if (fpsAccum >= 0.5) {
      $('i-fps').textContent = Math.round(fpsFrames / fpsAccum) + '  (speed ' + Math.round(cam.speed) + 'u/s)';
      fpsAccum = 0; fpsFrames = 0;
    }
    $('i-pos').textContent = followMode
      ? 'cell ' + (player.x / cell).toFixed(1) + ', ' + (player.y / cell).toFixed(1) +
        '  ground ' + Math.round(playerGround) + 'u'
      : cam.pos.map((n) => Math.round(n)).join(', ');
    $('i-gait').textContent = (player.gait
      ? Math.round(player.gait) + ' u/s ' +
        (player.gait >= SPRINT ? '(sprint)' : player.gait <= WALK ? '(walk)' : '(run)')
      : 'idle') +
      (player.clip
        ? '  · ' + (anim.prev
            ? anim.prev + ' → ' + anim.cur + ' ' + Math.round(anim.fade * 100) + '%'
            : anim.cur + '.kfa') + (anim.act ? ' + ' + anim.act + (anim.upper ? ' (upper)' : '') : '')
        : '  · procedural');
    $('i-mode').textContent = followMode ? 'third person' : 'free fly';
    if (combat) {
      const bar = (el, hp, max) => {
        const f = Math.max(0, hp / max);
        el.firstElementChild.style.width = (100 * f).toFixed(1) + '%';
        el.classList.toggle('low', f < 0.5 && f >= 0.25);
        el.classList.toggle('crit', f < 0.25);
      };
      $('you-name').textContent = char.manifest.title || 'You';
      $('you-hp').textContent = player.dead ? 'dead' : Math.ceil(player.hp) + ' / ' + player.maxHp;
      bar($('you-bar'), player.hp, player.maxHp);
      const t = combat.target, box = $('target-box');
      box.classList.toggle('on', !!t);
      if (t) {
        $('tgt-name').textContent = t.name + (combat.attacking && !t.dead ? ' (attacking)' : '');
        if (net) $('tgt-name').style.color = t.foe ? '#ff6a5c' : t.isPlayer ? '#9fe3ff' : t.friendly ? '#c8d0da' : conColor(t.level, net.me.level);
        $('tgt-hp').textContent = t.dead ? 'dead'
          : (net ? Math.round(t.hp * 100) + '%' : Math.ceil(t.hp) + ' / ' + t.maxHp) + '  ·  ' + Math.round(Math.hypot(t.x - player.x, t.y - player.y)) + 'u';
        bar($('tgt-bar'), t.hp, t.maxHp);
        box.classList.toggle('engaged', combat.attacking);
      }
    }
    if (npcs) {
      $('i-npc').textContent = npcs.npcs.length + ' placed, ' + npcs.drawn + ' in view, ' +
        npcs.types.size + ' kinds' + (npcs.gearSkipped ? ', ' + npcs.gearSkipped + ' worn pieces not drawn' : '');
    }

    // A draw WebGL refuses leaves nothing behind but this, so say so once:
    // the terrain went missing that way in every zone without ground detail.
    if (!glChecked) {
      glChecked = true;
      const err = gl.getError();
      if (err) console.warn('WebGL error 0x' + err.toString(16) + ' in the first frame of zone ' + ZONE_NUM);
      loading.done();
    }

    requestAnimationFrame(frame);
  }
  let glChecked = false;
  requestAnimationFrame(frame);
}

function bindAttrib(gl, loc, data, size) {
  const b = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
  return b;
}

function uniforms(gl, prog, names) {
  const o = {};
  for (const n of names) o[n] = gl.getUniformLocation(prog, n);
  return o;
}

async function fetchJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('GET ' + url + ' -> ' + r.status + ' ' + r.statusText);
  return r.json();
}

async function fetchBuffer(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('GET ' + url + ' -> ' + r.status + ' ' + r.statusText);
  return r.arrayBuffer();
}

function loadImage(url) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('failed to load image ' + url));
    im.src = url;
  });
}

main().catch((e) => fail(e && e.stack ? e.stack : String(e)));
