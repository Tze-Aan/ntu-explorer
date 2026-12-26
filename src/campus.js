// Loads the campus data and answers questions about it:
// what is solid, where can you walk, and what is the best way from A to B.
// Map coordinates are metres: x is east, y is north.

const COST = [0, 1, 1.3, 0, 2.2, 1.9];      // by grid letter: b covered walkway or deck, c open path or plaza, e grass, f road

const SIZE = 2.6e6;                           // roughly how many bytes campus.json unpacks to, for the loading bar

// loaded: called with how much of the map has arrived, from 0 to 1.
export async function loadCampus(loaded = () => {}) {
  const get = async (f) => {
    const r = await fetch(new URL(`../data/${f}.json`, import.meta.url));
    if (!r.ok) throw new Error(`${f}.json did not load (${r.status})`);
    if (f !== 'campus' || !r.body) return r.json();
    const parts = [], reader = r.body.getReader();
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value); size += value.length; loaded(Math.min(1, size / SIZE));
    }
    return JSON.parse(await new Blob(parts).text());
  };
  const [data, places, shops, buses] = await Promise.all(['campus', 'places', 'shops', 'buses'].map(get));
  return new Campus({ ...data, buses }, places, shops);
}

// A number that changes whenever the walkable ground does. Walks worked out beforehand are only used on the map they were made for.
export function fingerprint(map) {
  let h = 7;
  for (const row of [...map.grid, ...Object.values(map.under)]) for (let i = 0; i < row.length; i += 3) h = (h * 31 + row.charCodeAt(i)) | 0;
  return h >>> 0;
}

export function insideRings(rings, x, y) {
  let inside = false;
  for (let k = 0; k < rings.length; k++) {                  // asked very often while the map loads, so kept plain
    const r = rings[k];
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const p = r[i], q = r[j];
      if (p[1] > y !== q[1] > y && x < ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]) + p[0]) inside = !inside;
    }
  }
  return inside;
}

const STEP = 0.62;                            // the highest step a person can take

export class Campus {
  constructor(data, places, shops) {
    Object.assign(this, data);
    this.shops = shops;
    [this.west, this.south, this.east, this.north] = data.bounds;
    this.nx = (this.east - this.west) / this.cell;
    this.ny = (this.north - this.south) / this.cell;
    // Two layers of squares: the top surface, then the floors that lie underneath another floor.
    this.layer = this.nx * this.ny;
    this.cost = new Float32Array(this.layer * 2);
    const fill = (row, start) => {
      let i = start;
      for (const [, letter, n] of row.matchAll(/([a-f])(\d+)/g)) { this.cost.fill(COST[letter.charCodeAt(0) - 97], i, i + +n); i += +n; }
    };
    data.grid.forEach((row, j) => fill(row, j * this.nx));
    for (const [j, row] of Object.entries(data.under)) fill(row, this.layer + j * this.nx);
    // Squares where you walk from one layer into the other.
    this.links = new Map();
    for (const [low, top] of data.links) for (const [a, b] of [[low + this.layer, top], [top, low + this.layer]]) {
      if (!this.links.has(a)) this.links.set(a, []);
      this.links.get(a).push(b);
    }

    this.hash = new Map();
    // A few low blocks sit in a hillside. Lift their roofs clear of the slope, so nobody can walk down into them.
    for (const b of data.buildings) {
      const slope = Math.max(...b.rings[0].map(([x, y]) => this.land(x, y)));
      if (!b.over && ['hall', 'slab'].includes(b.style) && b.top < slope + 0.5) b.top = slope + 3;
    }
    for (const b of data.buildings) if (!b.over) for (const r of b.rings) this.addWalls(r, b.low, b.top);   // `over` parts bridge a road
    for (const r of data.walls) this.addWalls(r, 4.3, 8.2);
    for (const r of data.planters) this.addWalls(r, 0, 1);
    for (const [x, y, z, tall] of data.pillars) this.addSolid({ x, y, r: 0.4, low: z, high: z + tall });
    for (const [x, y] of data.hive.columns) this.addSolid({ x, y, r: 0.4, low: data.hive.z, high: 0 });
    for (const [x, y, r] of [...data.rounds, ...data.fins]) this.addSolid({ x, y, r, low: 4.3, high: 22 });
    for (const [x, y, z] of data.tables) this.addSolid({ x, y, r: 0.85, low: z, high: z + 1 });
    for (const [x, y, z, a, car] of data.bays) if (car) for (const d of [-1.3, 0, 1.3]) this.addSolid({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, r: 0.95, low: z, high: z + 1.4 });
    for (const [x, y, low, high] of data.piers) this.addSolid({ x, y, r: 1.05, low, high });
    for (const [x, y] of data.hive.towers) this.addSolid({ x, y, r: 4.4, low: data.hive.z, high: 9 });
    for (const [x, y, s] of data.trees) this.addSolid({ x, y, r: 0.35 * s });

    // Put every place on ground you can actually stand on.
    this.places = places.map((p) => ({ ...p, ...this.nearestWalkable(p.x, p.y, p.z) }));
  }

