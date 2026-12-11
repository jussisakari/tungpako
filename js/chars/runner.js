// runner.js – a runner character made of round shapes, with run, jump, fall
// and glide animations. (0,0,0) is between the feet; the face looks to +z.
import * as THREE from 'three';
import { mat } from '../util.js';

const G = {}; // shared shapes
function geos() {
  if (G.leg) return G;
  G.leg = new THREE.CapsuleGeometry(0.11, 0.52, 4, 10); G.leg.translate(0, -0.37, 0);
  G.shoe = new THREE.SphereGeometry(0.13, 12, 8); G.shoe.scale(1, 0.6, 1.5); G.shoe.translate(0, -0.78, 0.05);
  G.torso = new THREE.CapsuleGeometry(0.25, 0.32, 6, 14);
  G.arm = new THREE.CapsuleGeometry(0.075, 0.38, 4, 8); G.arm.translate(0, -0.25, 0);
  G.hand = new THREE.SphereGeometry(0.085, 10, 8); G.hand.translate(0, -0.5, 0);
  G.head = new THREE.SphereGeometry(0.27, 24, 18);
  G.hair = new THREE.SphereGeometry(0.285, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.55);
  G.eye = new THREE.SphereGeometry(0.062, 14, 10);
  G.pupil = new THREE.SphereGeometry(0.038, 12, 8);
  G.shine = new THREE.SphereGeometry(0.014, 6, 4);
  G.mouth = new THREE.TorusGeometry(0.07, 0.016, 6, 12, Math.PI);
  G.belt = new THREE.CylinderGeometry(0.26, 0.26, 0.08, 16);
  return G;
}

function add(parent, geo, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  parent.add(o);
  return o;
}

