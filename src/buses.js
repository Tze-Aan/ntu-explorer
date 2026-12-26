// The campus buses: stops, buses that drive the real routes, their captains, and riding them.
// Routes come from data/buses.json (made by tools/build_buses.py) and may run past the edge of
// the map. Buses keep driving out there unseen, so they come back into view on time.
import * as THREE from '../vendor/three.module.min.js';
import { BUS_SPEED, BUS_EVERY } from './config.js';
import { turn, outfit } from './people.js';
import { settings, change } from './settings.js';

const STOP_TIME = 9;                        // seconds at a stop, with the doors open for all but the first and last
const DOORS = [-4.3, 0.1];                  // how far back along the bus the front and back door are
const AXLES = 6.2, DOOR = 1.1;              // metres from back to front axle, and from front axle to front door
const HALF = { length: 5.3, width: 1.25 };
const ROAD = 1.9;                           // the walking cost of a road, see campus.js
const EDGE = 4;                             // buses are only shown this far inside the map
const CAPTAINS = ['Uncle Raju', 'Auntie Mei', 'Uncle Hassan', 'Uncle Lim', 'Auntie Siti', 'Uncle Kumar', 'Auntie Doris', 'Uncle Ong'];
const SEATS = [[0.8, -0.6], [-0.8, 1.4], [0.8, 3.3]], MY_SEAT = [-0.8, 3.3];
const lambert = (o) => new THREE.MeshLambertMaterial(o);
const wrap = (d, n) => ((d % n) + n) % n;

export class Buses {
  constructor(scene, campus) {
    this.campus = campus; this.riding = null; this.bell = false; this.clock = 0;
    const day = new Intl.DateTimeFormat('en', { weekday: 'short', timeZone: 'Asia/Singapore' }).format(new Date());
    const off = /Sat|Sun/.test(day) ? 'weekday' : 'weekend';
    this.routes = campus.buses.filter((r) => r.days !== off).map((r) => this.plan(r));
    this.stops = this.findStops(scene);
    this.list = [];
    for (const r of this.routes) {
      const n = Math.max(1, Math.round(r.time / BUS_EVERY));
      for (let i = 0; i < n; i++) {
        const b = { route: r, s: (r.total * (i + 0.35)) / n, v: 8, wait: 0, doors: 0, stuck: 0, patience: 0, captain: CAPTAINS[this.list.length % CAPTAINS.length] };
        b.next = this.stopAfter(r, b.s); this.list.push(b);
      }
    }
    this.draw(scene);
    this.list.forEach((b) => this.place(b, 1));
  }

