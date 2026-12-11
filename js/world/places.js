// places.js – the village, the windmill, the castle ruins, the farm, the camp,
// the pier on the lake and the lobby podium.
import * as THREE from 'three';
import { PADS, LAKE, WATER_Y, getHeight } from './terrain.js';
import { colliders } from '../grid.js';
import { mat, mesh, canvasTexture } from '../util.js';
import { rng } from '../noise.js';

const pad = (id) => PADS.find((p) => p.id === id);

// ----- pictures for walls and roofs -----
const roofTex = canvasTexture(128, 128, (c, w, h) => {
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 9; x++) {
    const ox = (y % 2) * 8;
    c.fillStyle = `rgba(0,0,0,${0.08 + Math.random() * 0.12})`;
    c.fillRect(x * 16 - ox, y * 16 + 12, 15, 4);
    c.fillStyle = `rgba(255,255,255,${Math.random() * 0.15})`;
    c.fillRect(x * 16 - ox + 2, y * 16 + 2, 11, 4);
  }
}, { repeat: [2, 2] });
const stoneTex = canvasTexture(256, 256, (c, w, h) => {
  c.fillStyle = '#6d6a64'; c.fillRect(0, 0, w, h);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 5; x++) {
    const ox = (y % 2) * 26;
    const g = 150 + Math.random() * 60;
    c.fillStyle = `rgb(${g},${g - 4},${g - 12})`;
    c.fillRect(x * 52 - ox + 2, y * 32 + 2, 48, 28);
  }
}, { repeat: [1, 1] });
const plankTex = canvasTexture(128, 128, (c, w, h) => {
  for (let x = 0; x < 8; x++) {
    const g = 200 + Math.random() * 55;
    c.fillStyle = `rgb(${g},${g},${g})`;
    c.fillRect(x * 16, 0, 15, h);
    c.fillStyle = 'rgba(0,0,0,0.25)';
    c.fillRect(x * 16 + 15, 0, 1, h);
  }
}, { repeat: [1, 1] });

function prismGeo(w, h, d) {
  // a roof: a triangle pushed along its length
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  g.translate(0, 0, -d / 2);
  return g;
}

// A house. rot is 0 or a quarter turn, so the box collider stays simple.
function house(scene, x, z, w, d, wall, roof, quarter) {
  const y = getHeight(x, z);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = quarter ? Math.PI / 2 : 0;
  const H = 3.6;
  mesh(new THREE.BoxGeometry(w, 0.5, d), mat(0x77736c), 0, -0.1, 0, g);              // foundation
  mesh(new THREE.BoxGeometry(w, H, d), mat(wall, { roughness: 0.9 }), 0, H / 2, 0, g);
  const roofM = new THREE.MeshStandardMaterial({ color: roof, map: roofTex, roughness: 0.7 });
  const r = mesh(prismGeo(w + 0.8, 2.4, d + 0.8), roofM, 0, H, 0, g);
  r.rotation.y = 0;
  mesh(new THREE.BoxGeometry(0.7, 2, 0.7), mat(0x8a4b3a), w * 0.25, H + 1.6, d * 0.2, g); // chimney
  // door and windows on the front
  mesh(new THREE.BoxGeometry(1.1, 2.1, 0.12), mat(0x6b3f22), 0, 1.05, d / 2 + 0.03, g);
  mesh(new THREE.SphereGeometry(0.06, 8, 6), mat(0xd4af37, { metalness: 0.8, roughness: 0.3 }), 0.38, 1.05, d / 2 + 0.12, g);
  const glass = mat(0x9fc6dd, { roughness: 0.1, metalness: 0.3, emissive: 0x1a2b38 });
  const frame = mat(0xffffff);
  for (const sx of [-1, 1]) {
    for (const [px, pz, ry] of [[sx * w * 0.3, d / 2 + 0.03, 0], [w / 2 + 0.03, sx * d * 0.22, Math.PI / 2], [-w / 2 - 0.03, sx * d * 0.22, Math.PI / 2]]) {
      const f = mesh(new THREE.BoxGeometry(1.1, 1.1, 0.1), frame, px, 2.1, pz, g);
      f.rotation.y = ry;
      const gl = mesh(new THREE.BoxGeometry(0.9, 0.9, 0.14), glass, px, 2.1, pz, g);
      gl.rotation.y = ry;
    }
  }
  scene.add(g);
  const hw = quarter ? d / 2 : w / 2, hd = quarter ? w / 2 : d / 2;
  colliders.addBox(x, z, hw + 0.2, hd + 0.2);
}

