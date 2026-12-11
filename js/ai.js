// ai.js – how the computer players think.
// Runners run away from Tung-Tungs. Tung-Tungs chase the nearest runner.
import { CFG } from './config.js';
import { colliders } from './grid.js';
import { isWet } from './world/terrain.js';

const SEE = 38;      // runners notice Tung-Tungs this far away

// Is the way ahead free? Looks a little ahead in the direction (dx, dz).
function free(a, dx, dz, dist) {
  const x = a.pos.x + dx * dist, z = a.pos.z + dz * dist;
  if (colliders.blocked(x, z, a.radius + 0.3)) return false;
  if (isWet(x, z, 0.3)) return false;
  if (Math.hypot(x, z) > CFG.PLAY_R - 2) return false;
  return true;
}

// Turn the wanted direction left or right until the way is free
function avoid(a, dx, dz) {
  if (free(a, dx, dz, 2.5) && free(a, dx, dz, 5)) return [dx, dz];
  const side = a.ai.side || (a.ai.side = Math.random() < 0.5 ? 1 : -1);
  for (let i = 1; i <= 6; i++) {
    for (const s of [side, -side]) {
      const ang = s * i * 0.45;
      const c = Math.cos(ang), sn = Math.sin(ang);
      const nx = dx * c - dz * sn, nz = dx * sn + dz * c;
      if (free(a, nx, nz, 3)) { if (s !== side) a.ai.side = s; return [nx, nz]; }
    }
  }
  return [-dx, -dz];
}

function randomTarget(storm) {
  const cx = storm.mode === 'off' ? 0 : storm.next ? storm.next.cx : storm.cx;
  const cz = storm.mode === 'off' ? 0 : storm.next ? storm.next.cz : storm.cz;
  const R = storm.mode === 'off' ? CFG.PLAY_R * 0.8 : Math.min(CFG.PLAY_R * 0.8, (storm.next ? storm.next.r : storm.r) * 0.85);
  for (let i = 0; i < 20; i++) {
    const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * R;
    const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
    if (Math.hypot(x, z) < CFG.PLAY_R - 10 && !isWet(x, z, 0.5)) return { x, z };
  }
  return { x: cx, z: cz };
}