  // ---- Heights: the ground, then floors and stairs on top of it ----
  land(x, y) {
    const t = this.terrain, u = Math.max(0, Math.min(t.nx - 1.001, (x - t.x) / t.step)), v = Math.max(0, Math.min(t.ny - 1.001, (y - t.y) / t.step));
    const i = Math.floor(u), j = Math.floor(v), k = j * t.nx + i, p = u - i, q = v - j;
    const a = t.cm[k], b = t.cm[k + 1], c = t.cm[k + t.nx], d = t.cm[k + t.nx + 1];
    return (p + q < 1 ? a + (b - a) * p + (c - a) * q : d + (c - d) * (1 - p) + (b - d) * (1 - q)) / 100;
  }
  // Every stair and floor at a point. They can lie above each other.
  floorsAt(x, y) {
    this.tiles ??= this.sortFloors();
    return (this.tiles.get(Math.floor(x / 16) * 1000 + Math.floor(y / 16)) ?? []).filter((f) =>
      x >= f.box[0] && x <= f.box[2] && y >= f.box[1] && y <= f.box[3] && insideRings(f.rings, x, y));
  }
  sortFloors() {
    const tiles = new Map();
    for (const f of [...this.stairs, ...this.floors]) {
      const b = f.box = f.rings[0].reduce((m, [a, c]) => [Math.min(m[0], a), Math.min(m[1], c), Math.max(m[2], a), Math.max(m[3], c)], [1e9, 1e9, -1e9, -1e9]);
      for (let i = Math.floor(b[0] / 16); i <= Math.floor(b[2] / 16); i++) for (let j = Math.floor(b[1] / 16); j <= Math.floor(b[3] / 16); j++) {
        const k = i * 1000 + j;
        if (!tiles.has(k)) tiles.set(k, []);
        tiles.get(k).push(f);
      }
    }
    return tiles;
  }
  heightOn(f, x, y) {
    if (f.z !== undefined) return f.z;
    const dx = f.b[0] - f.a[0], dy = f.b[1] - f.a[1];
    return f.za + (f.zb - f.za) * Math.max(0, Math.min(1, ((x - f.a[0]) * dx + (y - f.a[1]) * dy) / (dx * dx + dy * dy)));
  }
  // The floor or stair that someone at height z stands on. Without z: the topmost one.
  floorAt(x, y, z = Infinity) {
    let best = null, low = null, bh = -Infinity, lh = Infinity;
    for (const f of this.floorsAt(x, y)) {
      const h = this.heightOn(f, x, y);
      if (h <= z + STEP && h > bh) { best = f; bh = h; }
      if (h < lh) { low = f; lh = h; }
    }
    return best ?? low;
  }
  height(x, y, z = Infinity) {
    const f = this.floorAt(x, y, z);
    return f ? this.heightOn(f, x, y) : this.land(x, y);
  }
  ceiling(x, y, z = Infinity) {
    const f = this.floorAt(x, y, z);
    if (f) return f.ceiling ?? Infinity;
    this.bridges ??= this.buildings.filter((b) => b.over);
    return this.bridges.find((b) => insideRings(b.rings, x, y))?.low ?? Infinity;
  }

  // One small step. You cannot climb or drop more than a step's height, so ledges act as walls.
  move(x, y, z, dx, dy, radius) {
    const h = this.height(x, y, z), ok = (p) => {
      if (Math.abs(this.height(p[0], p[1], h) - h) >= STEP) return false;
      const q = this.collide(p[0], p[1], h, radius);        // still touching something: a corner too tight to enter
      return Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.1 && !this.crosses(x, y, p[0], p[1], h);
    };
    for (const d of [[dx, dy], [dx, 0], [0, dy]]) {
      const p = this.collide(x + d[0], y + d[1], h, radius);
      if (ok(p)) return p;
    }
    return [x, y];
  }