function barrel(scene, x, z) {
  const y = getHeight(x, z);
  const b = mesh(new THREE.CylinderGeometry(0.4, 0.4, 1, 12), mat(0x7a4f2b), x, y + 0.5, z);
  mesh(new THREE.TorusGeometry(0.41, 0.03, 4, 16), mat(0x333333, { metalness: 0.7 }), 0, 0.3, 0, b).rotation.x = Math.PI / 2;
  mesh(new THREE.TorusGeometry(0.41, 0.03, 4, 16), mat(0x333333, { metalness: 0.7 }), 0, -0.3, 0, b).rotation.x = Math.PI / 2;
  scene.add(b);
  colliders.addCircle(x, z, 0.45);
}
function crate(scene, x, z, s = 1) {
  const y = getHeight(x, z);
  const m = new THREE.MeshStandardMaterial({ color: 0xb08850, map: plankTex });
  scene.add(mesh(new THREE.BoxGeometry(s, s, s), m, x, y + s / 2, z));
  colliders.addBox(x, z, s / 2, s / 2);
}

function village(scene) {
  const p = pad('village');
  const houses = [
    [-26, -22, 7, 6, 0xf2e3c6, 0xa83a2c, 0], [0, -30, 8, 6, 0xdfe8f0, 0x3b5f8a, 0], [26, -20, 6, 6, 0xf6d6a8, 0x9c4a2a, 1],
    [32, 8, 7, 5, 0xe9c7c7, 0x7a3b3b, 1], [22, 30, 8, 6, 0xf2e3c6, 0x4f6b3a, 0], [-6, 34, 7, 6, 0xd9e6d0, 0xa83a2c, 0],
    [-32, 18, 6, 7, 0xf5efe0, 0x6b4a8a, 1], [-38, -4, 6, 5, 0xe4d2b0, 0x3b5f8a, 1],
  ];
  for (const [dx, dz, w, d, wall, roof, q] of houses) house(scene, p.x + dx, p.z + dz, w, d, wall, roof, q);
  // the well in the middle
  const y = getHeight(p.x, p.z);
  const well = new THREE.Group();
  well.position.set(p.x, y, p.z);
  mesh(new THREE.CylinderGeometry(1.3, 1.4, 1, 16, 1, true), new THREE.MeshStandardMaterial({ map: stoneTex, side: THREE.DoubleSide }), 0, 0.5, 0, well);
  mesh(new THREE.CircleGeometry(1.25, 16), mat(0x1d3b4a, { roughness: 0.1 }), 0, 0.3, 0, well).rotation.x = -Math.PI / 2;
  for (const sx of [-1, 1]) mesh(new THREE.BoxGeometry(0.15, 2.2, 0.15), mat(0x6b4a2e), sx * 1.1, 1.6, 0, well);
  mesh(prismGeo(3, 0.9, 2.2), mat(0xa83a2c), 0, 2.6, 0, well).rotation.y = Math.PI / 2;
  scene.add(well);
  colliders.addCircle(p.x, p.z, 1.5);
  const r = rng(11);
  for (let i = 0; i < 10; i++) {
    const a = r() * 6.28, d = 10 + r() * 8;
    if (r() < 0.5) barrel(scene, p.x + Math.cos(a) * d, p.z + Math.sin(a) * d);
    else crate(scene, p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, 0.8 + r() * 0.4);
  }
}

