// sky.js – the blue sky, the sun, the light, the haze and the clouds.
import * as THREE from 'three';
import { Sky } from 'three/addons/Sky.js';
import { canvasTexture } from '../util.js';

export const SUN_DIR = new THREE.Vector3();

export function buildSky(scene, renderer) {
  const sky = new Sky();
  sky.scale.setScalar(4500);
  const u = sky.material.uniforms;
  u.turbidity.value = 5;
  u.rayleigh.value = 1.4;
  u.mieCoefficient.value = 0.004;
  u.mieDirectionalG.value = 0.8;
  SUN_DIR.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - 40), THREE.MathUtils.degToRad(150));
  u.sunPosition.value.copy(SUN_DIR);
  scene.add(sky);

  // Light from the sky for shiny things (reflections)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const sky2 = new Sky();
  sky2.scale.setScalar(1000);
  sky2.material.uniforms.sunPosition.value.copy(SUN_DIR);
  for (const k of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG']) sky2.material.uniforms[k].value = u[k].value;
  envScene.add(sky2);
  scene.environment = pmrem.fromScene(envScene).texture;
  scene.environmentIntensity = 0.55;

  // The haze far away has the color of the sky near the horizon
  scene.fog = new THREE.FogExp2(0xb9cfe0, 0.0019);

  const hemi = new THREE.HemisphereLight(0xd6e6ff, 0x55602f, 0.9);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff0d8, 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = sc.bottom = -45;
  sc.right = sc.top = 45;
  sc.near = 1;
  sc.far = 400;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  // Clouds: soft white blobs high in the sky
  const cloudTex = canvasTexture(256, 128, (ctx, w, h) => {
    for (let i = 0; i < 28; i++) {
      const x = w * (0.18 + Math.random() * 0.64), y = h * (0.45 + Math.random() * 0.25);
      const r = 18 + Math.random() * 34;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.55)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
  });
  const clouds = [];
  for (let i = 0; i < 26; i++) {
    const m = new THREE.SpriteMaterial({ map: cloudTex, fog: false, depthWrite: false, transparent: true, opacity: 0.85 });
    const s = new THREE.Sprite(m);
    const a = Math.random() * Math.PI * 2, r = 100 + Math.random() * 700;
    s.position.set(Math.cos(a) * r, 190 + Math.random() * 90, Math.sin(a) * r);
    const sz = 140 + Math.random() * 160;
    s.scale.set(sz, sz * 0.5, 1);
    scene.add(s);
    clouds.push(s);
  }

  return {
    sun, hemi,
    // The sun's shadow box follows the player so shadows stay sharp
    follow(p) {
      sun.target.position.set(p.x, p.y, p.z);
      sun.position.copy(p).addScaledVector(SUN_DIR, 200);
    },
    update(dt) {
      for (const c of clouds) {
        c.position.x += dt * 3;
        if (c.position.x > 800) c.position.x = -800;
      }
    },
  };
}
