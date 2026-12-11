// minimap.js – the round map in the top right corner.
import { CFG } from '../config.js';
import { getHeight, normalAt, colorAt, isWet, PADS } from '../world/terrain.js';
import * as THREE from 'three';

const R = CFG.PLAY_R + 30;   // how much of the world the map shows (from the middle)

export function createMinimap() {
  const cv = document.getElementById('minimap');
  const ctx = cv.getContext('2d');
  const S = cv.width;
  // draw the ground once into a picture
  const bg = document.createElement('canvas');
  bg.width = bg.height = 180;
  const b = bg.getContext('2d');
  const img = b.createImageData(180, 180);
  const c = new THREE.Color();
  for (let y = 0; y < 180; y++) for (let x = 0; x < 180; x++) {
    const wx = (x / 180 * 2 - 1) * R, wz = (y / 180 * 2 - 1) * R;
    const h = getHeight(wx, wz);
    if (isWet(wx, wz, 0)) c.set(0x3f8fb0).convertLinearToSRGB();
    else {
      colorAt(wx, wz, h, normalAt(wx, wz).y, c);
      c.convertLinearToSRGB();
      // shade by height so hills can be seen
      c.multiplyScalar(0.85 + Math.min(0.3, h * 0.012));
    }
    const i = (y * 180 + x) * 4;
    img.data[i] = c.r * 255; img.data[i + 1] = c.g * 255; img.data[i + 2] = c.b * 255; img.data[i + 3] = 255;
  }
  b.putImageData(img, 0, 0);
  // little squares for the places
  b.fillStyle = 'rgba(80,50,30,0.7)';
  for (const p of PADS) {
    if (p.id === 'lobby') continue;
    b.fillRect((p.x / R + 1) * 90 - 3, (p.z / R + 1) * 90 - 3, 6, 6);
  }

  const toMap = (x, z) => [(x / R + 1) * S / 2, (z / R + 1) * S / 2];

  return {
    // m = { player, actors, storm, bus, camYaw }
    draw(m) {
      ctx.clearRect(0, 0, S, S);
      ctx.save();
      ctx.beginPath(); ctx.arc(S / 2, S / 2, S / 2, 0, 7); ctx.clip();
      ctx.drawImage(bg, 0, 0, S, S);
      const st = m.storm;
      if (st.mode !== 'off') {
        // the storm: purple outside the circle
        const [sx, sy] = toMap(st.cx, st.cz);
        ctx.fillStyle = 'rgba(130,50,200,0.45)';
        ctx.beginPath();
        ctx.rect(0, 0, S, S);
        ctx.arc(sx, sy, st.r / R * S / 2, 0, Math.PI * 2, true);
        ctx.fill();
        if (st.next) {
          const [nx, ny] = toMap(st.next.cx, st.next.cz);
          ctx.strokeStyle = 'white'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
          ctx.beginPath(); ctx.arc(nx, ny, st.next.r / R * S / 2, 0, 7); ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      if (m.bus && m.bus.active) {
        const [ax, ay] = toMap(m.bus.start.x, m.bus.start.z);
        const e = m.bus.start.clone().addScaledVector(m.bus.dir, m.bus.length);
        const [bx, by] = toMap(e.x, e.z);
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3; ctx.setLineDash([4, 6]);
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
        ctx.setLineDash([]);
        const [px, py] = toMap(m.bus.pos.x, m.bus.pos.z);
        ctx.fillStyle = '#4cc9f0'; ctx.beginPath(); ctx.arc(px, py, 9, 0, 7); ctx.fill();
      }
      // others near you: Tung-Tungs red, runners blue (only the ones close by)
      const p = m.player;
      for (const a of m.actors) {
        if (a === p || a.state === 'bus') continue;
        const d = Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z);
        if (d > 60) continue;
        const [x, y] = toMap(a.pos.x, a.pos.z);
        ctx.fillStyle = a.kind === 'tung' ? '#ff3b30' : '#4cc9f0';
        ctx.strokeStyle = 'white'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill(); ctx.stroke();
      }
      // you: an arrow
      if (p && p.state !== 'bus') {
        const [x, y] = toMap(p.pos.x, p.pos.z);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(-m.camYaw + Math.PI);
        ctx.fillStyle = p.kind === 'tung' ? '#ff9f43' : '#ffd166';
        ctx.strokeStyle = '#2b2d42'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(9, 10); ctx.lineTo(0, 5); ctx.lineTo(-9, 10); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    },
  };
}
