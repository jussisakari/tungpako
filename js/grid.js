// grid.js – remembers where trees, rocks and walls are, so nobody walks through them.
// The world is cut into squares; each square knows the things inside it.

export class ColliderGrid {
  constructor(cell = 8) {
    this.cell = cell;
    this.cells = new Map();
  }
  _key(ix, iz) { return ix * 73856093 ^ iz * 19349663; }
  _add(c, minx, minz, maxx, maxz) {
    const s = this.cell;
    minx -= 1; minz -= 1; maxx += 1; maxz += 1; // a little extra so nearby characters find it
    for (let ix = Math.floor(minx / s); ix <= Math.floor(maxx / s); ix++)
      for (let iz = Math.floor(minz / s); iz <= Math.floor(maxz / s); iz++) {
        const k = this._key(ix, iz);
        let a = this.cells.get(k);
        if (!a) this.cells.set(k, (a = []));
        a.push(c);
      }
  }
  // a round thing (tree trunk, rock)
  addCircle(x, z, r, extra = null) { this._add({ t: 0, x, z, r, ...extra }, x - r, z - r, x + r, z + r); }
  // a box-shaped thing (wall, house). hw and hd = half width and half depth
  addBox(x, z, hw, hd) { this._add({ t: 1, x, z, hw, hd }, x - hw, z - hd, x + hw, z + hd); }

  near(x, z) { return this.cells.get(this._key(Math.floor(x / this.cell), Math.floor(z / this.cell))) || null; }

  // Is there something at (x, z) within radius r?
  blocked(x, z, r) {
    const a = this.near(x, z);
    if (!a) return false;
    for (const c of a) {
      if (c.t === 0) { if ((x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + r) ** 2) return true; }
      else if (Math.abs(x - c.x) < c.hw + r && Math.abs(z - c.z) < c.hd + r) return true;
    }
    return false;
  }

  // Push a character (pos.x, pos.z) out of anything it overlaps
  resolve(pos, r) {
    const a = this.near(pos.x, pos.z);
    if (!a) return;
    for (const c of a) {
      if (c.t === 0) {
        const dx = pos.x - c.x, dz = pos.z - c.z;
        const d2 = dx * dx + dz * dz, rr = c.r + r;
        if (d2 < rr * rr) {
          const d = Math.sqrt(d2) || 0.001;
          pos.x = c.x + (dx / d) * rr;
          pos.z = c.z + (dz / d) * rr;
        }
      } else {
        const px = Math.max(c.x - c.hw, Math.min(pos.x, c.x + c.hw));
        const pz = Math.max(c.z - c.hd, Math.min(pos.z, c.z + c.hd));
        const dx = pos.x - px, dz = pos.z - pz;
        const d2 = dx * dx + dz * dz;
        if (d2 > 1e-8) {
          if (d2 < r * r) {
            const d = Math.sqrt(d2);
            pos.x = px + (dx / d) * r;
            pos.z = pz + (dz / d) * r;
          }
        } else {
          // inside the box: leave by the closest side
          const ox = c.hw + r - Math.abs(pos.x - c.x), oz = c.hd + r - Math.abs(pos.z - c.z);
          if (ox < oz) pos.x += Math.sign(pos.x - c.x || 1) * ox;
          else pos.z += Math.sign(pos.z - c.z || 1) * oz;
        }
      }
    }
  }
}

export const colliders = new ColliderGrid(8);
// tree tops (leaves): only the camera cares about these
export const canopies = new ColliderGrid(8);

// Is the point (x, y, z) inside the leaves of a tree?
export function inCanopy(x, y, z) {
  const a = canopies.near(x, z);
  if (!a) return false;
  for (const c of a) if (y > c.y0 && y < c.y1 && (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r) return true;
  return false;
}
