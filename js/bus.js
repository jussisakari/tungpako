// bus.js – the RUMPUBUSSI: a flying drum carried by a big balloon.
// It flies once over the map; everybody jumps out and glides down.
import * as THREE from 'three';
import { CFG } from './config.js';
import { mat, canvasTexture } from './util.js';

function buildModel() {
  const g = new THREE.Group();
  const stripe = canvasTexture(256, 64, (c, w, h) => {
    c.fillStyle = '#e63946'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffffff';
    for (let i = 0; i < 16; i++) { c.beginPath(); c.moveTo(i * 16, 8); c.lineTo(i * 16 + 8, h - 8); c.lineTo(i * 16 + 16, 8); c.lineWidth = 3; c.strokeStyle = '#ffd166'; c.stroke(); }
    c.fillRect(0, 0, w, 6); c.fillRect(0, h - 6, w, 6);
  });
  // the drum (the bus itself) lies on its side
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 8, 32), [
    new THREE.MeshStandardMaterial({ map: stripe, roughness: 0.5 }),
    mat(0xf6efe0, { roughness: 0.6 }), mat(0xf6efe0, { roughness: 0.6 }),
  ]);
  drum.rotation.z = Math.PI / 2;
  drum.castShadow = true;
  g.add(drum);
  for (const s of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.18, 8, 40), mat(0xd4af37, { metalness: 0.8, roughness: 0.3 }));
    rim.rotation.y = Math.PI / 2;
    rim.position.x = s * 4;
    g.add(rim);
  }
  // the big balloon
  const balloon = new THREE.Mesh(new THREE.SphereGeometry(7, 32, 20), new THREE.MeshStandardMaterial({ color: 0x4cc9f0, roughness: 0.35 }));
  balloon.scale.set(1.6, 1, 1);
  balloon.position.y = 11;
  balloon.castShadow = true;
  g.add(balloon);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 7, 4), mat(0x5b3a22));
    rope.position.set(Math.cos(a) * 4, 6, Math.sin(a) * 2.4);
    g.add(rope);
  }
  // propeller at the back
  const prop = new THREE.Group();
  prop.position.x = -5;
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3, 0.5), mat(0x333333));
    b.rotation.x = (i / 3) * Math.PI * 2;
    prop.add(b);
  }
  g.add(prop);
  g.userData.prop = prop;
  return g;
}

export function createBus(scene) {
  const model = buildModel();
  model.visible = false;
  scene.add(model);
  const bus = {
    model,
    pos: new THREE.Vector3(),
    dir: new THREE.Vector3(),
    start: new THREE.Vector3(),
    length: 0, t: 0, active: false,
    begin() {
      // a random line that goes near the middle of the map
      const a = Math.random() * Math.PI * 2;
      const off = (Math.random() - 0.5) * 140;
      const L = CFG.PLAY_R + 80;
      this.dir.set(Math.cos(a), 0, Math.sin(a));
      const side = new THREE.Vector3(-this.dir.z, 0, this.dir.x).multiplyScalar(off);
      this.start.copy(this.dir).multiplyScalar(-L).add(side).setY(CFG.BUS_HEIGHT);
      this.length = L * 2;
      this.t = 0;
      this.active = true;
      model.visible = true;
      model.rotation.y = Math.atan2(-this.dir.z, this.dir.x);
      this.pos.copy(this.start);
    },
    // 0 at the start of the line, 1 at the end
    progress() { return this.t * CFG.BUS_SPEED / this.length; },
    update(dt, time) {
      if (!this.active) return;
      this.t += dt;
      this.pos.copy(this.start).addScaledVector(this.dir, this.t * CFG.BUS_SPEED);
      this.pos.y = CFG.BUS_HEIGHT + Math.sin(time * 0.8) * 0.8;
      model.position.copy(this.pos);
      model.userData.prop.rotation.x += dt * 18;
      if (this.progress() > 1.15) { this.active = false; model.visible = false; }
    },
  };
  return bus;
}