function windmill(scene) {
  const p = pad('windmill');
  const y = getHeight(p.x, p.z);
  const g = new THREE.Group();
  g.position.set(p.x, y, p.z);
  mesh(new THREE.CylinderGeometry(2.2, 3.3, 13, 12), mat(0xf3eee2, { roughness: 0.9 }), 0, 6.5, 0, g);
  mesh(new THREE.ConeGeometry(2.8, 3.5, 12), new THREE.MeshStandardMaterial({ color: 0x7a3b2c, map: roofTex }), 0, 14.7, 0, g);
  mesh(new THREE.BoxGeometry(1.4, 2.4, 0.2), mat(0x6b3f22), 0, 1.2, 3.1, g).rotation.x = -0.08;
  const hub = new THREE.Group();
  hub.position.set(0, 12, 2.6);
  g.add(hub);
  mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.8, 10), mat(0x444444), 0, 0, 0, hub).rotation.x = Math.PI / 2;
  const sail = new THREE.MeshStandardMaterial({ color: 0xfaf3e0, map: plankTex, side: THREE.DoubleSide });
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    hub.add(arm);
    mesh(new THREE.BoxGeometry(0.25, 8, 0.2), mat(0x5b3a22), 0, 4, 0.3, arm);
    mesh(new THREE.BoxGeometry(1.6, 6, 0.05), sail, 0.95, 4.6, 0.35, arm);
  }
  scene.add(g);
  colliders.addCircle(p.x, p.z, 3.4);
  return (dt) => { hub.rotation.z += dt * 0.6; };
}

function ruins(scene) {
  const p = pad('ruins');
  const sm = new THREE.MeshStandardMaterial({ color: 0xc9c2b4, map: stoneTex, roughness: 0.95 });
  const y = getHeight(p.x, p.z);
  const S = 15;
  // walls with gaps, some broken lower
  const walls = [
    [-S, 0, 0.8, 30, 4.5, [[-6, 4]]], [S, 0, 0.8, 30, 3, [[4, 5]]],
    [0, -S, 30, 0.8, 5, [[0, 5]]], [0, S, 30, 0.8, 2.2, [[-8, 4], [7, 3]]],
  ];
  for (const [wx, wz, w, d, h, gaps] of walls) {
    const len = Math.max(w, d), along = w > d;
    // cut the wall into pieces between the gaps
    let cuts = [[-len / 2, len / 2]];
    for (const [gc, gw] of gaps) {
      cuts = cuts.flatMap(([a, b]) => (gc - gw / 2 > a && gc + gw / 2 < b ? [[a, gc - gw / 2], [gc + gw / 2, b]] : [[a, b]]));
    }
    for (const [a, b] of cuts) {
      const l = b - a, c = (a + b) / 2;
      const hh = h * (0.7 + Math.random() * 0.3);
      const cx = p.x + wx + (along ? c : 0), cz = p.z + wz + (along ? 0 : c);
      const bw = along ? l : w, bd = along ? d : l;
      const m = mesh(new THREE.BoxGeometry(bw, hh, bd), sm, cx, y + hh / 2 - 0.3, cz);
      sm.map.repeat.set(1, 1);
      scene.add(m);
      colliders.addBox(cx, cz, bw / 2, bd / 2);
    }
  }
  // round towers in two corners
  for (const [tx, tz, th] of [[-S, -S, 11], [S, S, 6]]) {
    const t = mesh(new THREE.CylinderGeometry(2.6, 2.9, th, 14), sm, p.x + tx, y + th / 2 - 0.3, p.z + tz);
    scene.add(t);
    for (let i = 0; i < 7 && th > 8; i++) {
      const a = (i / 7) * Math.PI * 2;
      scene.add(mesh(new THREE.BoxGeometry(0.9, 1, 0.9), sm, p.x + tx + Math.cos(a) * 2.4, y + th, p.z + tz + Math.sin(a) * 2.4));
    }
    colliders.addCircle(p.x + tx, p.z + tz, 3);
  }
  // fallen stones
  const r = rng(5);
  for (let i = 0; i < 18; i++) {
    const s = 0.4 + r() * 0.8;
    const x = p.x + (r() - 0.5) * 40, z = p.z + (r() - 0.5) * 40;
    const b = mesh(new THREE.BoxGeometry(s * 1.4, s, s), sm, x, getHeight(x, z) + s * 0.4, z);
    b.rotation.set(r(), r() * 3, r());
    scene.add(b);
  }
}

