// match.js – the rules of one game:
//   bus → everybody lands → 15 s to hide → Tung-Tungs come → storm shrinks →
//   the last runner wins. If you are caught, you become a Tung-Tung and chase the others.
import * as THREE from 'three';
import { CFG } from './config.js';
import { Actor } from './actor.js';
import { think } from './ai.js';
import { SKINS, NAMES } from './chars/skins.js';
import { getHeight, isWet } from './world/terrain.js';
import { colliders } from './grid.js';
import { input } from './input.js';
import { sfx, drumBeat } from './audio.js';
import { hud } from './ui/hud.js';

function randomLand(cx, cz, spread, maxR = CFG.PLAY_R * 0.85) {
  for (let i = 0; i < 40; i++) {
    const a = Math.random() * Math.PI * 2, d = Math.random() * spread;
    let x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
    const r = Math.hypot(x, z);
    if (r > maxR) { x *= maxR / r; z *= maxR / r; }
    if (!isWet(x, z, 0.5) && !colliders.blocked(x, z, 1)) return { x, z };
  }
  return { x: 0, z: 0 };
}

const fmt = (s) => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

export function createMatch({ scene, rig, fx, storm, bus, onEnd }) {
  const M = {
    actors: [], player: null, phase: 'off', time: 0, playTime: 0, graceT: 0, endT: 0, winner: null,
    opts: {},

    start(skin, opts = {}) {
      this.cleanup();
      this.opts = opts;
      this.phase = 'bus';
      this.time = 0;
      this.playTime = 0;
      this.winner = null;
      const n = opts.fewRunners ? 3 : CFG.RUNNERS;
      this.player = new Actor(scene, { name: 'Sinä', skin, isPlayer: true });
      this.actors = [this.player];
      const names = [...NAMES].sort(() => Math.random() - 0.5);
      for (let i = 1; i < n; i++) {
        const a = new Actor(scene, { name: names[i % names.length], skin: SKINS[Math.floor(Math.random() * SKINS.length)] });
        a.ai.jumpAt = 0.1 + Math.random() * 0.75;
        this.actors.push(a);
      }
      rig.first = true;
      hud.show(true);
      hud.clearFeed();
      hud.stormTint(false);
      if (opts.skipBus) {
        // test shortcut: everybody starts on the ground
        for (const a of this.actors) {
          const p = a.isPlayer ? randomLand(0, 30, 10) : randomLand(0, 0, CFG.PLAY_R * 0.7);
          a.pos.set(p.x, getHeight(p.x, p.z), p.z);
          a.state = 'ground';
        }
        this.startGrace(3);
      } else {
        bus.begin();
        rig.yaw = Math.atan2(bus.dir.x, bus.dir.z);
        hud.mode('bus');
        hud.banner('RUMPUBUSSI', 'Paina HYPPÄÄ! kun haluat hypätä alas', 4);
        hud.storm('');
      }
      this.updateCounts();
    },

    cleanup() {
      for (const a of this.actors) a.remove();
      this.actors = [];
      this.player = null;
      storm.reset();
      fx.clear();
      bus.active = false;
      bus.model.visible = false;
      this.phase = 'off';
    },

    runners() { return this.actors.filter((a) => a.kind === 'runner'); },
    tungs() { return this.actors.filter((a) => a.kind === 'tung'); },
    updateCounts() { hud.counts(this.runners().length, this.tungs().length); },

    startGrace(sec = CFG.GRACE) {
      this.phase = 'grace';
      this.graceT = sec;
      hud.mode('ground');
      hud.banner('PIILOUDU!', 'Tung-Tungit tulevat pian…', 3);
    },

    spawnTungs() {
      for (let i = 0; i < CFG.TUNGS_START; i++) {
        // far away from all runners
        let best = null, bestD = -1;
        for (let k = 0; k < 120; k++) {
          const p = randomLand(0, 0, CFG.PLAY_R * 0.7);
          let d = Infinity;
          for (const a of this.actors) d = Math.min(d, Math.hypot(a.pos.x - p.x, a.pos.z - p.z));
          if (d > 45) { best = p; break; }
          if (d > bestD) { bestD = d; best = p; }
        }
        const t = new Actor(scene, { name: 'Tung-Tung', skin: null });
        t.pos.set(best.x, getHeight(best.x, best.z) - 3, best.z);
        t.state = 'rise';
        t.riseT = 0;
        t.yaw = Math.random() * 6.28;
        this.actors.push(t);
        fx.poof(new THREE.Vector3(best.x, getHeight(best.x, best.z), best.z), false);
      }
      if (this.opts.startTung) this.catch(this.player, null);
      this.phase = 'play';
      storm.start();
      sfx.scary();
      hud.banner('TUNG TUNG TUNG!', 'Tung-Tungit tulivat! Juokse!', 3);
      this.updateCounts();
    },

    // runner a is caught by Tung-Tung by
    catch(a, by) {
      const before = this.runners().length;
      a.place = before;
      a.becomeTung();
      fx.poof(a.pos);
      sfx.poof();
      if (by) by.catches++;
      if (a.isPlayer) {
        hud.banner('OLET NYT TUNG-TUNG!', 'Ota muut kiinni!', 4);
        sfx.scary();
      } else {
        hud.feed(`${a.name} muuttui Tung-Tungiksi!` + (by && by.isPlayer ? ' (sinä nappasit!)' : ''));
      }
      this.updateCounts();
    },

    finish() {
      this.phase = 'end';
      this.endT = 0;
      const left = this.runners();
      this.winner = left[0] || null;
      if (this.winner) this.winner.place = 1;
      hud.mode('none');
      hud.stormTint(false);
      const p = this.player;
      if (this.winner === p) {
        sfx.fanfare();
        fx.confetti(p.pos, 120);
        hud.banner('#1 VOITIT!', 'Olit viimeinen juoksija!', 0);
      } else {
        hud.banner(this.winner ? `${this.winner.name} voitti!` : 'Kaikki jäivät kiinni!', '', 0);
      }
    },

    update(dt, time) {
      if (this.phase === 'off') return;
      this.time += dt;
      const p = this.player;
      const tungSpeed = Math.min(CFG.TUNG_MAX, CFG.TUNG_SPEED + CFG.TUNG_SPEED_PER_MIN * (this.playTime / 60));
      const opts = { storm, tungSpeed };

      // ---------- the bus ----------
      if (this.phase === 'bus') {
        bus.update(dt, time);
        const prog = bus.progress();
        const insideMap = Math.hypot(bus.pos.x, bus.pos.z) < CFG.PLAY_R;
        for (const a of this.actors) {
          if (a.state !== 'bus') continue;
          a.pos.copy(bus.pos);
          const want = a.isPlayer ? input.drop && insideMap : prog > a.ai.jumpAt && insideMap;
          const late = prog > 0.5 && !insideMap;   // nobody stays in the bus
          if (want || late) {
            a.state = 'fall';
            a.pos.y -= 4;
            a.vy = 0;
            a.vel.copy(bus.dir).multiplyScalar(CFG.BUS_SPEED * 0.5);
            if (!a.isPlayer) a.ai.land = randomLand(a.pos.x + bus.dir.x * 40, a.pos.z + bus.dir.z * 40, 120);
            if (a.isPlayer) { hud.mode('air'); sfx.jump(); hud.banner('Liidä alas!', 'Ohjaa sormella', 2.5); }
          }
        }
        let allDown = true;
        for (const a of this.actors) {
          if (a.state === 'fall' || a.state === 'glide') {
            let dx = 0, dz = 0;
            if (a.isPlayer) {
              const f = rig.forward();
              dx = f.x * input.moveY - f.z * input.moveX;
              dz = f.z * input.moveY + f.x * input.moveX;
            } else {
              dx = a.ai.land.x - a.pos.x; dz = a.ai.land.z - a.pos.z;
              const l = Math.hypot(dx, dz);
              if (l > 1) { dx /= l; dz /= l; } else { dx = dz = 0; }
            }
            if (a.fly(dx, dz, dt) && a.isPlayer) { hud.mode('ground'); sfx.step(0.3); }
          }
          if (a.state !== 'ground') allDown = false;
        }
        if (allDown) this.startGrace();
      }

      // ---------- hiding time ----------
      if (this.phase === 'grace') {
        const before = Math.ceil(this.graceT);
        this.graceT -= dt;
        const now = Math.ceil(this.graceT);
        if (now !== before && now <= 5 && now > 0) sfx.beep(false);
        hud.storm(`Tung-Tungit tulevat: ${Math.max(0, now)}`);
        if (this.graceT <= 0) this.spawnTungs();
      }

      // ---------- moving on the ground ----------
      if (this.phase !== 'off') {
        if (this.phase === 'play') this.playTime += dt;
        for (const a of this.actors) {
          if (a.state === 'rise') {
            a.riseT += dt;
            const h = getHeight(a.pos.x, a.pos.z);
            a.pos.y = h - 3 + Math.min(1, a.riseT / 1.4) * 3;
            if (a.riseT >= 1.4) { a.state = 'ground'; a.pos.y = h; a.stun = 0.4; }
            continue;
          }
          if (a.state !== 'ground') continue;
          a.stun = Math.max(0, a.stun - dt);
          let c;
          if (a.isPlayer && this.phase !== 'end') {
            const f = rig.forward();
            c = {
              dx: f.x * input.moveY - f.z * input.moveX,
              dz: f.z * input.moveY + f.x * input.moveX,
              sprint: input.sprint, jump: input.jump,
            };
          } else if (this.phase === 'end' && a.isPlayer) c = { dx: 0, dz: 0 };
          else c = think(a, this.actors, storm, dt);
          if (c.jump && a.jump() && a.isPlayer) sfx.jump();
          a.walk(c.dx, c.dz, c.sprint, dt, { ...opts, lunge: c.lunge });
        }
        // people bump into each other softly
        const A = this.actors;
        for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) {
          const a = A[i], b = A[j];
          if (a.state !== 'ground' || b.state !== 'ground') continue;
          const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d2 = dx * dx + dz * dz;
          const rr = a.radius + b.radius;
          if (d2 < rr * rr && d2 > 1e-6 && a.kind === b.kind) {
            const d = Math.sqrt(d2), push = (rr - d) / 2;
            a.pos.x -= (dx / d) * push; a.pos.z -= (dz / d) * push;
            b.pos.x += (dx / d) * push; b.pos.z += (dz / d) * push;
          }
        }
        // catching!
        if (this.phase === 'play') {
          for (const t of A) {
            if (t.kind !== 'tung' || t.state !== 'ground' || t.stun > 0) continue;
            for (const r of A) {
              if (r.kind !== 'runner' || r.state !== 'ground') continue;
              const dx = r.pos.x - t.pos.x, dz = r.pos.z - t.pos.z, dy = r.pos.y - t.pos.y;
              if (dx * dx + dz * dz < CFG.CATCH_DIST ** 2 && Math.abs(dy) < 1.3) this.catch(r, t);
            }
          }
          if (this.runners().length <= 1) this.finish();
        }
      }

      // ---------- sounds, storm, HUD ----------
      storm.update(dt, time);
      if (this.phase === 'play') {
        const out = storm.outside(p.pos.x, p.pos.z);
        hud.stormTint(out);
        if (out) hud.storm('Olet myrskyssä! Juokse valkoiseen ympyrään!');
        else if (storm.mode === 'wait') hud.storm(`Myrsky pienenee: ${fmt(storm.timeLeft)}`);
        else if (storm.mode === 'shrink') hud.storm(`Myrsky liikkuu! ${fmt(storm.timeLeft)}`);
        else hud.storm('');
      }
      if (this.phase === 'end') {
        this.endT += dt;
        if (this.endT > 2.5 && !this.ended) { this.ended = true; onEnd(this); }
      } else this.ended = false;

      let danger = 0;
      for (const a of this.actors) {
        if (a.kind !== 'tung' || a === p || a.state !== 'ground') continue;
        const d = a.pos.distanceTo(p.pos);
        danger = Math.max(danger, 1 - d / 45);
      }
      if (this.phase !== 'end') drumBeat(dt, p.kind === 'tung' ? Math.max(danger * 0.6, 0.15) : danger);
      sfx.setWind(p.state === 'fall' ? 1 : p.state === 'glide' ? 0.55 : p.state === 'bus' ? 0.35 : 0);

      if (p.state === 'ground' && p.grounded && p.speed > 1) {
        p.stepT += p.speed * dt;
        if (p.stepT > 1.7) {
          p.stepT = 0;
          sfx.step(p.kind === 'tung' ? 0.15 : 0.07);
          if (p.sprinting) fx.dust(p.pos);
        }
      }
      hud.stamina(p.stamina);

      for (const a of this.actors) {
        a.sync(dt);
        // far away characters are hidden to save work
        a.model.root.visible = a.model.root.visible && a.pos.distanceToSquared(rig.cam.position) < 170 * 170;
      }
    },
  };
  return M;
}
