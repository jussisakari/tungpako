// nature.js – trees, bushes and rocks. There are thousands, so each kind is
// drawn with "instancing": one shape, many places. The world is cut into big
// pieces (chunks) so the computer only draws the pieces the camera can see.
import * as THREE from 'three';
import { CFG } from '../config.js';
import { rng, fbm, noise2 } from '../noise.js';
import { mergeColored } from '../util.js';
import { getHeight, normalAt, PADS, WATER_Y, lakeMask } from './terrain.js';
import { colliders, canopies } from '../grid.js';

const CHUNK = 200;

function pineGeo() {
  const parts = [];
  const trunk = new THREE.CylinderGeometry(0.18, 0.32, 2.2, 6); trunk.translate(0, 1.1, 0);
  parts.push([trunk, 0x5b3a22]);
  const layers = [[2.3, 3.2, 2.7], [1.8, 2.9, 4.3], [1.25, 2.5, 5.8], [0.7, 1.8, 7.0]];
  for (const [r, h, y] of layers) {
    const c = new THREE.ConeGeometry(r, h, 8); c.translate(0, y, 0);
    parts.push([c, y > 5 ? 0x2f6b3a : 0x285e33]);
  }
  return mergeColored(parts);
}
function leafyGeo() {
  const parts = [];
  const trunk = new THREE.CylinderGeometry(0.2, 0.35, 3, 6); trunk.translate(0, 1.5, 0);
  parts.push([trunk, 0x6b4a2e]);
  const blobs = [[0, 4.4, 0, 2.3, 0x4d8a2f], [1.2, 3.8, 0.5, 1.5, 0x5a9a34], [-1.0, 3.9, -0.6, 1.6, 0x447d2a], [0.2, 5.6, -0.3, 1.5, 0x5d9e36]];
  for (const [x, y, z, r, c] of blobs) {
    const s = new THREE.IcosahedronGeometry(r, 1); s.translate(x, y, z);
    parts.push([s, c]);
  }
  return mergeColored(parts);
}
function birchGeo() {
  const parts = [];
  const trunk = new THREE.CylinderGeometry(0.12, 0.2, 5, 6); trunk.translate(0, 2.5, 0);
  parts.push([trunk, 0xe8e4da]);
  for (let i = 0; i < 4; i++) {
    const b = new THREE.CylinderGeometry(0.205, 0.205, 0.12, 6); b.translate(0, 0.8 + i * 1.1, 0);
    parts.push([b, 0x2a2a2a]);
  }
  const crown = new THREE.IcosahedronGeometry(1.5, 1); crown.scale(1, 1.6, 1); crown.translate(0, 5.6, 0);
  parts.push([crown, 0x8cb043]);
  return mergeColored(parts);
}
function bushGeo() {
  const parts = [];
  for (const [x, y, z, r] of [[0, 0.5, 0, 0.8], [0.6, 0.4, 0.2, 0.55], [-0.5, 0.4, -0.2, 0.6]]) {
    const s = new THREE.IcosahedronGeometry(r, 1); s.translate(x, y, z);
    parts.push([s, 0x3f7a2c]);
  }
  return mergeColored(parts);
}
function rockGeo() {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.attributes.position;
  const r = rng(42);
  // make it lumpy; the same corner must move the same way, so use the position as the key
  const moved = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = p.getX(i).toFixed(3) + ',' + p.getY(i).toFixed(3) + ',' + p.getZ(i).toFixed(3);
    let s = moved.get(k);
    if (s === undefined) moved.set(k, (s = 0.75 + r() * 0.45));
    p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 0.7, p.getZ(i) * s);
  }
  g.computeVertexNormals();
  return mergeColored([[g, 0x8a8781]]);
}

// Is this a good place for a tree?
function freeSpot(x, z, margin) {
  for (const p of PADS) if ((x - p.x) ** 2 + (z - p.z) ** 2 < (p.r + margin) ** 2) return false;
  if (lakeMask(x, z) > 0.02) return false;
  return true;
}