  // ---- Routes ----
  plan(r) {
    const line = r.line, len = [0];
    for (let i = 1; i < line.length; i++) len.push(len[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    const total = len.at(-1), route = { ...r, len, total, at: 1 };
    const beside = (s) => {                    // where along the line a stop is, close to the rough position in the file
      let best = 0, near = Infinity;
      for (let d = -80; d <= 80; d += 0.5) { const [x, y] = this.point(route, s.far * total + d), far = Math.hypot(x - s.x, y - s.y); if (far < near) { near = far; best = s.far * total + d; } }
      return wrap(best - DOOR, total);
    };
    // A stop counts as on the map when the road just before and after it is too.
    route.stops = r.stops.map((s) => { const at = beside(s); return { ...s, s: at, onMap: [-16, 0, 10].every((d) => this.onMap(...this.point(route, at + d))) }; }).sort((a, b) => a.s - b.s);
    // How fast each part can be driven: slowly round tight bends, and braking in time for them.
    const n = Math.ceil(total / 4), limit = [];
    for (let i = 0; i < n; i++) {
      const [ax, ay] = this.point(route, i * 4 - 5), [bx, by] = this.point(route, i * 4), [cx, cy] = this.point(route, i * 4 + 5);
      const a = Math.atan2(bx - ax, by - ay), c = Math.atan2(cx - bx, cy - by), bend = Math.abs(Math.atan2(Math.sin(c - a), Math.cos(c - a))) / 5;
      limit.push(Math.max(4.5, Math.min(BUS_SPEED, Math.sqrt(3 / Math.max(1e-4, bend)))));
    }
    for (let pass = 0; pass < 2; pass++) for (let i = n - 1; i >= 0; i--) limit[i] = Math.min(limit[i], Math.sqrt(limit[(i + 1) % n] ** 2 + 2 * 2.2 * 4));
    route.limit = limit; route.floor = this.roadHeights(route);
    route.time = limit.reduce((t, v) => t + 4 / v, 0) + route.stops.length * (STOP_TIME + 5);
    return route;
  }
  // How high the road is, every 2 m. Some roads run under a building or a deck, so of all the floors at a
  // point this follows the ones that make the smoothest drive, and prefers the lower one.
  roadHeights(r) {
    const c = this.campus, n = Math.ceil(r.total / 2), choices = [];
    for (let i = 0; i < n; i++) {
      const [x, y] = this.point(r, i * 2);
      if (!this.onMap(x, y, 1)) { choices.push([0]); continue; }
      const all = [c.land(x, y), ...c.floorsAt(x, y).map((f) => c.heightOn(f, x, y))].map((z) => c.height(x, y, z));
      choices.push([...new Set(all)]);
    }
    const from = []; let costs = choices[0].map(() => 0);
    for (let i = 1; i < n; i++) {
      const was = costs, back = [];
      const off = !this.onMap(...this.point(r, i * 2 - 2), 1) || !this.onMap(...this.point(r, i * 2), 1), low = Math.min(...choices[i]);
      costs = choices[i].map((z, k) => {
        let best = Infinity;
        choices[i - 1].forEach((q, j) => { const w = was[j] + (off ? 0 : Math.max(0, Math.abs(z - q) - 0.25)) + (z - low) * 0.002; if (w < best) { best = w; back[k] = j; } });
        return best;
      });
      from.push(back);
    }
    const out = new Float32Array(n);
    let k = costs.indexOf(Math.min(...costs));
    for (let i = n - 1; i >= 0; i--) { out[i] = choices[i][k]; if (i) k = from[i - 1][k]; }
    return out;
  }
  height(r, s) { const [x, y] = this.point(r, s); return this.campus.height(x, y, r.floor[Math.floor(wrap(s, r.total) / 2) % r.floor.length]); }
  point(r, s) {
    s = wrap(s, r.total);
    let lo = 1, hi = r.len.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (r.len[m] < s) lo = m + 1; else hi = m; }
    const a = r.line[lo - 1], b = r.line[lo], t = (s - r.len[lo - 1]) / (r.len[lo] - r.len[lo - 1] || 1);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }
  onMap(x, y, edge = EDGE) { const c = this.campus; return x > c.west + edge && x < c.east - edge && y > c.south + edge && y < c.north - edge; }
  stopAfter(r, s) { s = wrap(s, r.total); const i = r.stops.findIndex((p) => p.s > s + 0.5); return i < 0 ? 0 : i; }
  // The next stop that is on the map.
  nextStop(b) {
    const { stops } = b.route;
    for (let i = 0; i < stops.length; i++) { const p = stops[(b.next + i) % stops.length]; if (p.onMap) return p; }
    return null;
  }

  // ---- Bus stops ----
  findStops(scene) {
    const list = [];
    for (const r of this.routes) for (const p of r.stops) {
      if (!p.onMap) continue;
      let stop = list.find((q) => q.name === p.name && Math.hypot(q.x - p.x, q.y - p.y) < 25);
      if (!stop) { stop = { name: p.name, x: p.x, y: p.y, routes: [] }; this.standBeside(stop, r, p); list.push(stop); }
      stop.routes.push({ route: r, stop: p });
    }
    for (const s of list) this.drawStop(scene, s);
    return list;
  }
  // Steps off the road to the left, which is the side the doors are on.
  standBeside(stop, r, p) {
    const c = this.campus, [ax, ay] = this.point(r, p.s - 2), [bx, by] = this.point(r, p.s + DOOR + 2), l = Math.hypot(bx - ax, by - ay) || 1;
    const lx = -(by - ay) / l, ly = (bx - ax) / l, z = this.height(r, p.s + DOOR);
    const at = (out, along) => [p.x + lx * out + (along * (bx - ax)) / l, p.y + ly * out + (along * (by - ay)) / l];
    const ground = ([x, y]) => { const k = c.costAt(x, y, z); return !k ? 'blocked' : Math.abs(k - ROAD) < 0.01 ? 'road' : 'free'; };
    // The nearest open spot beside the road, or the edge of the road if there is none.
    let d = 2.4, along = 0;
    search: for (const u of [0, 2, -2, 4, -4, 6, -6]) for (let out = 2.4; out < 8; out += 0.4) {
      const g = ground(at(out, u));
      if (g === 'free') { d = out; along = u; break search; }
      if (g === 'blocked') break;
    }
    [stop.x, stop.y] = at(d + 0.6, along); stop.z = c.height(stop.x, stop.y, z + 0.5); stop.turn = Math.atan2(by - ay, bx - ax);
    // Room for a shelter? Only on level, open ground without a covered walk already there.
    stop.shelter = at(d + 1.9, along - 3.2);
    const free = [[0.8, -6], [0.8, -0.4], [3, -6], [3, -0.4], [1.9, -3.2]].every(([o, a]) => { const [x, y] = at(d + o, along + a), h = c.height(x, y, z), [cx, cy] = c.collide(x, y, z, 0.5); return Math.abs(h - z) < 0.7 && c.ceiling(x, y, z) === Infinity && Math.hypot(cx - x, cy - y) < 0.05 && c.costAt(x, y, z); });
    const covered = c.covered.some((line) => line.some((q, i) => { if (!i) return false; const o = line[i - 1], dx = q[0] - o[0], dy = q[1] - o[1], t = Math.max(0, Math.min(1, ((stop.shelter[0] - o[0]) * dx + (stop.shelter[1] - o[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(o[0] + dx * t - stop.shelter[0], o[1] + dy * t - stop.shelter[1]) < 5; }));
    const mapped = c.shelters.some(([sx, sy, l]) => Math.hypot(sx - stop.x, sy - stop.y) < 12 + l / 2);      // the real one is drawn by details.js
    if (!free || covered || mapped) stop.shelter = null;
  }
  drawStop(scene, s) {
    const g = new THREE.Group(), steel = lambert({ color: '#6b747c' }), roof = lambert({ color: '#e8ecee' }), wood = lambert({ color: '#9a6b45' });
    const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); };
    add(new THREE.CylinderGeometry(0.05, 0.05, 2.7, 8), steel, 0, 1.35, 0);
    const c = document.createElement('canvas'); c.width = 1024; c.height = 200;
    const d = c.getContext('2d'); d.font = '700 62px Overpass, Arial, sans-serif';
    const w = Math.min(1024, Math.max(d.measureText(s.name).width + 190, 190 + s.routes.length * 130));
    d.fillStyle = '#16264f'; d.beginPath(); d.roundRect(0, 0, w, 200, 24); d.fill();
    d.fillStyle = '#fff'; d.beginPath(); d.roundRect(32, 38, 92, 104, 14); d.fill(); d.fillRect(42, 138, 20, 24); d.fillRect(94, 138, 20, 24);      // a small bus
    d.fillStyle = '#16264f'; d.fillRect(44, 54, 68, 42); d.beginPath(); d.arc(52, 118, 8, 0, 7); d.arc(104, 118, 8, 0, 7); d.fill();
    d.fillStyle = '#fff'; d.textBaseline = 'middle'; d.fillText(s.name, 154, 64, 840);
    d.font = '700 44px Overpass, Arial, sans-serif'; d.textAlign = 'center';
    s.routes.forEach(({ route }, i) => { d.fillStyle = route.color; d.beginPath(); d.roundRect(154 + i * 130, 108, 118, 64, 12); d.fill(); d.fillStyle = '#fff'; d.fillText(route.id, 213 + i * 130, 143); });
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.repeat.x = w / 1024;
    const board = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, alphaTest: 0.4 }));
    board.scale.set((w / 200) * 0.95, 0.95, 1); board.position.y = 3.2; g.add(board); s.board = board;
    g.position.set(s.x, s.z, -s.y); scene.add(g);
    if (!s.shelter) return;
    const h = new THREE.Group(), was = g.children.length;
    add(new THREE.BoxGeometry(5.6, 0.14, 2.2), roof, 0, 2.62, 0);
    for (const x of [-2.5, 2.5]) add(new THREE.BoxGeometry(0.12, 2.6, 0.12), steel, x, 1.3, -0.85);
    add(new THREE.BoxGeometry(4, 0.08, 0.45), wood, 0, 0.5, -0.6);
    for (const x of [-1.6, 1.6]) add(new THREE.BoxGeometry(0.08, 0.5, 0.35), steel, x, 0.25, -0.6);
    h.add(...g.children.slice(was));
    const [x, y] = s.shelter, z = this.campus.height(x, y, s.z), cos = Math.cos(s.turn), sin = Math.sin(s.turn);
    h.position.set(x, z, -y); h.rotation.y = s.turn; scene.add(h);
    for (const u of [-2.5, 2.5]) this.campus.addSolid({ x: x + cos * u - sin * 0.85, y: y + sin * u + cos * 0.85, r: 0.1, low: z, high: z + 2.6 });
  }

  // ---- What a bus looks like. Its front points to -z, like the people. ----
  draw(scene) {
    const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), W = HALF.width, L = HALF.length;
    const wheel = (x, z) => new THREE.CylinderGeometry(0.48, 0.48, 0.32, 16).rotateZ(Math.PI / 2).translate(x, 0.48, z);
    const parts = [
      ...[[W, 0], [-W, 0]].map(([x]) => ['#f5f6f4', box(0.1, 1.05, L * 2, x * 0.97, 0.98, 0)]),
      ['#f5f6f4', box(W * 2, 1.15, 0.12, 0, 0.95, -L)], ['#f5f6f4', box(W * 2, 2.5, 0.12, 0, 1.65, L)],
      ['#3a4046', box(W * 2 - 0.1, 0.14, L * 2 - 0.1, 0, 0.42, 0)],
      ['#f5f6f4', box(W * 2 + 0.02, 0.34, L * 2 + 0.1, 0, 2.93, 0)],
      ...[-1, 1].flatMap((s) => [['route', box(0.04, 0.34, L * 2 + 0.14, s * (W + 0.02), 0.74, 0)], ['route', box(W * 2, 0.34, 0.04, 0, 0.74, s * (L + 0.07))]]),
      ['#2b3238', box(1.9, 0.85, 0.06, 0, 2.05, L + 0.05)], ['route', box(1.7, 0.28, 3.4, 0, 3.2, 1.2)],
      ...[-1, 1].flatMap((s) => [-5.2, -3.3, -1.1, 1.1, 3.2, 5.2].map((z) => ['#2b3238', box(0.09, 1.3, 0.14, s * W * 0.97, 2.12, z)])),
      ...[[-1, -3.2], [1, -3.2], [-1, 3], [1, 3]].map(([s, z]) => ['#22262a', wheel(s * (W - 0.12), z)]),
      ...[-0.85, 0.85].map((x) => ['#fff6cf', box(0.42, 0.2, 0.08, x, 0.72, -L - 0.06)]), ...[-0.95, 0.95].map((x) => ['#c4261f', box(0.3, 0.4, 0.08, x, 1.2, L + 0.06)]),
      ...[...SEATS, MY_SEAT, [0.8, 1.4], [-0.8, -0.6]].flatMap(([x, z]) => [['#2f7f8f', box(0.75, 0.1, 0.5, x, 0.92, z)], ['#2f7f8f', box(0.75, 0.75, 0.1, x, 1.3, z + 0.3)]]),
      ['#3a4046', box(0.6, 0.1, 0.5, 0.68, 0.92, -4.05)], ['#3a4046', new THREE.TorusGeometry(0.24, 0.03, 6, 16).rotateX(-1.1).translate(0.68, 1.3, -4.75)],
      ['#3a4046', box(1.05, 0.7, 0.25, 0.68, 0.95, -5.05)],
    ];
    const n = this.list.length, byColor = new Map();
    for (const [c, g] of parts) { if (!byColor.has(c)) byColor.set(c, []); byColor.get(c).push(g); }
    this.meshes = [];
    const instanced = (geo, mat, door = null) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.castShadow = !mat.transparent; m.receiveShadow = true; m.userData.door = door; scene.add(m); this.meshes.push(m); return m; };
    for (const [c, list] of byColor) {
      const m = instanced(join(list), lambert(c === 'route' ? {} : { color: c }));
      if (c === 'route') this.list.forEach((b, i) => m.setColorAt(i, new THREE.Color(b.route.color)));
    }
    const glass = lambert({ color: '#9cc4d2', transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false });
    instanced(join([box(0.03, 1.28, L * 2, W * 0.97, 2.12, 0), box(0.03, 1.28, L * 2, -W * 0.97, 2.12, 0), box(W * 2 - 0.1, 1.25, 0.04, 0, 2.12, -L)]), glass);
    const leaf = join([box(0.07, 2.15, 1.25, -W - 0.03, 1.55, 0)]);
    for (const z of DOORS) instanced(leaf, lambert({ color: '#48535c' }), z);
    // A green mat and a green light over each door, there only while the doors are open.
    const green = new THREE.MeshBasicMaterial({ color: '#35c46a' });
    for (const z of DOORS) { const m = instanced(join([box(0.9, 0.04, 1.3, -W - 0.6, 0.2, 0), box(0.08, 0.1, 1.2, -W - 0.08, 2.72, 0)]), green, z); m.castShadow = false; m.userData.light = true; }
    // Destination signs, one picture for each route.
    for (const r of this.routes) {
      const c = document.createElement('canvas'); c.width = 512; c.height = 84;
      const g = c.getContext('2d'); g.fillStyle = '#14171a'; g.fillRect(0, 0, 512, 84); g.fillStyle = '#ffb52e'; g.font = '700 46px Overpass, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(r.name, 256, 46, 490);
      const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
      r.sign = new THREE.MeshBasicMaterial({ map });
    }
    this.signs = this.list.map((b) => {
      const g = new THREE.Group(), front = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.34), b.route.sign), side = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.34), b.route.sign);
      front.position.set(0, 2.93, -L - 0.07); front.rotation.y = Math.PI; side.position.set(-W - 0.04, 2.93, -2); side.rotation.y = -Math.PI / 2;
      const back = front.clone(); back.position.z = L + 0.07; back.rotation.y = 0;
      g.add(front, side, back); g.visible = false; scene.add(g); return g;
    });
    this.body = new THREE.Object3D(); this.body.rotation.order = 'YXZ'; this.part = new THREE.Object3D(); this.body.add(this.part);
  }
  // Captains and passengers are drawn with everyone else. Call once, with where they start in the list of people.
  get crew() {
    const captain = (i) => ({ ...outfit(i * 2 + 1), top: '#3b6fa8', legs: '#22262b', bag: '#3b6fa8' });
    return this.list.flatMap((b, i) => [captain(i), ...SEATS.map((_, k) => outfit(i * 5 + k * 3 + 2))]);
  }
  seat(people, first) { this.people = people; this.first = first; }

  // ---- Driving ----
  update(dt, player, walkers, onFoot) {
    this.clock += dt;
    for (const b of this.list) { this.drive(b, dt, player, walkers, onFoot); this.place(b, dt); }
    for (const m of this.meshes) m.instanceMatrix.needsUpdate = true;
    // Name boards would fill the screen as your bus drives past them.
    const b = this.riding;
    for (const s of this.stops) s.board.visible = !(b && b.wait <= 0 && Math.hypot(b.x - s.x, b.y - s.y) < 16);
  }
  drive(b, dt, player, walkers, onFoot) {
    const r = b.route, stop = r.stops[b.next];
    b.doors += ((b.wait > 1 && b.wait < (b.stay ?? 9) - 0.6 ? 1 : 0) - b.doors) * Math.min(1, dt * 5);
    if (b.wait > 0) {
      b.wait -= dt; b.v = 0;
      if (b.wait <= 0) b.next = (b.next + 1) % r.stops.length;
      return;
    }
    const gap = wrap(stop.s - b.s, r.total);
    let top = Math.min(r.limit[Math.floor(wrap(b.s, r.total) / 4) % r.limit.length], Math.sqrt(2 * 2.2 * Math.max(0, gap - 0.15)) + 0.25);
    const room = b.shown ? this.roomAhead(b, dt, player, walkers, onFoot) : Infinity;
    if (room < 40) top = Math.min(top, room < 1 ? 0 : Math.sqrt(2 * 3 * (room - 1)));
    b.v = top > b.v ? Math.min(top, b.v + 1.9 * dt) : Math.max(top, b.v - 7 * dt);
    const go = Math.min(gap, b.v * dt);
    b.s = wrap(b.s + go, r.total);
    if (gap - go < 0.3) {
      // Wait a little longer when the bus in front is close, so that buses do not bunch up.
      const same = this.list.filter((o) => o !== b && o.route === r), ahead = Math.min(r.total, ...same.map((o) => wrap(o.s - b.s, r.total)));
      b.wait = b.stay = STOP_TIME + Math.max(0, Math.min(8, ((r.total / (same.length + 1)) * 0.7 - ahead) / 20));
    }
  }
  // Clear metres in front of the bus. It gives way to other buses, and for a few seconds to people in
  // the way. After that it nudges past, so nobody can block a bus for good.
  roomAhead(b, dt, player, walkers, onFoot) {
    const sin = Math.sin(b.heading), cos = Math.cos(b.heading); let room = Infinity, people = Infinity;
    const look = (x, y, wide) => { const dx = x - b.x, dy = y - b.y, f = dx * sin + dy * cos - HALF.length, side = Math.abs(dx * cos - dy * sin); return f > -1 && f < 40 && side < wide ? Math.max(0, f) : Infinity; };
    for (const o of this.list) if (o !== b && o.shown && Math.cos(o.heading - b.heading) > 0.4 && Math.abs(o.z - b.z) < 3) room = Math.min(room, look(o.x, o.y, 2.2) - HALF.length - 1.5);
    if (onFoot && Math.abs(player.z - b.z) < 2) people = look(player.x, player.y, 1.6) - 0.8;
    for (const w of walkers) if (w.x !== undefined && Math.abs(w.z - b.z) < 2) people = Math.min(people, look(w.x, w.y, 1.7) - 0.8);
    if (people < 3 && b.v < 0.5) b.stuck += dt; else if (people > 12) b.stuck = 0;
    return Math.max(0, Math.min(room, b.stuck > 3 ? Math.max(3, people) : people));
  }
  place(b, dt) {
    const i = this.list.indexOf(b), [fx, fy] = this.point(b.route, b.s), [rx, ry] = this.point(b.route, b.s - AXLES);
    b.heading = Math.atan2(fx - rx, fy - ry); b.x = (fx + rx) / 2; b.y = (fy + ry) / 2;
    b.shown = this.onMap(b.x, b.y);
    if (!b.shown) { b.z = undefined; if (this.signs[i].visible !== false || dt === 1) this.hide(i); return; }
    const zf = this.height(b.route, b.s), zr = this.height(b.route, b.s - AXLES), ease = b.z === undefined ? 1 : Math.min(1, dt * 8);
    b.z = (b.z ?? 0) + ((zf + zr) / 2 - (b.z ?? 0)) * ease; b.pitch = (b.pitch ?? 0) + (Math.atan2(zf - zr, AXLES) - (b.pitch ?? 0)) * ease;
    this.body.position.set(b.x, b.z, -b.y); this.body.rotation.set(b.pitch, -b.heading, 0, 'YXZ');
    for (const m of this.meshes) {
      const { door, light } = m.userData, lit = light && b.doors > 0.6;
      this.part.position.set(door === null || light ? 0 : -0.12 * b.doors, light && !lit ? -900 : 0, door === null ? 0 : door + (light ? 0 : 1.2 * b.doors));
      this.body.updateMatrixWorld(); m.setMatrixAt(i, this.part.matrixWorld);
    }
    const s = this.signs[i]; s.visible = true; s.position.copy(this.body.position); s.rotation.copy(this.body.rotation);
    if (!this.people) return;
    const k = this.first + i * (1 + SEATS.length), sit = { pitch: b.pitch, roll: 0, legs: [1.5, 1.5], arms: [0.5, 0.5] };
    this.sit(k, b, [0.68, -4.05], { ...sit, arms: [1.15, 1.15] });
    SEATS.forEach((seat, j) => ((i * 7 + j * 3) % 4 ? this.sit(k + 1 + j, b, seat, sit) : this.people.pose(k + 1 + j, 0, 0, -900, 0, 0, 0)));
  }
  spot(b, [x, z], out = 0) {
    const sin = Math.sin(b.heading), cos = Math.cos(b.heading); x -= out;
    return { x: b.x + cos * x - sin * z, y: b.y - sin * x - cos * z, z: b.z - z * Math.sin(b.pitch) };
  }
  sit(who, b, seat, act) { const p = this.spot(b, seat); this.people.pose(who, p.x, p.y, p.z + 0.16, b.heading, 0, 0, act); }
  hide(i) {
    this.part.position.set(0, -900, 0); this.body.position.set(0, 0, 0); this.body.rotation.set(0, 0, 0); this.body.updateMatrixWorld();
    for (const m of this.meshes) m.setMatrixAt(i, this.part.matrixWorld);
    this.signs[i].visible = false;
    if (this.people) for (let k = 0; k <= SEATS.length; k++) this.people.pose(this.first + i * (1 + SEATS.length) + k, 0, 0, -900, 0, 0, 0);
  }

  // ---- For the player ----
  // Keeps someone on foot from walking through a bus.
  bump(player, flying = false) {
    for (const b of this.list) {
      if (!b.shown || Math.abs(player.z - b.z) > 2.5) continue;
      const dx = player.x - b.x, dy = player.y - b.y, sin = Math.sin(b.heading), cos = Math.cos(b.heading), f = dx * sin + dy * cos, s = dx * cos - dy * sin;
      const inF = HALF.length + 0.45 - Math.abs(f), inS = HALF.width + 0.45 - Math.abs(s);
      if (inF <= 0 || inS <= 0) continue;
      const [mf, ms] = inS < inF ? [0, Math.sign(s || 1) * inS] : [Math.sign(f) * inF, 0];
      [player.x, player.y] = this.campus.collide(player.x + sin * mf + cos * ms, player.y + cos * mf - sin * ms, player.floor, 0.42);
      if (!flying) player.floor = this.campus.height(player.x, player.y, player.floor);
    }
  }
  isOpen(b) { return b.wait > 0 && b.doors > 0.6 && b.route.stops[b.next].onMap; }
  // The bus whose open door someone is walking into, going the way of angle. Nobody steps straight back into the bus they just left.
  walkInto(player, angle) {
    for (const b of this.list) {
      if (!b.shown || !this.isOpen(b) || Math.abs(player.z - b.z) > 1.5) continue;
      for (const z of DOORS) {
        const p = this.spot(b, [-HALF.width, z]), dx = p.x - player.x, dy = p.y - player.y, d = Math.hypot(dx, dy);
        if (d < 1 && Math.cos(angle - b.heading - Math.PI / 2) > 0.5) return b;
      }
    }
    return null;
  }
  // A bus with its doors open that the player is standing beside.
  openBus(player) {
    const here = this.stopNear(player)?.routes.map((q) => q.stop) ?? [];       // anywhere by the stop will do
    let best = null, most = 5.5;
    for (const b of this.list) {
      if (!b.shown || !this.isOpen(b) || Math.abs(player.z - b.z) > 2.5) continue;
      if (here.includes(b.route.stops[b.next]) && !best) best = b;
      for (const z of DOORS) { const p = this.spot(b, [-1.6, z]), d = Math.hypot(p.x - player.x, p.y - player.y); if (d < most) { most = d; best = b; } }
    }
    return best;
  }
  stopNear(player) { return this.stops.find((s) => Math.hypot(s.x - player.x, s.y - player.y) < 9 && Math.abs(s.z - player.z) < 3); }
  // Seconds until each route's next bus reaches a stop.
  due(stop) {
    return stop.routes.map(({ route, stop: p }) => {
      const wait = Math.min(...this.list.filter((b) => b.route === route).map((b) => {
        if (b.wait > 0 && route.stops[b.next] === p) return 0;
        const d = wrap(p.s - b.s, route.total), between = route.stops.filter((q) => q !== p && wrap(q.s - b.s, route.total) < d).length;
        return d / (BUS_SPEED * 0.8) + between * (STOP_TIME + 4);
      }));
      return { route, wait };
    }).sort((a, b) => a.wait - b.wait);
  }
  board(b, player) { this.riding = b; this.bell = false; this.boardedAt = { x: player.x, y: player.y, floor: player.floor }; b.wait = Math.max(b.wait, 3.2);
    this.seated = 0; const c = Math.cos(b.heading), s = Math.sin(b.heading), dx = player.x - b.x, dy = player.y - b.y;
    this.from = [dx * c - dy * s, -(dx * s + dy * c)];                // where the walk to the seat begins, as seen from the bus
  }
  // Where the player ends up after stepping out of the front door.
  leave(player) {
    const b = this.riding, p = this.spot(b, [-1.25, -4.3], 1.1), c = this.campus;
    this.riding = null; this.bell = false;
    const at = c.costAt(p.x, p.y, b.z) ? { x: p.x, y: p.y, z: b.z } : c.nearestWalkable(p.x, p.y, b.z);
    [player.x, player.y] = c.collide(at.x, at.y, at.z, 0.42);
    player.z = player.floor = c.height(player.x, player.y, at.z); player.heading = b.heading - Math.PI / 2; player.height = player.rise = player.effort = 0;
  }
  get canLeave() { return !!this.riding && this.seated >= 1 && this.isOpen(this.riding); }
  // Moves the player along with the bus. Returns 'edge' where the road leaves the map.
  carry(player, dt = 0) {
    const b = this.riding;
    // First through the nearest door and down the aisle to a free seat.
    this.seated = Math.min(1, this.seated + dt / 1.5);
    const door = DOORS.reduce((a, z) => (Math.abs(z - this.from[1]) < Math.abs(a - this.from[1]) ? z : a)), way = [this.from, [-HALF.width - 0.3, door], [0, door], [0, MY_SEAT[1]], MY_SEAT];
    const at = this.seated * (way.length - 1), i = Math.min(way.length - 2, Math.floor(at)), k = at - i, seat = way[i].map((v, j) => v + (way[i + 1][j] - v) * k), p = this.spot(b, seat);
    if (b.z === undefined) return 'edge';
    Object.assign(player, { x: p.x, y: p.y, z: p.z + 0.16, floor: b.z, heading: b.heading, height: 0, rise: 0, effort: this.seated < 1 ? 0.5 : 0 });
    if (this.seated < 1) player.stride += dt * 9;
    const [x, y] = this.point(b.route, b.s + 7);
    return this.onMap(x, y) ? null : 'edge';
  }
  // Where the player looks from once seated, or null while still walking to the seat.
  eyes(player) { return this.seated < 1 ? null : [player.x, player.y, player.z + 1.8]; }
  // How to hold the body: sitting, or null while still walking to the seat.
  get pose() { return this.seated < 1 ? null : { pitch: this.riding.pitch, roll: 0, arms: [[0.5, 0.5], [0.5, 0.5]], legs: [[1.5, -1.4], [1.5, -1.4]] }; }
  // Skips the part of the loop that is not on the map yet.
  skip() {
    const b = this.riding, r = b.route;
    for (let d = 7; d < r.total; d += 2) {
      if (![-AXLES, 0, 8, 16].every((e) => this.onMap(...this.point(r, b.s + d + e)))) continue;
      b.s = wrap(b.s + d, r.total); b.next = this.stopAfter(r, b.s); b.wait = 0; b.v = 6; b.z = undefined; this.place(b, 1);
      return;
    }
  }
}