function farm(scene) {
  const p = pad('farm');
  // the red barn
  const bx = p.x - 8, bz = p.z - 10;
  const y = getHeight(bx, bz);
  const g = new THREE.Group();
  g.position.set(bx, y, bz);
  const red = new THREE.MeshStandardMaterial({ color: 0xa3242a, map: plankTex, roughness: 0.85 });
  mesh(new THREE.BoxGeometry(12, 6, 9), red, 0, 3, 0, g);
  const rf = mesh(prismGeo(9.8, 4, 12.8), new THREE.MeshStandardMaterial({ color: 0x4a4a4a, map: roofTex }), 0, 6, 0, g);
  rf.rotation.y = Math.PI / 2;
  mesh(new THREE.BoxGeometry(4, 4.5, 0.15), mat(0xf5f0e6), 0, 2.25, 4.53, g);
  mesh(new THREE.BoxGeometry(3.4, 3.9, 0.2), red, 0, 2.1, 4.56, g);
  scene.add(g);
  colliders.addBox(bx, bz, 6.2, 4.7);
  // silo
  const sx = p.x + 2, sz = p.z - 16;
  const sy = getHeight(sx, sz);
  scene.add(mesh(new THREE.CylinderGeometry(2.4, 2.4, 11, 16), mat(0xb8c2c8, { metalness: 0.5, roughness: 0.4 }), sx, sy + 5.5, sz));
  scene.add(mesh(new THREE.SphereGeometry(2.4, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x8f9aa1, { metalness: 0.6, roughness: 0.4 }), sx, sy + 11, sz));
  colliders.addCircle(sx, sz, 2.5);
  // haybales lying in the field
  const hay = mat(0xd9b65a, { roughness: 1 });
  const r = rng(9);
  for (let i = 0; i < 12; i++) {
    const x = p.x + 5 + r() * 30 - 10, z = p.z + 4 + r() * 28;
    const b = mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.3, 16), hay, x, getHeight(x, z) + 0.75, z);
    b.rotation.z = Math.PI / 2;
    b.rotation.y = r() * 3;
    scene.add(b);
    colliders.addCircle(x, z, 0.85);
  }
  // fence around the field
  const wood = mat(0x8a6a44);
  for (let i = -16; i <= 16; i += 2) {
    for (const [x, z] of [[p.x + i, p.z + 40], [p.x + i, p.z - 2]]) {
      if (Math.abs(i) < 3 && z > p.z + 30) continue;   // a gate
      scene.add(mesh(new THREE.BoxGeometry(0.15, 1.2, 0.15), wood, x, getHeight(x, z) + 0.6, z));
      scene.add(mesh(new THREE.BoxGeometry(2, 0.1, 0.06), wood, x + 1, getHeight(x, z) + 0.9, z));
    }
  }
}

