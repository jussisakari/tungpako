// main.js – starts everything and runs the game loop.
//
// Test shortcuts (add to the address, e.g. index.html#peli):
//   #peli    skip the title, lobby and bus: start on the ground
//   #tung    you start as a Tung-Tung
//   #loppu   only 3 runners, so the game ends fast
//   #vapaa   the title screen camera flies around (to look at the world)
//   #fps     show frames per second
// Several work together: #peli,tung,fps
import * as THREE from 'three';
import { CFG } from './config.js';
import { buildTerrain, PADS } from './world/terrain.js';
import { buildSky } from './world/sky.js';
import { buildWater } from './world/water.js';
import { buildNature } from './world/nature.js';
import { buildGrass, windTime } from './world/grass.js';
import { buildPlaces } from './world/places.js';
import { makeRunner } from './chars/runner.js';
import { SKINS } from './chars/skins.js';
import { createCamera } from './camera.js';
import { input, initInput, pollInput, endInputFrame } from './input.js';
import { createFx } from './fx.js';
import { createStorm } from './storm.js';
import { createBus } from './bus.js';
import { createMatch } from './match.js';
import { createMinimap } from './ui/minimap.js';
import { hud } from './ui/hud.js';
import { initAudio, sfx } from './audio.js';

const $ = (id) => document.getElementById(id);
const flags = new Set(location.hash.slice(1).split(/[,&]/).filter(Boolean));
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
const say = async (t) => { $('loadText').textContent = t; await nextFrame(); };

// ---------------------------------------------------------------------------
// Renderer
// ---------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.62;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// Quality levels: the game lowers them by itself if it runs slowly
const QUALITY = [
  { pr: 1.5, shadow: 2048, grass: 1 },
  { pr: 1.2, shadow: 2048, grass: 1 },
  { pr: 1.0, shadow: 1024, grass: 0.6 },
  { pr: 0.85, shadow: 1024, grass: 0.35 },
  { pr: 0.7, shadow: 512, grass: 0 },
];
let qi = 0;

const scene = new THREE.Scene();
const rig = createCamera();

function resize() {
  const q = QUALITY[qi];
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pr));
  renderer.setSize(innerWidth, innerHeight);
  rig.cam.aspect = innerWidth / innerHeight;
  rig.cam.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ---------------------------------------------------------------------------
// Build the world (a little at a time, so the loading text can change)
// ---------------------------------------------------------------------------
let sky, water, grass, places, fx, storm, bus, match, minimap;

async function build() {
  await say('Tehdään taivas…');
  sky = buildSky(scene, renderer);
  await say('Tehdään vuoret ja mäet…');
  scene.add(buildTerrain());
  water = buildWater(scene);
  await say('Istutetaan puita…');
  buildNature(scene);
  await say('Rakennetaan kylä…');
  places = buildPlaces(scene);
  grass = buildGrass(scene);
  fx = createFx(scene);
  storm = createStorm(scene);
  bus = createBus(scene);
  await say('Herätetään Tung-Tungit…');
  minimap = createMinimap();
  match = createMatch({ scene, rig, fx, storm, bus, onEnd: showEnd });
  renderer.compile(scene, rig.cam);
}

// ---------------------------------------------------------------------------
// Screens: title → lobby → match → end
// ---------------------------------------------------------------------------
let screen = 'loading';
let skinIndex = Math.max(0, SKINS.findIndex((s) => s.id === localStorage.getItem('tungpako.skin')));
let preview = null;
const lobbyPad = PADS.find((p) => p.id === 'lobby');

function showScreen(name) {
  screen = name;
  for (const id of ['loading', 'title', 'lobby', 'end']) $(id).classList.toggle('hidden', id !== name);
  input.enabled = name === 'match' || name === 'lobby';
  places.podium.visible = name === 'lobby' || name === 'title';
  if (name !== 'match') hud.show(false);
}

function setPreview() {
  if (preview) scene.remove(preview.root);
  preview = makeRunner(SKINS[skinIndex]);
  preview.root.position.set(lobbyPad.x, lobbyPad.h + 0.5, lobbyPad.z);
  preview.root.rotation.y = 0.4;
  scene.add(preview.root);
  $('skinName').textContent = SKINS[skinIndex].name;
}

function goLobby() {
  if (match.phase !== 'off') match.cleanup();
  showScreen('lobby');
  setPreview();
}

function startMatch() {
  if (preview) { scene.remove(preview.root); preview = null; }
  localStorage.setItem('tungpako.skin', SKINS[skinIndex].id);
  showScreen('match');
  match.start(SKINS[skinIndex], {
    skipBus: flags.has('peli'), startTung: flags.has('tung'), fewRunners: flags.has('loppu'),
  });
}