function accessory(acc, s, head, body, root) {
  const c = mat(s.accColor);
  switch (acc) {
    case 'ninja': {
      const band = add(head, new THREE.TorusGeometry(0.28, 0.035, 6, 24), c, 0, 0.08, 0);
      band.rotation.x = Math.PI / 2;
      for (const k of [-1, 1]) {
        const t = add(head, new THREE.BoxGeometry(0.05, 0.28, 0.02), c, k * 0.05, -0.05, -0.29);
        t.rotation.z = k * 0.4;
      }
      const mask = add(head, new THREE.SphereGeometry(0.275, 20, 10, 0, Math.PI * 2, Math.PI * 0.58, Math.PI * 0.3), mat(s.body), 0, 0, 0);
      mask.rotation.x = -0.05;
      break;
    }
    case 'space': {
      add(head, new THREE.SphereGeometry(0.38, 24, 16), new THREE.MeshStandardMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.25, roughness: 0.02, metalness: 0.2 }), 0, 0.02, 0);
      add(body, new THREE.BoxGeometry(0.4, 0.45, 0.2), mat(0xc9ced6, { metalness: 0.5, roughness: 0.35 }), 0, 0.05, -0.3);
      add(body, new THREE.BoxGeometry(0.16, 0.1, 0.02), mat(s.accColor, { emissive: s.accColor, emissiveIntensity: 1.5 }), 0.08, 0.12, 0.25);
      break;
    }
    case 'fox': {
      for (const k of [-1, 1]) {
        const ear = add(head, new THREE.ConeGeometry(0.09, 0.22, 4), c, k * 0.16, 0.27, -0.02);
        ear.rotation.z = -k * 0.35;
        const tip = add(ear, new THREE.ConeGeometry(0.04, 0.08, 4), mat(0xffffff), 0, 0.08, 0.01);
        tip.rotation.z = 0;
      }
      const tail = add(root, new THREE.CapsuleGeometry(0.12, 0.45, 4, 10), c, 0, 0.75, -0.32);
      tail.rotation.x = -0.9;
      add(tail, new THREE.SphereGeometry(0.11, 10, 8), mat(0xffffff), 0, 0.3, 0);
      root.userData.tail = tail;
      break;
    }
    case 'robot': {
      add(head, new THREE.CylinderGeometry(0.015, 0.015, 0.25, 6), mat(0x444444, { metalness: 0.8 }), 0, 0.36, 0);
      add(head, new THREE.SphereGeometry(0.05, 10, 8), mat(s.accColor, { emissive: s.accColor, emissiveIntensity: 2 }), 0, 0.5, 0);
      add(head, new THREE.BoxGeometry(0.4, 0.09, 0.1), mat(0x00e5ff, { emissive: 0x00e5ff, emissiveIntensity: 1.6 }), 0, 0.05, 0.24);
      for (const k of [-1, 1]) add(body, new THREE.SphereGeometry(0.14, 12, 8), mat(0x5c677d, { metalness: 0.7, roughness: 0.3 }), k * 0.3, 0.2, 0);
      break;
    }
    case 'crown': {
      const gold = mat(s.accColor, { metalness: 0.9, roughness: 0.25 });
      const crown = add(head, new THREE.CylinderGeometry(0.15, 0.13, 0.1, 10, 1, true), gold, 0, 0.3, 0);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        add(crown, new THREE.ConeGeometry(0.03, 0.09, 4), gold, Math.cos(a) * 0.14, 0.09, Math.sin(a) * 0.14);
      }
      add(crown, new THREE.SphereGeometry(0.03, 8, 6), mat(0xe63946, { roughness: 0.1 }), 0, 0, 0.15);
      add(head, new THREE.CapsuleGeometry(0.17, 0.35, 4, 10), mat(s.hair), 0, -0.25, -0.15);   // long hair
      add(root, new THREE.ConeGeometry(0.42, 0.55, 18, 1, true), mat(s.body), 0, 0.68, 0);      // skirt
      break;
    }
    case 'pirate': {
      const hat = add(head, new THREE.CylinderGeometry(0.3, 0.33, 0.12, 16), c, 0, 0.24, 0);
      hat.scale.set(1.4, 1, 0.8);
      add(hat, new THREE.SphereGeometry(0.06, 8, 6), mat(0xffffff), 0, 0.05, 0.25);
      add(head, new THREE.CylinderGeometry(0.07, 0.07, 0.02, 12), mat(0x111111), 0.1, 0.03, 0.26).rotation.x = Math.PI / 2;
      const strap = add(head, new THREE.TorusGeometry(0.275, 0.01, 4, 24), mat(0x111111), 0, 0.03, 0);
      strap.rotation.set(Math.PI / 2, 0.5, 0);
      const sash = add(body, new THREE.TorusGeometry(0.26, 0.04, 6, 20), mat(0xffd166), 0, -0.05, 0);
      sash.rotation.set(Math.PI / 2, 0.6, 0);
      break;
    }
  }
}