function camp(scene) {
  const p = pad('camp');
  const y = getHeight(p.x, p.z);
  const colors = [0xf4a261, 0x2a9d8f, 0xe76f51, 0x457b9d];
  colors.forEach((c, i) => {
    const a = (i / colors.length) * Math.PI * 2 + 0.4;
    const x = p.x + Math.cos(a) * 8, z = p.z + Math.sin(a) * 8;
    const t = mesh(new THREE.ConeGeometry(2, 2.4, 4), mat(c, { roughness: 0.8 }), x, getHeight(x, z) + 1.2, z);
    t.rotation.y = a;
    scene.add(t);
    colliders.addCircle(x, z, 1.6);
  });
  // the campfire with glowing flames
  const fire = new THREE.Group();
  fire.position.set(p.x, y, p.z);
  for (let i = 0; i < 5; i++) {
    const l = mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.2, 6), mat(0x4a2e1a), 0, 0.15, 0, fire);
    l.rotation.set(Math.PI / 2, 0, (i / 5) * Math.PI);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    mesh(new THREE.DodecahedronGeometry(0.22), mat(0x777777), Math.cos(a) * 0.85, 0.1, Math.sin(a) * 0.85, fire);
  }
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.1, 8), new THREE.MeshStandardMaterial({ color: 0xffa13d, emissive: 0xff6a00, emissiveIntensity: 2.5 }));
  flame.position.y = 0.65;
  const flame2 = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.7, 8), new THREE.MeshStandardMaterial({ color: 0xfff1a8, emissive: 0xffd34d, emissiveIntensity: 3 }));
  flame2.position.y = 0.5;
  fire.add(flame, flame2);
  scene.add(fire);
  colliders.addCircle(p.x, p.z, 1);
  // log benches
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 1.2;
    const x = p.x + Math.cos(a) * 3.2, z = p.z + Math.sin(a) * 3.2;
    const b = mesh(new THREE.CylinderGeometry(0.3, 0.3, 2.2, 8), mat(0x6b4a2e), x, getHeight(x, z) + 0.3, z);
    b.rotation.set(0, -a, Math.PI / 2);
    scene.add(b);
  }
  return (t) => {
    const k = 1 + Math.sin(t * 13) * 0.08 + Math.sin(t * 7.3) * 0.06;
    flame.scale.set(1, k, 1);
    flame2.scale.set(1, 2 - k, 1);
  };
}

function pier(scene) {
  // a wooden pier from the shore into the lake
  const dir = new THREE.Vector2(-1, 0.25).normalize();
  const wood = new THREE.MeshStandardMaterial({ color: 0x9b7653, map: plankTex });
  const start = LAKE.r * 0.95;
  for (let i = 0; i < 9; i++) {
    const d = start - i * 2;
    const x = LAKE.x + dir.x * d, z = LAKE.z + dir.y * d;
    const pl = mesh(new THREE.BoxGeometry(2, 0.15, 2.4), wood, x, WATER_Y + 0.6, z);
    pl.rotation.y = Math.atan2(dir.x, dir.y) + Math.PI / 2;
    scene.add(pl);
    for (const s of [-1, 1]) scene.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 3, 6), mat(0x5b3a22), x + dir.y * s * 1.1, WATER_Y - 0.8, z - dir.x * s * 1.1));
  }
  // a little rowing boat
  const bx = LAKE.x + dir.x * (start - 20), bz = LAKE.z + dir.y * (start - 20) + 4;
  const boat = new THREE.Group();
  boat.position.set(bx, WATER_Y + 0.1, bz);
  const hull = mesh(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat(0xc0392b), 0, 0.4, 0, boat);
  hull.scale.set(1.1, 0.5, 2.2);
  mesh(new THREE.BoxGeometry(1.9, 0.08, 0.4), mat(0x9b7653), 0, 0.4, 0, boat);
  scene.add(boat);
  return (t) => {
    boat.position.y = WATER_Y + 0.1 + Math.sin(t * 1.3) * 0.05;
    boat.rotation.z = Math.sin(t * 0.9) * 0.04;
  };
}

// The round podium where you look at your character in the lobby
function podium(scene) {
  const p = pad('lobby');
  const g = new THREE.Group();
  g.position.set(p.x, p.h, p.z);
  mesh(new THREE.CylinderGeometry(1.6, 1.8, 0.5, 40), mat(0x2b2d42, { roughness: 0.4, metalness: 0.3 }), 0, 0.25, 0, g);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.05, 8, 60), new THREE.MeshStandardMaterial({ color: 0x4cc9f0, emissive: 0x4cc9f0, emissiveIntensity: 2 }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.5;
  g.add(ring);
  scene.add(g);
  return g;
}

export function buildPlaces(scene) {
  village(scene);
  const mill = windmill(scene);
  ruins(scene);
  farm(scene);
  const fire = camp(scene);
  const boat = pier(scene);
  const pod = podium(scene);
  let t = 0;
  return {
    podium: pod,
    update(dt) {
      t += dt;
      mill(dt);
      fire(t);
      boat(t);
    },
  };
}
