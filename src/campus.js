// Loads the campus data and answers questions about it:
// what is solid, where can you walk, and what is the best way from A to B.
// Map coordinates are metres: x is east, y is north.

const COST = [0, 1, 1.15, 0, 2.2, 1.9];     // by grid letter: b path, c plaza, e grass, f road

export async function loadCampus() {
  const get = async (f) => {
    const r = await fetch(new URL(`../data/${f}.json`, import.meta.url));
    if (!r.ok) throw new Error(`${f}.json did not load (${r.status})`);
    return r.json();
  };
  const [data, places, shops, buses] = await Promise.all(['campus', 'places', 'shops', 'buses'].map(get));
  return new Campus({ ...data, buses }, places, shops);
}

export function insideRings(rings, x, y) {
  let inside = false;
  for (const r of rings) {
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i], [xj, yj] = r[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

export class Campus {
  constructor(data, places, shops) {
    Object.assign(this, data);
    this.shops = shops;
    [this.west, this.south, this.east, this.north] = data.bounds;
    this.nx = (this.east - this.west) / this.cell;
    this.ny = (this.north - this.south) / this.cell;
    this.cost = new Float32Array(this.nx * this.ny);
    data.grid.forEach((row, j) => {
      let i = 0;
      for (const [, letter, n] of row.matchAll(/([a-f])(\d+)/g)) {
        this.cost.fill(COST[letter.charCodeAt(0) - 97], j * this.nx + i, j * this.nx + i + +n);
        i += +n;
      }
    });
    // Put every place on ground you can actually stand on.
    this.places = places.map((p) => ({ ...p, ...this.nearestWalkable(p.x, p.y) }));
    for (const p of this.places) p.z = this.height(p.x, p.y);

    this.hash = new Map();
    for (const b of data.buildings) if (!b.over) for (const r of b.rings) this.addWalls(r);   // `over` parts bridge a road
    for (const r of [...data.walls, ...data.planters]) this.addWalls(r);
    for (const [x, y] of [...data.pillars, ...data.hive.columns]) this.addSolid({ x, y, r: 0.4 });
    for (const [x, y, r] of [...data.rounds, ...data.fins]) this.addSolid({ x, y, r });
    for (const [x, y] of data.tables) this.addSolid({ x, y, r: 0.85 });
    for (const [x, y] of data.hive.towers) this.addSolid({ x, y, r: 4.4 });
    for (const [x, y, s] of data.trees) this.addSolid({ x, y, r: 0.35 * s });
  }

  // ---- Heights: the ground, then floors and stairs on top of it ----
  land(x, y) {
    const t = this.terrain, u = Math.max(0, Math.min(t.nx - 1.001, (x - t.x) / t.step)), v = Math.max(0, Math.min(t.ny - 1.001, (y - t.y) / t.step));
    const i = Math.floor(u), j = Math.floor(v), k = j * t.nx + i, p = u - i, q = v - j;
    const a = t.cm[k], b = t.cm[k + 1], c = t.cm[k + t.nx], d = t.cm[k + t.nx + 1];
    return (p + q < 1 ? a + (b - a) * p + (c - a) * q : d + (c - d) * (1 - p) + (b - d) * (1 - q)) / 100;
  }
  // The stair or floor at a point, if there is one.
  floorAt(x, y) {
    for (const list of [this.stairs, this.floors]) {
      for (const f of list) {
        f.box ??= f.rings[0].reduce((m, [a, b]) => [Math.min(m[0], a), Math.min(m[1], b), Math.max(m[2], a), Math.max(m[3], b)], [1e9, 1e9, -1e9, -1e9]);
        if (x >= f.box[0] && x <= f.box[2] && y >= f.box[1] && y <= f.box[3] && insideRings(f.rings, x, y)) return f;
      }
    }
    return null;
  }
  height(x, y) {
    const f = this.floorAt(x, y);
    if (!f) return this.land(x, y);
    if (f.z !== undefined) return f.z;
    const dx = f.b[0] - f.a[0], dy = f.b[1] - f.a[1];
    return f.za + (f.zb - f.za) * Math.max(0, Math.min(1, ((x - f.a[0]) * dx + (y - f.a[1]) * dy) / (dx * dx + dy * dy)));
  }
  ceiling(x, y) {
    const f = this.floorAt(x, y);
    if (f) return f.ceiling ?? Infinity;
    this.bridges ??= this.buildings.filter((b) => b.over);
    return this.bridges.find((b) => insideRings(b.rings, x, y))?.low ?? Infinity;
  }

  // One small step. You cannot climb or drop more than a step's height, so ledges act as walls.
  move(x, y, dx, dy, radius) {
    const h = this.height(x, y), ok = (p) => Math.abs(this.height(p[0], p[1]) - h) < 0.62;
    for (const d of [[dx, dy], [dx, 0], [0, dy]]) {
      const p = this.collide(x + d[0], y + d[1], radius);
      if (ok(p)) return p;
    }
    return [x, y];
  }

  // ---- Solid things, kept in 12 m squares so that lookups stay fast ----
  addWalls(ring) {
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      this.addSolid({ ax: a[0], ay: a[1], bx: b[0], by: b[1] });
    });
  }
  addSolid(s) {
    const r = s.r ?? 0;
    const x0 = Math.min(s.ax ?? s.x, s.bx ?? s.x) - r, x1 = Math.max(s.ax ?? s.x, s.bx ?? s.x) + r;
    const y0 = Math.min(s.ay ?? s.y, s.by ?? s.y) - r, y1 = Math.max(s.ay ?? s.y, s.by ?? s.y) + r;
    for (let i = Math.floor(x0 / 12); i <= Math.floor(x1 / 12); i++) {
      for (let j = Math.floor(y0 / 12); j <= Math.floor(y1 / 12); j++) {
        const k = i * 1000 + j;
        if (!this.hash.has(k)) this.hash.set(k, []);
        this.hash.get(k).push(s);
      }
    }
  }
  *solidsNear(x, y, d) {
    for (let i = Math.floor((x - d) / 12); i <= Math.floor((x + d) / 12); i++) {
      for (let j = Math.floor((y - d) / 12); j <= Math.floor((y + d) / 12); j++) {
        yield* this.hash.get(i * 1000 + j) ?? [];
      }
    }
  }

  // Pushes a circle out of anything solid and returns where it ends up.
  collide(x, y, radius) {
    for (let pass = 0; pass < 2; pass++) {
      for (const s of this.solidsNear(x, y, radius)) {
        let cx = s.x, cy = s.y, min = radius + (s.r ?? 0);
        if (s.r === undefined) {
          const dx = s.bx - s.ax, dy = s.by - s.ay;
          const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (y - s.ay) * dy) / (dx * dx + dy * dy)));
          cx = s.ax + dx * t; cy = s.ay + dy * t;
        }
        const d = Math.hypot(x - cx, y - cy);
        if (d < min && d > 1e-6) { x = cx + ((x - cx) / d) * min; y = cy + ((y - cy) / d) * min; }
      }
    }
    return [
      Math.max(this.west + 2, Math.min(this.east - 2, x)),
      Math.max(this.south + 2, Math.min(this.north - 2, y)),
    ];
  }

  // How far you can see from a point in one direction before a wall is in the way.
  clearDistance(x, y, dx, dy, max) {
    let best = max;
    for (const s of this.solidsNear(x + (dx * max) / 2, y + (dy * max) / 2, max / 2 + 1)) {
      if (s.r !== undefined) {
        if (s.r < 1) continue;               // the camera may pass pillars and trunks
        const t = (s.x - x) * dx + (s.y - y) * dy, off = Math.abs((s.x - x) * dy - (s.y - y) * dx);
        if (t > 0 && off < s.r) best = Math.min(best, Math.max(0, t - Math.sqrt(s.r ** 2 - off ** 2)));
      } else {
        const ex = s.bx - s.ax, ey = s.by - s.ay, den = dx * ey - dy * ex;
        if (Math.abs(den) < 1e-9) continue;
        const t = ((s.ax - x) * ey - (s.ay - y) * ex) / den, u = ((s.ax - x) * dy - (s.ay - y) * dx) / den;
        if (t > 0 && u >= 0 && u <= 1) best = Math.min(best, t);
      }
    }
    return best;
  }

  // ---- Route finding (A*) ----
  index(x, y) {
    const i = Math.floor((x - this.west) / this.cell), j = Math.floor((y - this.south) / this.cell);
    return i < 0 || j < 0 || i >= this.nx || j >= this.ny ? -1 : j * this.nx + i;
  }
  point(k) {
    return [this.west + ((k % this.nx) + 0.5) * this.cell, this.south + (Math.floor(k / this.nx) + 0.5) * this.cell];
  }
  nearestWalkable(x, y) {
    let best = null, bd = Infinity;
    for (let i = -16; i <= 16; i++) for (let j = -16; j <= 16; j++) {
      const k = this.index(x + i * this.cell, y + j * this.cell);
      if (k < 0 || !this.cost[k]) continue;
      const [px, py] = this.point(k), d = Math.hypot(px - x, py - y);
      if (d < bd) { bd = d; best = { x: px, y: py }; }
    }
    return best ?? { x, y };
  }

  findPath(from, to) {
    const a0 = this.nearestWalkable(from.x, from.y), z0 = this.nearestWalkable(to.x, to.y);
    const start = this.index(a0.x, a0.y), goal = this.index(z0.x, z0.y);
    const { nx, cost } = this, n = cost.length;
    const best = new Float32Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n);
    const gx = goal % nx, gy = Math.floor(goal / nx);
    const heap = new Heap();
    best[start] = 0; heap.push(start, 0);
    while (heap.size) {
      const c = heap.pop();
      if (c === goal) break;
      if (done[c]) continue;
      done[c] = 1;
      const cx = c % nx, cy = Math.floor(c / nx);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const x = cx + i, y = cy + j;
        if ((!i && !j) || x < 0 || y < 0 || x >= nx || y >= this.ny) continue;
        const k = y * nx + x;
        if (!cost[k] || done[k] || !cost[cy * nx + x] || !cost[y * nx + cx]) continue;
        const w = best[c] + (i && j ? Math.SQRT2 : 1) * cost[k];
        if (w < best[k]) { best[k] = w; prev[k] = c; heap.push(k, w + Math.hypot(x - gx, y - gy)); }
      }
    }
    if (goal !== start && prev[goal] < 0) return null;
    const cells = [];
    for (let k = goal; k !== -1; k = prev[k]) cells.push(k);
    cells.reverse();
    return this.straighten(cells, best).map((k) => this.point(k));
  }

  // Replaces zig-zags with straight lines wherever that is no worse to walk.
  straighten(cells, best) {
    const out = [cells[0]];
    for (let i = 0; i < cells.length - 1;) {
      let j = i + 1;
      while (j + 1 < cells.length && this.lineCost(cells[i], cells[j + 1]) <= best[cells[j + 1]] - best[cells[i]] + 0.3) j++;
      out.push(cells[j]); i = j;
    }
    return out;
  }
  lineCost(a, b) {
    const { nx, cost } = this, ax = a % nx, ay = Math.floor(a / nx), bx = b % nx, by = Math.floor(b / nx);
    const len = Math.hypot(bx - ax, by - ay), steps = Math.ceil(len * 3);
    let sum = 0;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps, c = cost[Math.round(ay + (by - ay) * t) * nx + Math.round(ax + (bx - ax) * t)];
      if (!c) return Infinity;
      sum += c;
    }
    return (sum / steps) * len;
  }
}

class Heap {
  constructor() { this.k = []; this.p = []; }
  get size() { return this.k.length; }
  push(k, p) {
    let i = this.k.length;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (this.p[up] <= p) break;
      this.k[i] = this.k[up]; this.p[i] = this.p[up]; i = up;
    }
    this.k[i] = k; this.p[i] = p;
  }
  pop() {
    const top = this.k[0], k = this.k.pop(), p = this.p.pop(), n = this.k.length;
    if (!n) return top;
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= n) break;
      if (c + 1 < n && this.p[c + 1] < this.p[c]) c++;
      if (this.p[c] >= p) break;
      this.k[i] = this.k[c]; this.p[i] = this.p[c]; i = c;
    }
    this.k[i] = k; this.p[i] = p;
    return top;
  }
}
