// fx.js – little effects: the POOF cloud, confetti and dust from running feet.
import * as THREE from 'three';
import { canvasTexture } from './util.js';

const puffTex = canvasTexture(64, 64, (c, w, h) => {
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.6)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
});
const confTex = canvasTexture(16, 16, (c) => { c.fillStyle = '#fff'; c.fillRect(2, 5, 12, 6); });

const CONFETTI = [0xff595e, 0xffca3a, 0x8ac926, 0x1982c4, 0x6a4c93, 0xff8fab];

export function createFx(scene) {
  const pool = [];
  for (let i = 0; i < 320; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false }));
    s.visible = false;
    s.userData = { life: 0, max: 1, vel: new THREE.Vector3(), grow: 1, g: 0, a0: 1, s0: 1 };
    scene.add(s);
    pool.push(s);
  }
  let next = 0;
  function spawn(pos, { color = 0xffffff, tex = puffTex, life = 1, vel, size = 1, grow = 1, gravity = 0, alpha = 0.9, rot = 0 }) {
    const s = pool[next];
    next = (next + 1) % pool.length;
    const d = s.userData;
    s.visible = true;
    s.position.copy(pos);
    s.material.map = tex;
    s.material.color.set(color);
    s.material.rotation = rot;
    s.material.opacity = alpha;
    d.life = 0; d.max = life; d.vel.copy(vel); d.grow = grow; d.g = gravity; d.a0 = alpha; d.s0 = size;
    s.scale.setScalar(size);
  }
  const v = new THREE.Vector3(), p = new THREE.Vector3();
  return {
    poof(pos, big = true) {
      for (let i = 0; i < (big ? 34 : 14); i++) {
        v.set(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).normalize().multiplyScalar(2 + Math.random() * 4);
        p.copy(pos).add({ x: 0, y: 1 + Math.random(), z: 0 });
        spawn(p, { color: Math.random() < 0.3 ? 0xd9c3a5 : 0xffffff, life: 0.8 + Math.random() * 0.6, vel: v, size: 0.8 + Math.random() * 0.8, grow: 2.6 });
      }
      if (big) this.confetti(pos, 40);
    },
    confetti(pos, n = 60) {
      for (let i = 0; i < n; i++) {
        v.set(Math.random() - 0.5, 1 + Math.random(), Math.random() - 0.5).multiplyScalar(5 + Math.random() * 3);
        p.copy(pos).add({ x: 0, y: 1.5, z: 0 });
        spawn(p, { tex: confTex, color: CONFETTI[i % CONFETTI.length], life: 1.6 + Math.random(), vel: v, size: 0.22, grow: 0, gravity: 9, alpha: 1, rot: Math.random() * 6 });
      }
    },
    dust(pos, color = 0xc8b08a) {
      v.set((Math.random() - 0.5) * 0.8, 0.6 + Math.random() * 0.4, (Math.random() - 0.5) * 0.8);
      p.copy(pos).add({ x: 0, y: 0.15, z: 0 });
      spawn(p, { color, life: 0.6, vel: v, size: 0.35, grow: 1.6, alpha: 0.45 });
    },
    update(dt) {
      for (const s of pool) {
        if (!s.visible) continue;
        const d = s.userData;
        d.life += dt;
        if (d.life >= d.max) { s.visible = false; continue; }
        const k = d.life / d.max;
        d.vel.y -= d.g * dt;
        if (d.g === 0) d.vel.multiplyScalar(1 - dt * 2.5);
        s.position.addScaledVector(d.vel, dt);
        s.scale.setScalar(d.s0 * (1 + d.grow * k));
        s.material.opacity = d.a0 * (1 - k * k);
        if (d.g) s.material.rotation += dt * 8;
      }
    },
    clear() { for (const s of pool) s.visible = false; },
  };
}