export function makeRunner(s) {
  const g = geos();
  const root = new THREE.Group();
  const skin = mat(s.skin, { roughness: 0.6 });
  const body = new THREE.Group(); body.position.y = 1.16; root.add(body);
  add(body, g.torso, mat(s.body, { roughness: 0.65 }));
  add(body, g.belt, mat(s.pants), 0, -0.3, 0);
  const legs = [], arms = [];
  for (const k of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(k * 0.13, 0.86, 0); root.add(leg);
    add(leg, g.leg, mat(s.pants));
    add(leg, g.shoe, mat(0x2b2b2b, { roughness: 0.5 }));
    legs.push(leg);
    const arm = new THREE.Group(); arm.position.set(k * 0.33, 0.24, 0); body.add(arm);
    add(arm, g.arm, mat(s.body, { roughness: 0.65 }));
    add(arm, g.hand, skin);
    arms.push(arm);
  }
  const head = new THREE.Group(); head.position.set(0, 0.6, 0); body.add(head);
  add(head, g.head, skin);
  if (s.acc !== 'robot' && s.acc !== 'space') add(head, g.hair, mat(s.hair, { roughness: 0.8 }), 0, 0.03, -0.02).rotation.x = -0.25;
  const white = mat(0xffffff, { roughness: 0.2 }), black = mat(0x111111, { roughness: 0.2 });
  for (const k of [-1, 1]) {
    if (s.acc === 'robot') break;
    add(head, g.eye, white, k * 0.1, 0.04, 0.23);
    add(head, g.pupil, black, k * 0.1, 0.04, 0.275);
    add(head, g.shine, white, k * 0.1 + 0.015, 0.06, 0.31);
  }
  const mouth = add(head, g.mouth, mat(0x7a2e2e), 0, -0.09, 0.245);
  mouth.rotation.z = Math.PI;
  accessory(s.acc, s, head, body, root);

  // The glider: opens above the back when you fall from the bus
  const glider = new THREE.Group();
  glider.position.set(0, 2.5, 0);
  const wingShape = new THREE.Shape();
  wingShape.moveTo(-1.8, 0); wingShape.quadraticCurveTo(0, 0.5, 1.8, 0); wingShape.lineTo(1.4, -0.9); wingShape.quadraticCurveTo(0, -0.6, -1.4, -0.9); wingShape.closePath();
  const wg = new THREE.ShapeGeometry(wingShape, 12);
  wg.rotateX(-Math.PI / 2);
  const wing = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ color: s.accColor === 0x111111 ? 0xe63946 : s.accColor, side: THREE.DoubleSide, roughness: 0.5 }));
  wing.castShadow = true;
  wing.position.z = 0.4;
  glider.add(wing);
  for (const k of [-1, 1]) {
    const st = add(glider, new THREE.CylinderGeometry(0.015, 0.015, 1.3, 4), mat(0x333333), k * 0.6, -0.6, 0);
    st.rotation.z = k * 0.4;
  }
  glider.visible = false;
  root.add(glider);

  let phase = Math.random() * 10;
  return {
    root, glider,
    // mode: 'idle' | 'run' | 'air' | 'fall' | 'glide' ; speed in m/s
    animate(dt, mode, speed) {
      phase += dt * (mode === 'run' ? 1.5 + speed * 1.45 : 2);
      const sw = Math.sin(phase);
      glider.visible = mode === 'glide';
      if (mode === 'run' || mode === 'idle') {
        const a = mode === 'run' ? Math.min(1, speed / 7.5) * 0.95 + 0.15 : 0;
        legs[0].rotation.x = sw * a; legs[1].rotation.x = -sw * a;
        arms[0].rotation.x = -sw * a * 1.1; arms[1].rotation.x = sw * a * 1.1;
        arms[0].rotation.z = -0.12; arms[1].rotation.z = 0.12;
        body.position.y = 1.16 + (mode === 'run' ? Math.abs(Math.cos(phase)) * 0.08 : Math.sin(phase * 0.8) * 0.012);
        body.rotation.x = mode === 'run' ? Math.min(0.25, speed * 0.03) : 0;
      } else if (mode === 'air') {
        legs[0].rotation.x = -0.6; legs[1].rotation.x = 0.3;
        arms[0].rotation.x = -2.4; arms[1].rotation.x = -2.4;
        body.rotation.x = 0;
      } else if (mode === 'fall') {
        legs[0].rotation.x = 0.3 + sw * 0.2; legs[1].rotation.x = 0.3 - sw * 0.2;
        arms[0].rotation.x = -1.4; arms[1].rotation.x = -1.4;
        arms[0].rotation.z = -1.2 + sw * 0.15; arms[1].rotation.z = 1.2 - sw * 0.15;
        body.rotation.x = 0.9;
      } else if (mode === 'glide') {
        legs[0].rotation.x = 0.2 + sw * 0.1; legs[1].rotation.x = 0.2 - sw * 0.1;
        arms[0].rotation.x = -2.9; arms[1].rotation.x = -2.9;
        arms[0].rotation.z = -0.25; arms[1].rotation.z = 0.25;
        body.rotation.x = 0.15;
      }
      if (root.userData.tail) root.userData.tail.rotation.z = Math.sin(phase * 0.7) * 0.3;
    },
  };
}
