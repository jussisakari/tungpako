// terrain.js – the ground: gentle hills in the middle, a lake, and a ring of
// high mountains around everything. getHeight(x, z) tells how high the ground is.
import * as THREE from 'three';
import { CFG } from '../config.js';
import { fbm, noise2 } from '../noise.js';
import { smoothstep, lerp, canvasTexture } from '../util.js';

// Flat places for the village, the windmill and so on
export const PADS = [
  { id: 'lobby', x: 0, z: 0, r: 16 },
  { id: 'village', x: -115, z: 75, r: 62 },
  { id: 'windmill', x: 70, z: 200, r: 24 },
  { id: 'ruins', x: -200, z: -150, r: 42 },
  { id: 'farm', x: 215, z: 95, r: 48 },
  { id: 'camp', x: -40, z: -240, r: 26 },
];
export const LAKE = { x: 150, z: -125, r: 62 };

// The hills without the flat places and the lake
function baseHeight(x, z) {
  let h = fbm(x * 0.0035, z * 0.0035, 4) * 8 + fbm(x * 0.015 + 50, z * 0.015, 3) * 1.3;
  const r = Math.hypot(x, z);
  const m = smoothstep(CFG.PLAY_R - 25, CFG.PLAY_R + 100, r);
  if (m > 0) {
    const ridge = 1 - Math.abs(noise2(x * 0.0065, z * 0.0065));
    h += m * (35 + ridge * ridge * 130 + fbm(x * 0.022, z * 0.022, 3) * 18);
    h += smoothstep(CFG.PLAY_R + 100, 700, r) * 90;
  }
  return h;
}

for (const p of PADS) p.h = baseHeight(p.x, p.z);
// The water level: a bit lower than the lowest ground around the lake, so it never spills
{
  let low = Infinity;
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    for (const k of [1.05, 1.25, 1.5]) low = Math.min(low, baseHeight(LAKE.x + Math.cos(a) * LAKE.r * k, LAKE.z + Math.sin(a) * LAKE.r * k));
  }
  LAKE.level = low - 0.8;
}
export const WATER_Y = LAKE.level;

// How far inside the lake a point is (1 = deep inside, 0 = on land)
export function lakeMask(x, z) {
  const dx = x - LAKE.x, dz = z - LAKE.z;
  const d = Math.hypot(dx, dz);
  if (d > LAKE.r * 1.5) return 0;
  const wob = 1 + 0.18 * noise2(x * 0.025, z * 0.025);
  return 1 - smoothstep(0.55, 1.05, d / (LAKE.r * wob));
}

export function getHeight(x, z) {
  let h = baseHeight(x, z);
  for (const p of PADS) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r) h = lerp(h, p.h, 1 - smoothstep(p.r * 0.55, p.r, d));
  }
  const lm = lakeMask(x, z);
  if (lm > 0) h = lerp(h, Math.min(h, WATER_Y - 3.5), lm);
  return h;
}

// Is this point in the lake? (margin = how far from the water's edge counts as wet)
export function isWet(x, z, margin = 0.1) {
  return lakeMask(x, z) > 0 && getHeight(x, z) < WATER_Y + margin;
}

// Which way the ground faces (y close to 1 = flat, small = steep)
const _n = new THREE.Vector3();
export function normalAt(x, z) {
  const e = 1.5;
  _n.set(getHeight(x - e, z) - getHeight(x + e, z), 2 * e, getHeight(x, z - e) - getHeight(x, z + e));
  return _n.normalize();
}

// ---------------------------------------------------------------------------
// Ground colors
// ---------------------------------------------------------------------------
const C = {
  grass1: new THREE.Color(0x5f9e35), grass2: new THREE.Color(0x3f7f2a),
  dry: new THREE.Color(0xa3a845), dirt: new THREE.Color(0x8a6a44),
  sand: new THREE.Color(0xd8c48e), wetSand: new THREE.Color(0x8c7a55),
  rock: new THREE.Color(0x7d7a74), rockDark: new THREE.Color(0x5a5854),
  snow: new THREE.Color(0xf4f7fb),
};
const _t = new THREE.Color();
export function colorAt(x, z, h, ny, out) {
  const n = noise2(x * 0.02, z * 0.02) * 0.5 + 0.5;
  out.copy(C.grass1).lerp(C.grass2, n);
  const dry = smoothstep(0.25, 0.55, fbm(x * 0.007 + 9, z * 0.007, 3));
  out.lerp(C.dry, dry * 0.7);
  // trodden ground in the middle of the flat places
  for (const p of PADS) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r * 0.75) {
      const k = (1 - smoothstep(p.r * 0.25, p.r * 0.75, d)) * (0.55 + 0.45 * noise2(x * 0.15, z * 0.15));
      out.lerp(C.dirt, Math.max(0, k) * (p.id === 'lobby' ? 0.3 : 0.75));
    }
  }
  // the lake shore
  if (h < WATER_Y + 1.2 && lakeMask(x, z) > 0) {
    out.lerp(h < WATER_Y ? C.wetSand : C.sand, smoothstep(WATER_Y + 1.2, WATER_Y + 0.2, h));
  }
  // steep rock and mountain rock
  const r = Math.hypot(x, z);
  const rockK = Math.max(smoothstep(0.86, 0.68, ny), smoothstep(CFG.PLAY_R + 20, CFG.PLAY_R + 90, r) * 0.85);
  if (rockK > 0) {
    _t.copy(C.rock).lerp(C.rockDark, noise2(x * 0.05, z * 0.05) * 0.5 + 0.5);
    out.lerp(_t, rockK);
  }
  // snow on the high tops
  const snow = smoothstep(95, 120, h + noise2(x * 0.03, z * 0.03) * 14) * smoothstep(0.45, 0.7, ny);
  if (snow > 0) out.lerp(C.snow, snow);
  return out;
}

// ---------------------------------------------------------------------------
// The ground mesh
// ---------------------------------------------------------------------------
export function buildTerrain() {
  const S = CFG.WORLD_SIZE, N = 300;
  const g = new THREE.PlaneGeometry(S, S, N, N);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, getHeight(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const nrm = g.attributes.normal;
  const col = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    colorAt(p.getX(i), p.getZ(i), p.getY(i), nrm.getY(i), c);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));

  // A small repeating picture adds detail when you look closely
  const detail = canvasTexture(256, 256, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      // tileable noise from sines
      const v = 0.86 + 0.07 * Math.sin(x * 0.2454 + Math.sin(y * 0.098) * 3) * Math.sin(y * 0.1963 + Math.sin(x * 0.073) * 2)
        + (Math.random() - 0.5) * 0.12;
      const k = Math.max(0, Math.min(255, v * 255));
      const i = (y * w + x) * 4;
      img.data[i] = k; img.data[i + 1] = k; img.data[i + 2] = k; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }, { repeat: [S / 6, S / 6] });

  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: detail, roughness: 0.95, metalness: 0 });
  const terrain = new THREE.Mesh(g, m);
  terrain.receiveShadow = true;
  return terrain;
}
