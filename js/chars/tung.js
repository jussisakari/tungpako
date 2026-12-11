// tung.js – the TUNG-TUNG: our own tall wooden log creature with big eyes,
// a huge grin and a wooden club. It drums "tung tung tung" while it walks.
// If it was a runner before, it wears that runner's color as a scarf.
import * as THREE from 'three';
import { mat, canvasTexture } from '../util.js';

let T = null;
function shared() {
  if (T) return T;
  const bark = canvasTexture(256, 256, (c, w, h) => {
    c.fillStyle = '#b98a55'; c.fillRect(0, 0, w, h);
    // wood grain lines going up and down
    for (let i = 0; i < 70; i++) {
      const x = Math.random() * w;
      c.strokeStyle = `rgba(${90 + Math.random() * 40},${55 + Math.random() * 25},25,${0.25 + Math.random() * 0.35})`;
      c.lineWidth = 1 + Math.random() * 3;
      c.beginPath();
      c.moveTo(x, 0);
      for (let y = 0; y <= h; y += 16) c.lineTo(x + Math.sin(y * 0.05 + i) * 4, y);
      c.stroke();
    }
    // knots
    for (let i = 0; i < 4; i++) {
      const x = Math.random() * w, y = Math.random() * h;
      for (let r = 10; r > 0; r -= 3) {
        c.strokeStyle = 'rgba(80,45,20,0.5)';
        c.beginPath(); c.ellipse(x, y, r * 0.6, r, 0, 0, 7); c.stroke();
      }
    }
  });
  const rings = canvasTexture(128, 128, (c, w, h) => {
    c.fillStyle = '#e2c08d'; c.fillRect(0, 0, w, h);
    for (let r = 60; r > 2; r -= 5 + Math.random() * 3) {
      c.strokeStyle = 'rgba(140,90,45,0.55)';
      c.lineWidth = 1.5;
      c.beginPath(); c.arc(64, 64, r, 0, 7); c.stroke();
    }
  });
  T = {
    side: new THREE.MeshStandardMaterial({ map: bark, roughness: 0.85 }),
    top: new THREE.MeshStandardMaterial({ map: rings, roughness: 0.8 }),
    body: new THREE.CylinderGeometry(0.42, 0.47, 1.55, 20),
    eye: new THREE.SphereGeometry(0.13, 16, 12),
    pupil: new THREE.SphereGeometry(0.065, 12, 8),
    leg: new THREE.CapsuleGeometry(0.1, 0.3, 4, 8),
    arm: new THREE.CapsuleGeometry(0.07, 0.5, 4, 8),
    club: new THREE.CylinderGeometry(0.1, 0.045, 0.95, 10),
  };
  T.body.translate(0, 0, 0);
  return T;
}

export function makeTung(bandColor = null) {
  const t = shared();
  const root = new THREE.Group();
  root.scale.setScalar(1.25);           // a bit taller than the runners
  const body = new THREE.Group();
  body.position.y = 0.5;
  root.add(body);
  const log = new THREE.Mesh(t.body, [t.side, t.top, t.top]);
  log.position.y = 0.78;
  log.castShadow = true;
  body.add(log);
  const add = (geo, m, x, y, z, parent = body) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = true;
    parent.add(o);
    return o;
  };
  // face
  const white = mat(0xffffff, { roughness: 0.2 }), black = mat(0x111111, { roughness: 0.15 });
  for (const k of [-1, 1]) {
    add(t.eye, white, k * 0.17, 1.22, 0.36);
    add(t.pupil, black, k * 0.16, 1.21, 0.47);
    const brow = add(new THREE.BoxGeometry(0.22, 0.05, 0.05), mat(0x3a2210), k * 0.17, 1.4, 0.42);
    brow.rotation.z = k * -0.3;
  }
  const grin = add(new THREE.TorusGeometry(0.2, 0.045, 8, 20, Math.PI), mat(0x5a1a12), 0, 0.98, 0.42);
  grin.rotation.z = Math.PI;
  add(new THREE.BoxGeometry(0.3, 0.06, 0.04), white, 0, 0.93, 0.45);
  // scarf: who this Tung-Tung was before
  if (bandColor !== null) {
    const scarf = add(new THREE.TorusGeometry(0.46, 0.07, 8, 24), mat(bandColor), 0, 0.55, 0);
    scarf.rotation.x = Math.PI / 2;
    const end = add(new THREE.BoxGeometry(0.14, 0.4, 0.05), mat(bandColor), 0.25, 0.35, 0.4);
    end.rotation.z = 0.3;
  }
  // legs
  const legs = [];
  for (const k of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(k * 0.2, 0.5, 0);
    root.add(leg);
    add(t.leg, mat(0x8a5a32), 0, -0.25, 0, leg);
    add(new THREE.SphereGeometry(0.14, 10, 8), mat(0x5a3a22), 0, -0.47, 0.06, leg).scale.set(1, 0.55, 1.4);
    legs.push(leg);
  }
  // arms; the right one holds the club
  const arms = [];
  for (const k of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(k * 0.48, 0.95, 0);
    body.add(arm);
    const a = add(t.arm, mat(0x8a5a32), 0, -0.3, 0, arm);
    a.rotation.z = k * 0.2;
    arms.push(arm);
  }
  const club = add(t.club, new THREE.MeshStandardMaterial({ color: 0xd8b07a, map: t.side.map, roughness: 0.7 }), 0.1, -0.7, 0.35, arms[1]);
  club.rotation.x = Math.PI / 2 + 0.3;

  let phase = Math.random() * 10;
  return {
    root,
    animate(dt, mode, speed) {
      phase += dt * (mode === 'run' ? 3 + speed * 1.6 : 3);
      const sw = Math.sin(phase);
      const a = mode === 'run' ? 0.7 : 0;
      legs[0].rotation.x = sw * a; legs[1].rotation.x = -sw * a;
      body.rotation.z = mode === 'run' ? sw * 0.09 : Math.sin(phase * 0.5) * 0.03;
      body.position.y = 0.5 + (mode === 'run' ? Math.abs(Math.cos(phase)) * 0.1 : 0);
      // drumming with the club: tung, tung, tung
      arms[1].rotation.x = -1.1 + Math.abs(Math.sin(phase * 1.5)) * 0.9;
      arms[0].rotation.x = mode === 'run' ? sw * 0.6 : -0.2;
      if (mode === 'air') { legs[0].rotation.x = -0.5; legs[1].rotation.x = 0.4; }
    },
  };
}