// Decide what one computer player wants to do now. Gives { dx, dz, sprint, jump }.
export function think(a, actors, storm, dt) {
  const ai = a.ai;
  ai.t = (ai.t || 0) - dt;
  if (ai.bravery === undefined) {
    ai.bravery = 10 + Math.random() * 10;   // how close a Tung-Tung must be before sprinting
    ai.juke = Math.random() < 0.5 ? 1 : -1;
  }

  // stuck? then try another way for a moment
  const moved = Math.hypot(a.pos.x - (ai.lx ?? a.pos.x), a.pos.z - (ai.lz ?? a.pos.z));
  ai.lx = a.pos.x; ai.lz = a.pos.z;
  if (ai.wantMove && moved < dt * 0.8) ai.stuck = (ai.stuck || 0) + dt; else ai.stuck = 0;
  if (ai.stuck > 0.6) { ai.detour = 1.2; ai.side = -(ai.side || 1); ai.stuck = 0; }

  let dx = 0, dz = 0, sprint = false, jump = false;

  if (a.kind === 'runner') {
    // add up "run away" arrows from all nearby Tung-Tungs
    let near = Infinity;
    for (const o of actors) {
      if (o.kind !== 'tung' || o.state !== 'ground') continue;
      const ox = a.pos.x - o.pos.x, oz = a.pos.z - o.pos.z;
      const d = Math.hypot(ox, oz);
      if (d > SEE) continue;
      near = Math.min(near, d);
      const w = (1 - d / SEE) ** 2 + 0.05;
      dx += (ox / (d || 1)) * w;
      dz += (oz / (d || 1)) * w;
    }
    if (near < SEE) {
      const l = Math.hypot(dx, dz) || 1;
      dx /= l; dz /= l;
      // very close: dodge to the side
      if (near < 5) {
        const ang = ai.juke * 0.7;
        const c = Math.cos(ang), s = Math.sin(ang);
        [dx, dz] = [dx * c - dz * s, dx * s + dz * c];
        if (near < 2.2 && Math.random() < dt * 1.5) jump = true;
      }
      // don't run into the mountains or the storm: lean towards the middle
      const cx = storm.mode === 'off' ? 0 : storm.cx, cz = storm.mode === 'off' ? 0 : storm.cz;
      const r = storm.mode === 'off' ? CFG.PLAY_R : Math.min(storm.r, CFG.PLAY_R);
      const tx = cx - a.pos.x, tz = cz - a.pos.z, td = Math.hypot(tx, tz) || 1;
      const edge = Math.max(0, (td - r * 0.6) / (r * 0.4));
      dx += (tx / td) * edge * 1.2;
      dz += (tz / td) * edge * 1.2;
      sprint = near < ai.bravery;
      ai.target = null;
    } else {
      // nothing scary: walk to a random place (inside the next storm circle)
      if (!ai.target || ai.t <= 0 || Math.hypot(ai.target.x - a.pos.x, ai.target.z - a.pos.z) < 4 || storm.outside(ai.target.x, ai.target.z)) {
        ai.target = randomTarget(storm);
        ai.t = 8 + Math.random() * 10;
        ai.rest = Math.random() < 0.3 ? 1 + Math.random() * 3 : 0;
      }
      if (ai.rest > 0) ai.rest -= dt;
      else {
        dx = ai.target.x - a.pos.x;
        dz = ai.target.z - a.pos.z;
        sprint = storm.outside(a.pos.x, a.pos.z);
      }
    }
  } else {
    // Tung-Tung: pick the nearest runner every now and then (it likes you a little more)
    if (!ai.prey || ai.t <= 0 || ai.prey.kind !== 'runner') {
      let best = null, bd = Infinity;
      for (const o of actors) {
        if (o.kind !== 'runner' || o.state !== 'ground') continue;
        const d = Math.hypot(o.pos.x - a.pos.x, o.pos.z - a.pos.z) * (o.isPlayer ? 0.8 : 1);
        if (d < bd) { bd = d; best = o; }
      }
      ai.prey = best;
      ai.t = 0.6 + Math.random() * 0.5;
    }
    const p = ai.prey;
    if (p) {
      const d = Math.hypot(p.pos.x - a.pos.x, p.pos.z - a.pos.z);
      const lead = Math.min(d / 8, 1) * 0.6;   // aim a little ahead of the runner
      dx = p.pos.x + p.vel.x * lead - a.pos.x;
      dz = p.pos.z + p.vel.z * lead - a.pos.z;
      ai.lunge = d < 6;
      if (d < 2.5 && !p.grounded && a.grounded && Math.random() < dt * 3) jump = true;
    }
    // keep a little apart from other Tung-Tungs so they spread out
    for (const o of actors) {
      if (o === a || o.kind !== 'tung') continue;
      const ox = a.pos.x - o.pos.x, oz = a.pos.z - o.pos.z, d = Math.hypot(ox, oz);
      if (d < 6 && d > 0.01) { dx += (ox / d) * (6 - d) * 0.6; dz += (oz / d) * (6 - d) * 0.6; }
    }
  }

  const l = Math.hypot(dx, dz);
  ai.wantMove = l > 0.01;
  if (l > 0.01) {
    dx /= l; dz /= l;
    if (ai.detour > 0) {
      ai.detour -= dt;
      const ang = (ai.side || 1) * 1.3;
      const c = Math.cos(ang), s = Math.sin(ang);
      [dx, dz] = [dx * c - dz * s, dx * s + dz * c];
    }
    [dx, dz] = avoid(a, dx, dz);
  }
  return { dx, dz, sprint, jump, lunge: a.kind === 'tung' && ai.lunge };
}