export function buildNature(scene) {
  const r = rng(CFG.SEED * 31);
  const kinds = {
    pine: { geo: pineGeo(), list: [] },
    leafy: { geo: leafyGeo(), list: [] },
    birch: { geo: birchGeo(), list: [] },
    bush: { geo: bushGeo(), list: [] },
    rock: { geo: rockGeo(), list: [] },
  };
  const R = CFG.PLAY_R;

  // Trees: forests where the forest-noise is high, single trees elsewhere
  let tries = 0, trees = 0;
  while (trees < 2600 && tries < 60000) {
    tries++;
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * (R + 150);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const forest = fbm(x * 0.006 + 100, z * 0.006, 3);
    const want = d > R + 10 ? 0.35 : forest > 0.12 ? 0.9 : 0.04;
    if (r() > want) continue;
    if (!freeSpot(x, z, 4)) continue;
    const h = getHeight(x, z);
    if (h < WATER_Y + 1.2 || h > 85) continue;
    const ny = normalAt(x, z).y;
    if (ny < 0.72) continue;
    const kind = h > 40 ? 'pine' : forest > 0.3 ? (r() < 0.75 ? 'pine' : 'birch') : r() < 0.55 ? 'leafy' : r() < 0.5 ? 'birch' : 'pine';
    const s = 0.75 + r() * 0.65;
    kinds[kind].list.push({ x, y: h - 0.2, z, s, rot: r() * 6.28, tilt: (r() - 0.5) * 0.08 });
    if (d < R + 5) {
      colliders.addCircle(x, z, 0.45 * s);
      const leaf = kind === 'pine' ? [2.2, 1.2, 8.5] : kind === 'leafy' ? [2.6, 2.2, 7.2] : [1.6, 3.8, 8];
      canopies.addCircle(x, z, leaf[0] * s, { y0: h + leaf[1] * s, y1: h + leaf[2] * s });
    }
    trees++;
  }
  // Bushes
  for (let i = 0; i < 900; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * R;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (!freeSpot(x, z, 2)) continue;
    const h = getHeight(x, z);
    if (h < WATER_Y + 0.8) continue;
    kinds.bush.list.push({ x, y: h - 0.1, z, s: 0.7 + r() * 0.8, rot: r() * 6.28, tilt: 0 });
  }
  // Rocks: more of them near the mountains
  for (let i = 0; i < 1400; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * (R + 120);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (d < R - 40 && r() < 0.55) continue;
    if (!freeSpot(x, z, 1)) continue;
    const h = getHeight(x, z);
    const s = d > R ? 1.5 + r() * 3.5 : 0.4 + r() * 1.6;
    kinds.rock.list.push({ x, y: h - s * 0.2, z, s, rot: r() * 6.28, tilt: (r() - 0.5) * 0.4 });
    if (d < R + 5 && s > 0.6) colliders.addCircle(x, z, 0.8 * s);
  }

  // Make one instanced mesh per kind per chunk
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 });
  const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  const col = new THREE.Color();
  let count = 0;
  for (const [name, k] of Object.entries(kinds)) {
    const chunks = new Map();
    for (const t of k.list) {
      const key = Math.floor(t.x / CHUNK) + ',' + Math.floor(t.z / CHUNK);
      if (!chunks.has(key)) chunks.set(key, []);
      chunks.get(key).push(t);
    }
    for (const list of chunks.values()) {
      const im = new THREE.InstancedMesh(k.geo, name === 'rock' ? rockMat : material, list.length);
      list.forEach((t, i) => {
        e.set(t.tilt, t.rot, t.tilt * 0.5);
        q.setFromEuler(e);
        v.set(t.x, t.y, t.z);
        sc.set(t.s, t.s * (name === 'rock' ? 1 : 0.9 + noise2(t.x, t.z) * 0.15 + 0.1), t.s);
        m4.compose(v, q, sc);
        im.setMatrixAt(i, m4);
        // every tree a little different in color
        col.setHSL(0, 0, 1);
        col.offsetHSL((r() - 0.5) * 0.05, (r() - 0.5) * 0.2, (r() - 0.5) * 0.18);
        im.setColorAt(i, col);
      });
      im.castShadow = true;
      im.receiveShadow = true;
      im.computeBoundingSphere();
      scene.add(im);
      count += list.length;
    }
  }
  return { count };
}
