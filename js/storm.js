// storm.js – the purple storm. It is a circle that gets smaller, so the game
// always ends. In the storm you run slower (it does not catch you).
import * as THREE from 'three';
import { CFG } from './config.js';

export function createStorm(scene) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying vec3 vW;
      void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv; varying vec3 vW;
      void main(){
        float a = atan(vW.z, vW.x);
        float stripes = sin(vW.y * 0.25 - uTime * 2.0 + a * 40.0) * 0.5 + 0.5;
        float swirl = sin(a * 90.0 + vW.y * 0.05 + uTime) * 0.5 + 0.5;
        float alpha = 0.22 + stripes * 0.18 + swirl * 0.08;
        alpha *= smoothstep(1.0, 0.75, vUv.y);
        vec3 col = mix(vec3(0.45,0.15,0.75), vec3(0.85,0.55,1.0), stripes);
        gl_FragColor = vec4(col, alpha);
      }`,
  });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 128, 1, true), mat);
  wall.renderOrder = 5;
  wall.visible = false;
  scene.add(wall);

  const s = {
    cx: 0, cz: 0, r: CFG.STORM_START_R,
    next: null,          // { cx, cz, r } where the storm goes next
    phase: -1, mode: 'off', t: 0,
    from: null,
    timeLeft: 0,
    start() {
      this.cx = (Math.random() - 0.5) * 60;
      this.cz = (Math.random() - 0.5) * 60;
      this.r = CFG.STORM_START_R;
      this.phase = -1;
      this.mode = 'wait';
      this._nextPhase();
      wall.visible = true;
    },
    reset() { this.mode = 'off'; this.next = null; this.r = CFG.STORM_START_R; this.cx = this.cz = 0; wall.visible = false; },
    _nextPhase() {
      this.phase++;
      const P = CFG.STORM[this.phase];
      if (!P) { this.mode = 'done'; this.next = null; return; }
      // the new circle is inside the old one
      const room = Math.max(0, this.r - P.r) * 0.85;
      const a = Math.random() * Math.PI * 2, d = Math.random() * room;
      let nx = this.cx + Math.cos(a) * d, nz = this.cz + Math.sin(a) * d;
      // keep it inside the play area
      const rr = Math.hypot(nx, nz), max = CFG.PLAY_R - P.r * 0.5;
      if (rr > max) { nx *= max / rr; nz *= max / rr; }
      this.next = { cx: nx, cz: nz, r: P.r };
      this.mode = 'wait';
      this.t = 0;
      this.timeLeft = P.wait;
    },
    // Is the point outside the storm circle?
    outside(x, z) { return this.mode !== 'off' && (x - this.cx) ** 2 + (z - this.cz) ** 2 > this.r * this.r; },
    update(dt, time) {
      mat.uniforms.uTime.value = time;
      if (this.mode === 'off') return;
      if (this.mode === 'wait' || this.mode === 'shrink') {
        const P = CFG.STORM[this.phase];
        this.t += dt;
        if (this.mode === 'wait') {
          this.timeLeft = P.wait - this.t;
          if (this.t >= P.wait) { this.mode = 'shrink'; this.t = 0; this.from = { cx: this.cx, cz: this.cz, r: this.r }; }
        } else {
          const k = Math.min(1, this.t / P.shrink);
          this.timeLeft = P.shrink - this.t;
          this.cx = this.from.cx + (this.next.cx - this.from.cx) * k;
          this.cz = this.from.cz + (this.next.cz - this.from.cz) * k;
          this.r = this.from.r + (this.next.r - this.from.r) * k;
          if (k >= 1) this._nextPhase();
        }
      }
      wall.position.set(this.cx, 50, this.cz);
      wall.scale.set(this.r, 180, this.r);
    },
  };
  return s;
}
