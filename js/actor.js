// actor.js – one character in the game: you or a computer player.
// It can be a runner or a Tung-Tung, and it moves, jumps, falls and glides.
import * as THREE from 'three';
import { CFG } from './config.js';
import { makeRunner } from './chars/runner.js';
import { makeTung } from './chars/tung.js';
import { getHeight, isWet, LAKE } from './world/terrain.js';
import { colliders } from './grid.js';
import { angleDiff, clamp } from './util.js';

export class Actor {
  constructor(scene, { name, skin, isPlayer = false }) {
    this.scene = scene;
    this.name = name;
    this.skin = skin;
    this.isPlayer = isPlayer;
    this.kind = 'runner';
    this.state = 'bus';             // 'bus' | 'fall' | 'glide' | 'ground' | 'rise'
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.vy = 0;
    this.yaw = 0;
    this.radius = 0.4;
    this.stamina = 1;
    this.grounded = false;
    this.stun = 0;                  // seconds when it cannot move
    this.place = 0;                 // final place (1 = winner)
    this.catches = 0;
    this.stepT = 0;
    this.ai = {};
    this.model = skin ? makeRunner(skin) : makeTung(null);
    if (!skin) { this.kind = 'tung'; this.radius = 0.5; }
    this.model.root.visible = false;
    scene.add(this.model.root);
  }

  becomeTung() {
    this.scene.remove(this.model.root);
    this.kind = 'tung';
    this.model = makeTung(this.skin ? this.skin.body : null);
    this.scene.add(this.model.root);
    this.radius = 0.5;
    this.stamina = 1;
    this.stun = 1.2;
    this.sync(0);
  }

  remove() { this.scene.remove(this.model.root); }

  // Move on the ground. (dx, dz) = where to go (length 0..1).
  walk(dx, dz, sprint, dt, opts) {
    const len = Math.hypot(dx, dz);
    let max;
    if (this.kind === 'runner') {
      const canSprint = sprint && this.stamina > 0.02 && len > 0.3;
      max = canSprint ? CFG.SPRINT : CFG.WALK;
      if (canSprint) this.stamina = Math.max(0, this.stamina - dt / CFG.STAMINA_TIME);
      else this.stamina = Math.min(1, this.stamina + dt / CFG.STAMINA_REFILL);
      this.sprinting = canSprint;
    } else {
      max = this.isPlayer ? CFG.PLAYER_TUNG_SPEED : opts.tungSpeed;
      if (this.isPlayer && sprint && this.stamina > 0.02 && len > 0.3) {
        max *= 1.15;
        this.stamina = Math.max(0, this.stamina - dt / CFG.STAMINA_TIME);
      } else this.stamina = Math.min(1, this.stamina + dt / CFG.STAMINA_REFILL);
      if (opts.lunge) max = Math.max(max, CFG.TUNG_LUNGE);
    }
    if (opts.storm && opts.storm.outside(this.pos.x, this.pos.z)) max *= CFG.STORM_SLOW;
    if (this.stun > 0) max = 0;

    const k = Math.min(1, dt * (this.grounded ? 10 : 2.5));
    this.vel.x += (dx * max - this.vel.x) * k;
    this.vel.z += (dz * max - this.vel.z) * k;

    const ox = this.pos.x, oz = this.pos.z;
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    colliders.resolve(this.pos, this.radius);
    // nobody swims: stay out of the lake
    if (isWet(this.pos.x, this.pos.z)) {
      if (!isWet(this.pos.x, oz)) this.pos.z = oz;
      else if (!isWet(ox, this.pos.z)) this.pos.x = ox;
      else { this.pos.x = ox; this.pos.z = oz; }
    }
    this.keepInside();

    // gravity and jumping
    const h = getHeight(this.pos.x, this.pos.z);
    this.vy -= CFG.GRAVITY * dt;
    this.pos.y += this.vy * dt;
    if (this.pos.y <= h) {
      this.pos.y = h;
      this.vy = 0;
      this.grounded = true;
    } else if (this.pos.y > h + 0.05) this.grounded = false;

    const sp = Math.hypot(this.vel.x, this.vel.z);
    if (sp > 0.4) this.turnTo(Math.atan2(this.vel.x, this.vel.z), dt, 12);
    this.speed = sp;
  }

  jump() {
    if (!this.grounded || this.stun > 0) return false;
    this.vy = CFG.JUMP_V;
    this.grounded = false;
    return true;
  }

  // The mountains: a soft wall at the edge of the play area
  keepInside() {
    const r = Math.hypot(this.pos.x, this.pos.z);
    if (r > CFG.PLAY_R) {
      this.pos.x *= CFG.PLAY_R / r;
      this.pos.z *= CFG.PLAY_R / r;
    }
  }

  // Falling from the bus. (dx, dz) steers.
  fly(dx, dz, dt) {
    const h = getHeight(this.pos.x, this.pos.z);
    if (this.state === 'fall') {
      this.vy = Math.max(this.vy - 22 * dt, -32);
      if (this.pos.y - h < CFG.GLIDE_OPEN) this.state = 'glide';
    } else {
      this.vy += (-5.5 - this.vy) * Math.min(1, dt * 2);
    }
    const sp = this.state === 'fall' ? 9 : 13;
    this.vel.x += (dx * sp - this.vel.x) * Math.min(1, dt * 1.5);
    this.vel.z += (dz * sp - this.vel.z) * Math.min(1, dt * 1.5);
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    this.pos.y += this.vy * dt;
    this.keepInside();
    if (Math.hypot(dx, dz) > 0.1) this.turnTo(Math.atan2(dx, dz), dt, 3);
    const h2 = getHeight(this.pos.x, this.pos.z);
    if (this.pos.y <= h2) {
      this.pos.y = h2;
      this.vy = 0;
      this.state = 'ground';
      this.grounded = true;
      this.vel.multiplyScalar(0.3);
      this.outOfWater();
      return true;  // landed
    }
    return false;
  }

  // If you land in the lake, you are moved to the shore
  outOfWater() {
    if (!isWet(this.pos.x, this.pos.z)) return;
    const dx = this.pos.x - LAKE.x, dz = this.pos.z - LAKE.z;
    const d = Math.hypot(dx, dz) || 1;
    for (let r = d; r < LAKE.r * 2; r += 1) {
      const x = LAKE.x + (dx / d) * r, z = LAKE.z + (dz / d) * r;
      if (!isWet(x, z, 0.3)) { this.pos.set(x, getHeight(x, z), z); return; }
    }
  }

  turnTo(target, dt, rate) {
    this.yaw += clamp(angleDiff(this.yaw, target), -rate * dt, rate * dt);
  }

  // Put the 3D model where the actor is, and play the right animation
  sync(dt) {
    const root = this.model.root;
    root.visible = this.state !== 'bus';
    root.position.copy(this.pos);
    root.rotation.y = this.yaw;
    let mode = 'idle';
    if (this.state === 'fall') mode = 'fall';
    else if (this.state === 'glide') mode = 'glide';
    else if (!this.grounded) mode = 'air';
    else if (this.speed > 0.5) mode = 'run';
    this.model.animate(dt, mode, this.speed || 0);
  }
}