function join(list) {                       // several shapes as one
  const pos = [], nor = [];
  for (const g of list) { const n = g.index ? g.toNonIndexed() : g; pos.push(...n.attributes.position.array); nor.push(...n.attributes.normal.array); }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return out;
}

// The panel at the bottom of the screen: next buses at a stop, and the bell while riding.
export class BusPanel {
  constructor(buses, on) {
    const $ = (id) => document.getElementById(id);
    this.buses = buses; this.person = null; this.box = $('bus'); this.title = $('bus-title'); this.text = $('bus-text'); this.button = $('bus-do'); this.fade = $('fade');
    this.button.onclick = () => { on(); this.button.blur(); };
    this.view = $('bus-view'); this.view.onclick = () => { change({ seat: !settings.seat }); this.view.blur(); };
  }
  say(text, seconds = 6) { this.said = text; this.until = this.buses.clock + seconds; }
  update(player, onFoot) {
    const { buses } = this, now = buses.clock, said = now < (this.until ?? 0) ? this.said : null, touch = matchMedia('(pointer: coarse)').matches;
    let title = '', text = '', action = '';
    if (buses.riding) {
      const b = buses.riding, stop = buses.nextStop(b), here = b.wait > 0 && b.route.stops[b.next].onMap;
      title = here ? `${b.route.name}: ${stop.name}` : `${b.route.name}. Next stop: ${stop.name}`;
      text = said ?? (here && buses.isOpen(b) ? 'The doors are open. You can get off here.' : here ? 'At the stop.' : buses.bell ? 'Stopping at the next stop.' : `${b.captain} is driving.`);
      action = buses.canLeave ? 'Get off' : buses.bell ? '' : 'Press the bell';
    } else if (onFoot) {
      const b = buses.openBus(player), stop = buses.stopNear(player);
      if (b) { title = `${b.route.name}: doors open`; text = `Walk in at a green mat. Next stop: ${this.after(b)}`; action = 'Board'; }
      else if (this.person) { title = this.person.name; text = this.person.line; action = this.person.action ?? 'Talk'; }
      else if (stop) { title = `${stop.name} bus stop`; text = buses.due(stop).map(({ route, wait }) => `${route.name}: ${wait < 6 ? 'arriving' : wait < 55 ? `${Math.ceil(wait / 10) * 10} s` : `${Math.round(wait / 60)} min`}`).join(', '); text += '. Wait here and walk in when the doors open.'; }
      else if (said) title = said;
    } else if (said) title = said;
    this.box.hidden = !title; this.box.classList.toggle('say', !action && !buses.riding);        // nothing to tap: it can sit at the top, out of the way
    document.body.classList.toggle('riding', !!buses.riding);           // nothing to steer on a bus
    if (!title) return;
    const label = action && !touch ? `${action} (E)` : action;
    if (this.title.textContent !== title) this.title.textContent = title;
    if (this.text.textContent !== text) this.text.textContent = text;
    if (this.button.textContent !== label) this.button.textContent = label;
    this.button.hidden = !action;
    this.view.hidden = !buses.riding; this.view.textContent = settings.seat ? 'See the bus' : 'Sit inside';
  }
  after(b) { const { stops } = b.route; for (let i = 1; i <= stops.length; i++) { const p = stops[(b.next + i) % stops.length]; if (p.onMap) return p.name; } return ''; }
}
