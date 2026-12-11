// grass.js – grass tufts and flowers near the camera. The grass waves in the wind.
// Grass is made in squares (chunks) only when the camera comes close.
import * as THREE from 'three';
import { CFG } from '../config.js';
import { rng, fbm } from '../noise.js';
import { getHeight, normalAt, colorAt, PADS, WATER_Y, lakeMask } from './terrain.js';

const CH = 30;          // size of one grass square in meters
const SHOW_R = 75;      // grass is shown this far from the camera

export const windTime = { value: 0 };

function bladeGeo() {
  // three crossed, pointed blades
  const pos = [], col = [], nor = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI;
    const cx = Math.cos(a), cz = Math.sin(a);
    const w = 0.1, h = 0.42 + k * 0.07;
    const pts = [[-w, 0], [w, 0], [0, h]];
    for (const [s, y] of pts) {
      pos.push(cx * s, y, cz * s);
      const b = y > 0 ? 1.15 : 0.55;
      col.push(b, b, b);
      nor.push(0, 1, 0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

function makeMaterial(sway) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = windTime;
    sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vec4 wp = instanceMatrix[3];
       float sway = sin(uWind * 1.8 + wp.x * 0.35 + wp.z * 0.21) * 0.6 + sin(uWind * 3.1 + wp.x * 0.9) * 0.25;
       transformed.x += sway * ${sway.toFixed(2)} * position.y;
       transformed.z += sway * ${(sway * 0.6).toFixed(2)} * position.y;`,
    );
  };
  return m;
}

export function buildGrass(scene) {
  const geo = bladeGeo();
  const flowerGeo = new THREE.OctahedronGeometry(0.09, 0);
  flowerGeo.translate(0, 0.5, 0);
  const mat = makeMaterial(0.25);
  const fmat = makeMaterial(0.2);
  fmat.vertexColors = false;
  const chunks = new Map();
  const FLOWERS = [0xffffff, 0xffe066, 0xff8fab, 0xb197fc, 0xff6b6b];
  let density = 1;

  function build(ix, iz) {
    const r = rng(ix * 928371 + iz * 1237 + 5);
    const n = Math.floor(1100 * density);
    const im = new THREE.InstancedMesh(geo, mat, n);
    const fl = new THREE.InstancedMesh(flowerGeo, fmat, Math.floor(n / 10));
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    let k = 0, f = 0;
    for (let i = 0; i < n * 2 && k < n; i++) {
      const x = (ix + r()) * CH, z = (iz + r()) * CH;
      if (Math.hypot(x, z) > CFG.PLAY_R + 15) continue;
      const meadow = fbm(x * 0.02, z * 0.02, 2);
      if (r() > 0.45 + meadow * 0.6) continue;
      let onPad = false;
      for (const p of PADS) if ((x - p.x) ** 2 + (z - p.z) ** 2 < (p.r * 0.6) ** 2) onPad = true;
      if (onPad) continue;
      const h = getHeight(x, z);
      if (h < WATER_Y + 0.7 || lakeMask(x, z) > 0.3) continue;
      const ny = normalAt(x, z).y;
      if (ny < 0.86) continue;
      q.setFromAxisAngle(up, r() * 6.28);
      const sz = 0.7 + r() * 0.8;
      s.set(sz, sz * (0.8 + meadow * 0.5), sz);
      v.set(x, h - 0.05, z);
      m4.compose(v, q, s);
      im.setMatrixAt(k, m4);
      colorAt(x, z, h, ny, c).multiplyScalar(1.08);
      im.setColorAt(k, c);
      k++;
      if (f < fl.count && r() < 0.06 + Math.max(0, meadow) * 0.15) {
        v.y = h - 0.1 + r() * 0.15;
        s.setScalar(0.8 + r() * 0.6);
        m4.compose(v, q, s);
        fl.setMatrixAt(f, m4);
        fl.setColorAt(f, c.set(FLOWERS[Math.floor(r() * FLOWERS.length)]));
        f++;
      }
    }
    im.count = k;
    fl.count = f;
    im.receiveShadow = true;
    fl.receiveShadow = true;
    im.computeBoundingSphere();
    fl.computeBoundingSphere();
    const g = new THREE.Group();
    g.add(im);
    if (f > 0) g.add(fl);
    scene.add(g);
    return g;
  }

  return {
    setDensity(d) {
      if (d === density) return;
      density = d;
      for (const g of chunks.values()) { scene.remove(g); g.children.forEach((c) => c.dispose()); }
      chunks.clear();
    },
    // Show grass around the point p, and make at most 2 new squares per frame
    update(p) {
      if (density <= 0) { for (const g of chunks.values()) g.visible = false; return; }
      let built = 0;
      const cx = Math.floor(p.x / CH), cz = Math.floor(p.z / CH), n = Math.ceil(SHOW_R / CH);
      for (const g of chunks.values()) g.visible = false;
      for (let ix = cx - n; ix <= cx + n; ix++) for (let iz = cz - n; iz <= cz + n; iz++) {
        const mx = (ix + 0.5) * CH - p.x, mz = (iz + 0.5) * CH - p.z;
        if (mx * mx + mz * mz > (SHOW_R + CH * 0.7) ** 2) continue;
        const key = ix + ',' + iz;
        let g = chunks.get(key);
        if (!g) {
          if (built >= 2) continue;
          g = build(ix, iz);
          chunks.set(key, g);
          built++;
        }
        g.visible = true;
      }
    },
  };
}