  // ---- Solid things, kept in 12 m squares so that lookups stay fast ----
  addWalls(ring, low, high) {
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      this.addSolid({ ax: a[0], ay: a[1], bx: b[0], by: b[1], low, high });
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
  collide(x, y, z, radius, wallsOnly = false) {
    for (let pass = 0; pass < 2; pass++) {
      for (const s of this.solidsNear(x, y, radius)) {
        if (wallsOnly && s.r !== undefined) continue;
        if (s.low > z + 1.6 || s.high < z + 0.5) continue;          // above or below you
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

  // Would this small step go through a wall? Two walls that meet can otherwise push you through each other.
  crosses(x, y, tx, ty, z) {
    const dx = tx - x, dy = ty - y, side = (ax, ay, bx, by, px, py) => (bx - ax) * (py - ay) - (by - ay) * (px - ax);
    if (!dx && !dy) return false;
    for (const s of this.solidsNear(x, y, 0.5)) {
      if (s.r !== undefined || s.low > z + 1.6 || s.high < z + 0.5) continue;
      if (side(s.ax, s.ay, s.bx, s.by, x, y) * side(s.ax, s.ay, s.bx, s.by, tx, ty) < 0 && side(x, y, tx, ty, s.ax, s.ay) * side(x, y, tx, ty, s.bx, s.by) < 0) return true;
    }
    return false;
  }

  // How far you can see from a point in one direction before a wall is in the way.
  clearDistance(x, y, z, dx, dy, max) {
    let best = max;
    for (const s of this.solidsNear(x + (dx * max) / 2, y + (dy * max) / 2, max / 2 + 1)) {
      if (s.low > z + 2 || s.high < z + 1.2) continue;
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
    k %= this.layer;
    return [this.west + ((k % this.nx) + 0.5) * this.cell, this.south + (Math.floor(k / this.nx) + 0.5) * this.cell];
  }
  // The height of a square. Lower squares lie under the topmost floor.
  // How easy it is to walk at a point, on the floor at height z. Zero means blocked.
  costAt(x, y, z) {
    const t = this.index(x, y);
    if (t < 0) return 0;
    const k = [t, t + this.layer].filter((q) => this.cost[q]).sort((a, b) => Math.abs(this.level(a) - z) - Math.abs(this.level(b) - z))[0];
    return k !== undefined && Math.abs(this.level(k) - z) < 2 ? this.cost[k] : 0;
  }
  level(k) {
    const [x, y] = this.point(k);
    if (k < this.layer) return this.height(x, y);
    return this.height(x, y, this.height(x, y) - 1.5);
  }
  nearestWalkable(x, y, z, reach = 16) {
    let best = null, bd = Infinity;
    for (let i = -reach; i <= reach; i++) for (let j = -reach; j <= reach; j++) {
      const t = this.index(x + i * this.cell, y + j * this.cell);
      if (t < 0) continue;
      const [px, py] = this.point(t), flat = Math.hypot(px - x, py - y);
      if (flat >= bd) continue;
      for (const k of [t, t + this.layer]) {
        if (!this.cost[k]) continue;
        const h = this.level(k), d = flat + (z === undefined ? 0 : Math.abs(h - z) * 3);
        if (d < bd) { bd = d; best = { x: px, y: py, z: h, k }; }
      }
    }
    return best ?? { x, y, z: this.height(x, y, z) };
  }

  // Walks in a straight line, step by step as the player would. Gives the height at the end, or null if something is in the way.
  stroll(x, y, z, tx, ty) {
    const n = Math.ceil(Math.hypot(tx - x, ty - y) / 0.25), dx = (tx - x) / n, dy = (ty - y) / n;
    let h = z;
    for (let i = 1; i <= n; i++) {
      const gx = x + dx * i, gy = y + dy * i, [px, py] = this.move(gx - dx, gy - dy, h, dx, dy, 0.42);
      if (Math.hypot(px - gx, py - gy) > 0.06) return null;
      h = this.height(px, py, h);
    }
    return h;
  }
  // From a spot off the paths, such as beside a wall: the way on foot to the first walkable square.
  // The closest square may well be on the other side of the wall, so this feels its way round in small steps.
  wayOut(x, y, z) {
    const STRIDE = 0.8, queue = [{ x, y, z, i: 0, j: 0 }], seen = new Set(['0,0']);
    for (let n = 0; n < queue.length && n < 1500; n++) {
      const a = queue[n], t = this.index(a.x, a.y);
      for (const k of t < 0 ? [] : [t, t + this.layer]) {
        if (!this.cost[k] || Math.abs(this.level(k) - a.z) > 0.7) continue;
        const [px, py] = this.point(k), h = this.stroll(a.x, a.y, a.z, px, py);
        if (h === null) continue;
        const steps = [[px, py, h]];
        for (let b = a; b; b = b.from) steps.unshift([b.x, b.y, b.z]);
        const way = [steps[0]];                 // leave out the steps that a straight walk can skip
        for (let i = 0; i < steps.length - 1;) { let j = steps.length - 1; while (j > i + 1 && this.stroll(...steps[i], ...steps[j]) === null) j--; way.push(steps[j]); i = j; }
        return { k, way };
      }
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const i = a.i + di, j = a.j + dj, key = `${i},${j}`;
        if (seen.has(key)) continue;
        const nx = x + i * STRIDE, ny = y + j * STRIDE, h = this.stroll(a.x, a.y, a.z, nx, ny);
        if (h !== null) { seen.add(key); queue.push({ x: nx, y: ny, z: h, i, j, from: a }); }
      }
    }
    return null;
  }

  // Gives the turns of the best route as [x, y, height].
  findPath(from, to) {
    const goal = this.nearestWalkable(to.x, to.y, to.z).k;
    if (goal === undefined) return null;
    const exit = this.wayOut(from.x, from.y, from.floor ?? from.z), start = exit?.k ?? this.nearestWalkable(from.x, from.y, from.z, 60).k;
    if (start === undefined) return null;
    const { nx, cost, layer, links } = this, n = cost.length;
    const best = (this.scratch ??= new Float32Array(n)).fill(Infinity), prev = (this.back ??= new Int32Array(n)).fill(-1), done = (this.done ??= new Uint8Array(n)).fill(0);
    const gx = goal % layer % nx, gy = Math.floor((goal % layer) / nx);
    const heap = new Heap();
    best[start] = 0; heap.push(start, 0);
    while (heap.size) {
      const c = heap.pop();
      if (c === goal) break;
      if (done[c]) continue;
      done[c] = 1;
      const deep = c >= layer ? layer : 0, cx = (c - deep) % nx, cy = Math.floor((c - deep) / nx);
      const reach = (k, w, x, y) => { if (w < best[k]) { best[k] = w; prev[k] = c; heap.push(k, w + Math.hypot(x - gx, y - gy)); } };
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const x = cx + i, y = cy + j;
        if ((!i && !j) || x < 0 || y < 0 || x >= nx || y >= this.ny) continue;
        const k = deep + y * nx + x;
        if (!cost[k] || done[k] || !cost[deep + cy * nx + x] || !cost[deep + y * nx + cx]) continue;
        reach(k, best[c] + (i && j ? Math.SQRT2 : 1) * cost[k], x, y);
      }
      for (const k of links.get(c) ?? []) if (cost[k] && !done[k]) reach(k, best[c] + cost[k], (k % layer) % nx, Math.floor((k % layer) / nx));
    }
    if (goal !== start && prev[goal] < 0) return null;
    const cells = [];
    for (let k = goal; k !== -1; k = prev[k]) cells.push(k);
    cells.reverse();
    // Heights come from walking the route, because the middle of a square can lie just under the edge of the floor above.
    const out = this.straighten(cells, best).map((k) => this.point(k));
    let h = this.level(start);
    out.forEach((p, i) => {
      if (i) {
        const [ax, ay] = out[i - 1], n = Math.ceil(Math.hypot(p[0] - ax, p[1] - ay) / 0.4);
        for (let k = 1; k <= n; k++) h = this.height(ax + ((p[0] - ax) * k) / n, ay + ((p[1] - ay) * k) / n, h);
      }
      p[2] = h;
    });
    return exit && exit.way.length > 2 ? [...exit.way.slice(0, -1), ...out] : out;
  }

  // Replaces zig-zags with straight lines wherever that is no worse to walk.
  straighten(cells, best) {
    const out = [cells[0]];
    for (let i = 0; i < cells.length - 1;) {
      let j = i + 1;
      while (j + 1 < cells.length && (cells[i] < this.layer) === (cells[j + 1] < this.layer) && this.lineCost(cells[i], cells[j + 1]) <= best[cells[j + 1]] - best[cells[i]] + 0.3) j++;
      out.push(cells[j]); i = j;
    }
    return out;
  }
  lineCost(a, b) {
    const { nx, cost, layer } = this, deep = a < layer ? 0 : layer;
    a -= deep; b -= deep;
    const ax = a % nx, ay = Math.floor(a / nx), bx = b % nx, by = Math.floor(b / nx);
    const len = Math.hypot(bx - ax, by - ay), steps = Math.ceil(len * 3);
    let sum = 0;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps, c = cost[deep + Math.round(ay + (by - ay) * t) * nx + Math.round(ax + (bx - ax) * t)];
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