function showEnd(m) {
  const p = m.player;
  showScreen('end');
  hud.show(true);
  hud.hideBanner();
  hud.mode('none');
  if (m.winner === p) {
    $('endBig').textContent = '#1 VOITIT!';
    $('endSmall').textContent = 'Olit viimeinen juoksija. Mahtavaa!';
  } else {
    $('endBig').textContent = `Sijoitus #${p.place}`;
    const who = m.winner ? `${m.winner.name} voitti. ` : '';
    $('endSmall').textContent = who + `Nappasit Tung-Tungina ${p.catches} juoksijaa.`;
  }
}

function bindButtons() {
  const tap = (id, fn) => $(id).addEventListener('click', () => { initAudio(); sfx.click(); fn(); });
  tap('btnPlay', goLobby);
  tap('btnPrev', () => { skinIndex = (skinIndex + SKINS.length - 1) % SKINS.length; setPreview(); });
  tap('btnNext', () => { skinIndex = (skinIndex + 1) % SKINS.length; setPreview(); });
  tap('btnChoose', startMatch);
  tap('btnAgain', startMatch);
  tap('btnChange', goLobby);
  addEventListener('pointerdown', initAudio);
  // the phone or tablet goes to sleep: no big jump when it wakes
  document.addEventListener('visibilitychange', () => { last = performance.now(); });
}

// ---------------------------------------------------------------------------
// The game loop
// ---------------------------------------------------------------------------
let last = performance.now(), time = 0;
let fpsT = 0, fpsN = 0, slowFor = 0, fpsShown = 0;
const center = new THREE.Vector3();

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  time += dt;
  windTime.value = time;
  pollInput();

  if (screen === 'title') {
    center.set(0, 8, 0);
    rig.orbit(center, dt, flags.has('vapaa') ? 300 : 150, flags.has('vapaa') ? 120 : 55, 0.04);
    grass.update(rig.cam.position);
    sky.follow(new THREE.Vector3(0, 0, 0));
  } else if (screen === 'lobby') {
    // the character turns on the podium; drag to turn it yourself
    if (preview) {
      preview.root.rotation.y += input.lookDX * 0.01 + (input.lookDX ? 0 : dt * 0.4);
      preview.animate(dt, 'idle', 0);
    }
    const p = new THREE.Vector3(lobbyPad.x, lobbyPad.h + 1.2, lobbyPad.z);
    rig.cam.position.set(lobbyPad.x + 0.3, lobbyPad.h + 2.0, lobbyPad.z + 5);
    rig.cam.lookAt(p);
    grass.update(p);
    sky.follow(p);
  } else if (screen === 'match' || screen === 'end') {
    if (screen === 'match') rig.turn(input.lookDX, input.lookDY);
    match.update(dt, time);
    const pl = match.player;
    if (screen === 'end' || match.phase === 'end') {
      const w = match.winner || pl;
      center.set(w.pos.x, w.pos.y + 1.2, w.pos.z);
      rig.orbit(center, dt, 7, 2.5, 0.3);
    } else if (pl.state === 'bus') rig.follow(bus.pos, dt, 30, 9);
    else rig.follow(pl.pos, dt, pl.state === 'ground' ? (pl.kind === 'tung' ? 7.5 : 6) : 10, pl.kind === 'tung' ? 2.4 : 1.7);
    const focus = pl.state === 'bus' ? bus.pos : pl.pos;
    sky.follow(focus);
    grass.update(focus);
    minimap.draw({ player: pl, actors: match.actors, storm, bus, camYaw: rig.yaw });
  }
  sky.update(dt);
  water.update(dt);
  places.update(dt);
  fx.update(dt);
  renderer.render(scene, rig.cam);
  endInputFrame();

  // frames per second, and lower quality if it stays slow
  fpsT += dt; fpsN++;
  if (fpsT >= 1) {
    fpsShown = fpsN / fpsT;
    fpsT = 0; fpsN = 0;
    if (flags.has('fps')) $('fps').textContent = `${fpsShown.toFixed(0)} fps · laatu ${qi} · ${renderer.info.render.calls} piirtoa`;
    if (screen === 'match' && fpsShown < 38) slowFor++; else slowFor = 0;
    if (slowFor >= 3 && qi < QUALITY.length - 1) {
      qi++;
      slowFor = 0;
      applyQuality();
    }
  }
}

function applyQuality() {
  const q = QUALITY[qi];
  resize();
  if (sky.sun.shadow.mapSize.x !== q.shadow) {
    sky.sun.shadow.mapSize.set(q.shadow, q.shadow);
    if (sky.sun.shadow.map) { sky.sun.shadow.map.dispose(); sky.sun.shadow.map = null; }
  }
  grass.setDensity(q.grass);
}

// ---------------------------------------------------------------------------
async function main() {
  if (flags.has('fps')) $('fps').classList.remove('hidden');
  initInput($('touch'));
  await build();
  bindButtons();
  showScreen('title');
  requestAnimationFrame((t) => { last = t; loop(t); });
  if (flags.has('peli')) startMatch();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
main().catch((e) => {
  console.error(e);
  $('loadText').textContent = 'Virhe: ' + e.message;
});

window.__game = { get match() { return match; }, rig, renderer, scene, CFG };
