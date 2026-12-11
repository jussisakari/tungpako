// water.js – the lake. A shiny surface whose little waves move.
import * as THREE from 'three';
import { LAKE, WATER_Y } from './terrain.js';

function makeNormalMap() {
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(S, S);
  // Waves made of sines with whole-number sizes, so the picture tiles without seams
  const waves = [];
  for (let i = 0; i < 9; i++) waves.push([1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6), Math.random() * 6.28, 1 / (i + 2)]);
  const hgt = (x, y) => {
    let v = 0;
    for (const [a, b, ph, amp] of waves) v += Math.sin(((x * a + y * b) / S) * Math.PI * 2 + ph) * amp;
    return v;
  };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = hgt(x + 1, y) - hgt(x - 1, y), dy = hgt(x, y + 1) - hgt(x, y - 1);
    const n = new THREE.Vector3(-dx * 3, -dy * 3, 1).normalize();
    const i = (y * S + x) * 4;
    img.data[i] = (n.x * 0.5 + 0.5) * 255;
    img.data[i + 1] = (n.y * 0.5 + 0.5) * 255;
    img.data[i + 2] = (n.z * 0.5 + 0.5) * 255;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(10, 10);
  return t;
}

export function buildWater(scene) {
  const nm = makeNormalMap();
  const m = new THREE.MeshStandardMaterial({
    color: 0x2c6d82, roughness: 0.06, metalness: 0.15, transparent: true, opacity: 0.84,
    normalMap: nm, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 1.4,
  });
  const g = new THREE.CircleGeometry(LAKE.r * 1.45, 72);
  g.rotateX(-Math.PI / 2);
  const w = new THREE.Mesh(g, m);
  w.position.set(LAKE.x, WATER_Y, LAKE.z);
  w.receiveShadow = true;
  scene.add(w);
  return {
    update(dt) {
      nm.offset.x += dt * 0.012;
      nm.offset.y += dt * 0.007;
    },
  };
}
