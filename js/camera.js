// camera.js – the camera behind your shoulder. Drag on the right side to turn it.
import * as THREE from 'three';
import { getHeight } from './world/terrain.js';
import { inCanopy } from './grid.js';
import { clamp } from './util.js';

export function createCamera() {
  const cam = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 3500);
  const rig = {
    cam,
    yaw: 0,             // turning left-right
    pitch: 0.28,        // looking down a little
    dist: 6,
    target: new THREE.Vector3(),
    smooth: new THREE.Vector3(),
    first: true,
    turn(dx, dy) {
      this.yaw -= dx * 0.006;
      this.pitch = clamp(this.pitch + dy * 0.004, -0.25, 1.2);
    },
    // Follow a point (the player's head)
    follow(p, dt, dist = 6, heightOff = 1.7) {
      this.target.set(p.x, p.y + heightOff, p.z);
      if (this.first) { this.smooth.copy(this.target); this.first = false; }
      this.smooth.lerp(this.target, Math.min(1, dt * 12));
      this.dist += (dist - this.dist) * Math.min(1, dt * 3);
      const cp = Math.cos(this.pitch);
      const dir = new THREE.Vector3(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp);
      // shorten the camera arm so it never goes into a hill
      let d = this.dist;
      // ...and so it does not go into the leaves of a tree
      for (let i = 1; i <= 10; i++) {
        const t = (i / 10) * d;
        const x = this.smooth.x - dir.x * t, y = this.smooth.y + dir.y * t, z = this.smooth.z - dir.z * t;
        if (y < getHeight(x, z) + 0.4 || (t > 1 && inCanopy(x, y, z))) { d = Math.max(1.2, t - d / 10); break; }
      }
      // come in fast, go back out slowly, so the camera does not jump
      this.arm = this.arm === undefined || d < this.arm ? d : this.arm + (d - this.arm) * Math.min(1, dt * 2.5);
      d = this.arm;
      cam.position.set(this.smooth.x - dir.x * d, this.smooth.y + dir.y * d, this.smooth.z - dir.z * d);
      const g = getHeight(cam.position.x, cam.position.z) + 0.35;
      if (cam.position.y < g) cam.position.y = g;
      // look a bit over the shoulder
      const look = this.smooth.clone();
      look.x -= Math.cos(this.yaw) * 0.5;
      look.z += Math.sin(this.yaw) * 0.5;
      cam.lookAt(look);
    },
    // Slowly circle around a point (title and end screens)
    orbit(center, dt, radius, height, speed = 0.05) {
      this.yaw += dt * speed;
      cam.position.set(center.x + Math.sin(this.yaw) * radius, center.y + height, center.z + Math.cos(this.yaw) * radius);
      const g = getHeight(cam.position.x, cam.position.z) + 2;
      if (cam.position.y < g) cam.position.y = g;
      cam.lookAt(center);
    },
    // Which way is "forward" for the joystick (on the ground, from the camera)
    forward() { return { x: Math.sin(this.yaw), z: Math.cos(this.yaw) }; },
  };
  return rig;
}
