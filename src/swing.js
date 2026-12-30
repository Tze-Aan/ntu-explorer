// Swinging across campus on golden silk, for when walking takes too long.
//   Hold Swing: swing from walls and trees ahead of you. In the open, the silk opens into a sail and you glide.
//   Zip: shoot up high above the rooftops. Zip again up there: pull yourself to a roof ahead, or dash if there is none.
// The player is "aloft" while in the air or standing on a roof. On the ground, main.js is in charge.
import * as THREE from '../vendor/three.module.min.js';
import { WALK_SPEED, RUN_SPEED, SWING_SPEED } from './config.js';

const GRAVITY = 20, SILK = '#f6c445';
const CATCH = 13, LET_GO = 12.5;            // how hard the silk pulls you out of a fall, and how fast you rise when it lets go
const turned = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const TREE_TOP = [8.5, 9.5, 8, 21];         // height of each kind of tree in world.js, at size 1
const BODY = [0.7, 1.6];                    // knees and head, in metres above the feet
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Swing {
  constructor(scene, campus, skyline, solid, player) {
    Object.assign(this, { campus, skyline, solid, player });
    this.aloft = false; this.mode = 'ground';       // ground, air, swing, glide, zip or roof
    this.v = { x: 0, y: 0, z: 0 }; this.time = 0; this.side = 1; this.rested = 0; this.high = 0;
    this.trees = new Map();
    for (const [x, y, size, kind] of campus.trees) {
      const k = `${Math.floor(x / 30)},${Math.floor(y / 30)}`;
      if (!this.trees.has(k)) this.trees.set(k, []);
      this.trees.get(k).push([x, y, campus.land(x, y) + TREE_TOP[kind] * size]);
    }
    this.drawSilk(scene);
  }

  // ---- Where the silk can hold on ----
  // Whether something is right overhead: a roof, a canopy or a bridge. There is no swinging from under those.
  covered(x = this.player.x, y = this.player.y, z = this.player.z) { return this.skyline.top(x, y) > z + 1.9; }

  // Looks ahead along a fan of lines for the first wall that stands well above you, and for treetops.
  // The silk only ever holds on to something in front, to one side, and in plain sight.
  findHold(x0, y0, z0, yaw) {
    const z = z0 + 1.6; let best = null, most = -Infinity;
    const consider = (x, y, top, tree) => {
      const dx = x - x0, dy = y - y0, d = Math.hypot(dx, dy), h = Math.min(top - (tree ? 1.5 : 0.3), z + 17);      // part of the way up a tall block will do
      const off = turned(Math.atan2(dx, dy) - yaw), wide = Math.abs(off);
      if (d < 12 || d > 46 || h - z < 3 || wide > 0.95) return;
      const score = -Math.abs(d - 25) / 14 - Math.abs(wide - 0.38) * 1.6 + Math.min(h - z, 12) / 12 + (off * this.side < 0 ? 0.45 : 0) - (tree ? 0.25 : 0);
      if (score > most && this.skyline.clear(x0, y0, z, x, y, h, 2.5)) { most = score; best = { x, y, z: h, off }; }
    };
    for (let a = -0.9; a <= 0.91; a += 0.15) for (let d = 5; d <= 46; d += 1.5) {
      const x = x0 + Math.sin(yaw + a) * d, y = y0 + Math.cos(yaw + a) * d, t = this.skyline.top(x, y);
      if (t > z + 3.3) { consider(x, y, t, false); break; }
    }
    for (let i = Math.floor((x0 - 46) / 30); i <= Math.floor((x0 + 46) / 30); i++) {
      for (let j = Math.floor((y0 - 46) / 30); j <= Math.floor((y0 + 46) / 30); j++) {
        for (const t of this.trees.get(`${i},${j}`) ?? []) consider(...t, true);
      }
    }
    return best;
  }
  // Can a hold picked a moment ago still be used from here?
  usable(h, yaw) {
    const p = this.player, dx = h.x - p.x, dy = h.y - p.y, d = Math.hypot(dx, dy);
    return d > 8 && d < 48 && h.z > p.z + 3.5 && Math.abs(turned(Math.atan2(dx, dy) - yaw)) < 1.1 && this.skyline.clear(p.x, p.y, p.z + 1.6, h.x, h.y, h.z, 2.5);
  }
  // Picks the next hold a few times a second, from where you are about to be, and sticks with it. The ring marks it.
  lookAhead(dt, want) {
    this.looked = (this.looked ?? 0) - dt;
    if (!this.aloft || ['zip', 'roof', 'launch'].includes(this.mode)) { if (this.mode !== 'zip') this.next = null; return; }
    if (this.looked > 0) return;
    this.looked = 0.12;
    const p = this.player, v = this.v, flat = Math.hypot(v.x, v.y), yaw = want.push ? want.angle : flat > 2 ? Math.atan2(v.x, v.y) : want.look;
    const soon = this.mode === 'swing' ? Math.max(0.3, Math.min(1.6, (LET_GO - v.z) / Math.max(6, this.pull) + 0.5)) : 0.15;
    const x = p.x + Math.sin(yaw) * flat * soon, y = p.y + Math.cos(yaw) * flat * soon, from = this.mode === 'swing' ? Math.max(p.z, this.low + 4) : p.z;
    if (this.next && this.next !== this.hold) {
      const h = this.next, d = Math.hypot(h.x - x, h.y - y), off = Math.abs(turned(Math.atan2(h.x - x, h.y - y) - yaw));
      if (d > 9 && d < 48 && off < 0.95 && h.z > from + 3.5) return;
    }
    this.next = this.findHold(x, y, from, yaw);
  }
  // A roof to land on, close to where the player is looking.
  findPerch(yaw) {
    const p = this.player, z = p.z + 1.6;
    const far = 75 + this.high * 50, below = 25 + this.high * 90; let best = null, most = -Infinity;
    for (const a of [0, -0.1, 0.1, -0.22, 0.22, -0.36, 0.36]) for (let d = 10; d <= far; d += 2.5) {
      const x = p.x + Math.sin(yaw + a) * d, y = p.y + Math.cos(yaw + a) * d, t = this.skyline.top(x, y);
      if (t - this.campus.height(x, y) < 2.5 || t > p.z + 32 || t < p.z - below) continue;
      const score = -Math.abs(d - 40) / 40 - Math.abs(a) * 2 + Math.min(10, t - p.z) / 20;
      if (score > most && this.skyline.clear(p.x, p.y, z, x, y, t + 1.8, 0)) { most = score; best = { x, y, z: t + 0.4 }; }
    }
    return best;
  }

  // ---- Moving ----
  takeOff(up) {
    const p = this.player;
    if (!this.aloft) {
      this.lastStep = { x: p.x, y: p.y, floor: p.floor };
      this.aloft = true; this.shut = this.sink = false; p.z += p.height; p.height = p.rise = 0;
      this.v.x = Math.sin(p.heading) * p.pace; this.v.y = Math.cos(p.heading) * p.pace;
      this.low = p.z + 2.4; this.next = null; this.bend = this.arc = 0;
    }
    this.v.z = up; this.pull = -GRAVITY; this.hang = 0; this.to('air');
  }
  to(mode) { this.mode = mode; this.time = 0; }
  land() {
    const p = this.player, way = this.campus.nearestWalkable(p.x, p.y, p.z);
    p.floor = this.campus.height(p.x, p.y, p.z);
    this.shut = Math.hypot(way.x - p.x, way.y - p.y) > 4;                    // in a courtyard with no way out on foot
    p.pace = Math.min(12, Math.hypot(this.v.x, this.v.y)); p.dip = Math.min(1, -this.v.z / 18);       // run on, and bend the knees
    this.aloft = this.flown = this.sink = false; this.hang = 0; this.exit = this.next = null; this.to('ground'); this.v.x = this.v.y = this.v.z = 0; this.hold = null;
  }

  // want: { swing, zip, jump, run, push (0 to 1), angle (which way to go), look (which way the view faces) }
  // Returns true on the frame the player is back on the ground.
  update(dt, want) {
    const p = this.player, v = this.v;
    this.time += dt; this.rested -= dt;
    const zip = want.zip && !this.zipHeld; this.zipHeld = want.zip;
    if (zip && this.rested <= 0 && this.mode !== 'zip') this.startZip(want);
    else if (want.swing && (this.mode === 'ground' || this.mode === 'roof') && !this.covered()) this.takeOff(13);
    // How high above the ground, from 0 (below the trees) to 1 (a view over all of campus).
    const up = this.aloft ? Math.max(0, Math.min(1, (p.z - this.campus.height(p.x, p.y, p.z) - 22) / 34)) : 0;
    this.high += (up - this.high) * (1 - Math.exp(-dt * 3));
    if (!this.aloft) return false;
    if (this.sink) want = { ...want, swing: false, zip: false };
    this.lookAhead(dt, want); this.avoid(dt, want);

    const n = Math.max(1, Math.ceil((Math.hypot(v.x, v.y, v.z) * dt) / 0.35));     // small steps, so nothing is skipped
    for (let i = 0; i < n && this.aloft; i++) this[this.mode](dt / n, want);

    const flat = Math.hypot(v.x, v.y);
    if (flat > 0.5) p.heading += turned(Math.atan2(v.x, v.y) - p.heading) * (1 - Math.exp(-dt * 9));
    p.effort += ((this.mode === 'roof' ? Math.min(1, flat / 8) : 0) - p.effort) * Math.min(1, dt * 10);
    if (this.mode === 'roof') p.stride += flat * dt * 1.75;
    return !this.aloft;
  }

  // Looks down the way you are flying and bends the path round whatever is too tall to clear, before you reach it.
  avoid(dt, want) {
    this.bend ??= 0; this.checked = (this.checked ?? 0) - dt;
    const p = this.player, v = this.v;
    if (!want.swing || this.mode === 'roof' || this.mode === 'launch') { this.wanted = 0; this.checked = 0; } else if (this.checked <= 0) {
      this.checked = 0.08;
      const yaw = want.push ? want.angle : Math.atan2(v.x, v.y), c = this.campus;
      const rise = this.mode === 'swing' ? 4 : 0.3 + Math.max(0, Math.min(4, v.z * 0.45));        // how much height is still to come
      const tall = (x, y) => x < c.west + 8 || x > c.east - 8 || y < c.south + 8 || y > c.north - 8 || this.skyline.top(x, y) > p.z + rise;      // the edge of the map counts too
      let best = 0, most = -Infinity;
      for (const off of [0, 0.22, -0.22, 0.45, -0.45, 0.7, -0.7, 1, -1, 1.35, -1.35, 1.8, -1.8, 2.4, -2.4]) {
        let free = 34;
        const sin = Math.sin(yaw + off), cos = Math.cos(yaw + off);
        for (let d = 2; d < 34; d += 1.2) if ([-0.9, 0.9].some((s) => tall(p.x + sin * d + cos * s, p.y + cos * d - sin * s))) { free = d; break; }
        const score = free - Math.abs(off) * 11 - Math.abs(off - (this.wanted ?? 0)) * 3;
        if (score > most) { most = score; best = off; }
      }
      this.wanted = best;
    }
    this.bend += (this.wanted - this.bend) * (1 - Math.exp(-dt * 6));
  }
  // Which way to fly: where the player steers, or straight on, bent round obstacles.
  course(want) { const v = this.v; return (want.push ? want.angle : Math.hypot(v.x, v.y) > 2 ? Math.atan2(v.x, v.y) : want.look) + this.bend; }

  // Turns and speeds up gradually. Turning is an arc, never a sideways jump.
  fly(dt, want, speed, quick) {
    const v = this.v, flat = Math.hypot(v.x, v.y), to = this.course(want), now = flat > 1 ? Math.atan2(v.x, v.y) : to;
    const rate = Math.max(-2.1, Math.min(2.1, turned(to - now) * 3));
    this.arc = (this.arc ?? 0) + (rate - (this.arc ?? 0)) * (1 - Math.exp(-dt * 7));
    const a = now + this.arc * dt, go = flat + Math.max(-quick * dt, Math.min(quick * dt, speed - flat));
    v.x = Math.sin(a) * go; v.y = Math.cos(a) * go;
  }
  // Up and down is steered with a pull that also changes gradually, so swings flow into each other.
  heave(dt, pull) { this.pull += (pull - this.pull) * (1 - Math.exp(-dt * 14)); this.v.z = Math.max(-34, this.v.z + this.pull * dt); }
  // The lowest height that clears the ground and the roofs on the way.
  clearance(yaw, far) {
    const p = this.player; let low = -Infinity;
    for (let d = 0; d <= far; d += 2.5) { const t = this.skyline.top(p.x + Math.sin(yaw) * d, p.y + Math.cos(yaw) * d); if (t < p.z + 2) low = Math.max(low, t); }
    return Math.max(low, this.campus.height(p.x, p.y, p.z)) + 2.4;
  }

  air(dt, want) {
    const v = this.v, p = this.player;
    // Hang in the air for a moment at the top of a launch, to take in the view.
    if (v.z < -9) this.hang = 0;
    this.heave(dt, this.hang ? -GRAVITY * 0.22 : -GRAVITY);
    if (want.swing && v.z < 0 && p.z - this.clearance(this.course(want), 26) > 26) { this.hang = 0; this.to('glide'); return; }      // from this high, open the sail
    if (want.swing || want.push) this.fly(dt, want, want.swing ? SWING_SPEED * 0.88 : Math.max(9, Math.hypot(v.x, v.y)), want.swing ? 26 : 14);
    if (want.swing && v.z < 0) {
      // Fall for a moment first. The silk catches you just in time for the swing to bottom out above the ground.
      const yaw = this.course(want), low = this.clearance(yaw, 26);
      if (v.z * v.z >= 2 * CATCH * (p.z - low) || p.z < low + 0.6) {
        this.low = low;
        const hold = this.next && this.usable(this.next, yaw) ? this.next : this.findHold(p.x, p.y, p.z, yaw);
        if (hold) this.startSwing(hold); else this.to('glide');
      }
    }
    this.travel(dt, want);
  }

  // The silk is drawn to a real wall or tree. The swing itself is one smooth curve, down and up again.
  startSwing(hold) { this.hold = hold; this.next = null; this.flown = false; this.side = Math.sign(hold.off) || 1; this.to('swing'); }
  swing(dt, want) {
    const p = this.player, v = this.v, yaw = Math.atan2(v.x, v.y), speed = Math.max(8, Math.hypot(v.x, v.y));
    this.fly(dt, want, SWING_SPEED * 0.88, 9);
    // Enough pull to bottom out in time, and to clear a slope or a low roof further on.
    let pull = v.z < 0 ? (v.z * v.z) / (2 * Math.max(0.7, p.z - this.low)) : CATCH * 0.8;
    for (let d = 3; d <= 27; d += 3) {
      const top = this.skyline.top(p.x + Math.sin(yaw) * d, p.y + Math.cos(yaw) * d), t = d / speed;
      if (top < p.z + 7) pull = Math.max(pull, (2 * (top + 2 - p.z - v.z * t)) / (t * t));
    }
    this.heave(dt, Math.max(CATCH * 0.7, Math.min(48, pull)));
    v.z = Math.min(v.z, LET_GO + 1);
    this.travel(dt, want);
    if (this.mode !== 'swing') return;
    const behind = ((p.x - this.hold.x) * v.x + (p.y - this.hold.y) * v.y) / speed;
    if (!want.swing || v.z >= LET_GO || (behind > 13 && v.z > 4) || this.time > 3.4) { this.hold = null; this.to('air'); }
  }

  // No wall or tree in reach: young spiders cross open ground by riding the wind on their silk.
  glide(dt, want) {
    const p = this.player, v = this.v, above = p.z - this.clearance(this.course(want), 20) + 2.4;
    this.pull = 0; v.z += ((above < 5 ? 5 : above < 8 ? 0.5 : above < 13 ? -2.5 : above < 30 ? -6 : -4) - v.z) * (1 - Math.exp(-dt * 2.2));
    this.fly(dt, want, SWING_SPEED * 0.8, 10);
    this.travel(dt, want);
    if (this.mode !== 'glide') return;
    if (!want.swing || (this.time > 1.4 && this.next && this.usable(this.next, this.course(want)))) this.to('air');
  }

  // The first Zip shoots you high above the rooftops. The next one, before you touch down or swing, pulls you to a roof ahead.
  startZip(want) {
    if (!this.flown && !this.covered()) { this.startLaunch(); return; }
    if (!this.aloft) return;
    const at = this.findPerch(want.look), v = this.v;
    this.takeOff(at ? 0 : 9);
    this.rested = at ? 0.35 : 1.1;
    if (at) { this.hold = { ...at, off: 0 }; this.goal = at; this.near = Infinity; this.to('zip'); return; }
    this.hold = null; this.bend = this.arc = 0; v.x = Math.sin(want.look) * SWING_SPEED; v.y = Math.cos(want.look) * SWING_SPEED;
  }
  startLaunch() {
    const p = this.player, s = this.skyline, ground = this.campus.height(p.x, p.y, p.z), rise = this.aloft ? this.v.z : 0;
    this.takeOff(Math.max(0, rise));
    let top = ground; for (let i = -14; i <= 14; i++) for (let j = -14; j <= 14; j++) top = Math.max(top, s.top(p.x + i * 10, p.y + j * 10));
    this.peak = Math.max(p.z + 25, Math.min(ground + 100, Math.max(ground + 60, top + 22)));
    // Two strands to the ground (or roof) on either side fling you up, like a slingshot.
    const sin = Math.sin(p.heading), cos = Math.cos(p.heading), floor = s.under(p.x, p.y, p.z)?.floor ?? p.z;
    this.sling = p.z - floor > 14 ? null : [1, -1].map((side) => { const x = p.x + sin * 3 + cos * 4.5 * side, y = p.y + cos * 3 - sin * 4.5 * side; return [x, y, Math.min(p.z + 1, s.top(x, y))]; });
    this.flown = true; this.hold = this.next = null; this.rested = 0.5; this.to('launch');
  }
  launch(dt, want) {
    const p = this.player, v = this.v, left = this.peak - p.z, rise = Math.min(46, Math.sqrt(2 * GRAVITY * Math.max(0, left)));
    v.z += (rise - v.z) * (1 - Math.exp(-dt * 8)); this.pull = 0;
    this.fly(dt, want, want.push ? 11 : 3, 12);
    this.travel(dt, want);
    if (this.mode === 'launch' && (left < 1.5 || this.time > 5)) { this.to('air'); this.hang = 1; }
  }
  zip(dt, want) {
    const p = this.player, v = this.v, g = this.goal, dx = g.x - p.x, dy = g.y - p.y, dz = g.z - p.z, d = Math.hypot(dx, dy, dz) || 1;
    const fast = Math.min(38, 14 + this.time * 90);
    v.x = (dx / d) * fast; v.y = (dy / d) * fast; v.z = (dz / d) * fast + 1;
    const hit = this.travel(dt, want);
    if (this.mode !== 'zip') return;
    if (d < 1.6 || hit || this.time > 5) {
      const a = Math.atan2(v.x, v.y);
      this.hold = null; v.x = Math.sin(a) * 5; v.y = Math.cos(a) * 5; v.z = 3; this.pull = -GRAVITY; this.to('air');
    }
  }

  // Walking about on a roof. Step off the edge to come down.
  roof(dt, want) {
    const p = this.player, v = this.v, speed = want.push * (want.run ? RUN_SPEED : WALK_SPEED);
    v.x = Math.sin(want.angle) * speed; v.y = Math.cos(want.angle) * speed; v.z = 0;
    if (want.jump) { this.takeOff(8); return; }
    const x = p.x, y = p.y;
    if (this.travel(dt, want) && this.mode === 'roof' && Math.hypot(p.x - x, p.y - y) < speed * dt * 0.5) {      // hop over low things such as solar panels
      const up = this.skyline.top(p.x + Math.sin(want.angle), p.y + Math.cos(want.angle)) - p.z;
      const ledge = up <= 0.5 && [1.2, 1.8].every((h) => !this.solid.hit(x, y, p.z + h, x + Math.sin(want.angle) * 1.6, y + Math.cos(want.angle) * 1.6, p.z + h));   // or over a ledge at the edge
      if (ledge || (up > 0.5 && up < 2.4)) this.takeOff(8.5);
    }
  }

  // The way to open ground close by, for getting down from a roof. Prefers the side and level of the place you are going to.
  wayDown(place) {
    const p = this.player, c = this.campus, s = this.skyline, g = this.exit;
    if (!g || Math.hypot(g.x - p.x, g.y - p.y) > 100) {
      this.exit = null;
      let best = Infinity;
      for (let d = 2; d < Math.min(100, best); d += 2) for (let a = 0; a < 6.28; a += Math.min(0.5, 2 / d)) {
        const x = p.x + Math.sin(a) * d, y = p.y + Math.cos(a) * d;
        if (c.cost[c.index(x, y)] && Math.abs(s.top(x, y) - c.height(x, y)) < 0.4 && !s.inside(x, y, c.height(x, y))) {
          const blocked = s.clear(p.x, p.y, p.z + 1.2, x, y, p.z + 1.2, 0) ? 0 : 200;
          const far = d + blocked + Math.hypot(place.x - x, place.y - y) * 0.7 + Math.abs(place.z - c.height(x, y)) * 6;
          if (far < best) { best = far; this.exit = { x, y }; }
        }
      }
    }
    return this.exit;
  }

  // One small step through the air or over a roof. Returns true after hitting a wall.
  travel(dt, want) {
    const p = this.player, v = this.v, c = this.campus, s = this.skyline;
    const x0 = p.x, y0 = p.y;
    let hit = false, spot = null;
    for (const [dx, dy] of [[v.x * dt, v.y * dt], [v.x * dt, 0], [0, v.y * dt], [0, 0]]) {
      let x = Math.max(c.west + 3, Math.min(c.east - 3, p.x + dx)), y = Math.max(c.south + 3, Math.min(c.north - 3, p.y + dy));
      const [wx, wy] = c.collide(x, y, p.z, 0.42, true);                       // keep an arm's length from the walls
      if (Math.hypot(wx - x, wy - y) > 0.02) { x = wx; y = wy; hit = true; }
      spot = s.under(x, y, p.z);
      if (spot && spot.roof < Infinity) { [x, y] = c.collide(x, y, p.z, 0.42); spot = s.under(x, y, p.z); }     // under a roof there are walls and pillars
      if (spot) { p.x = x; p.y = y; break; }
      hit = true;
    }
    // Wherever that leads, never through something you can see.
    const way = this.solid.slide({ x: x0, y: y0, z: p.z }, p, BODY);
    if (way.hit) {
      hit = true; p.x = way.x; p.y = way.y; spot = s.under(p.x, p.y, p.z);
      if (!spot) { p.x = x0; p.y = y0; spot = s.under(x0, y0, p.z); }
    }
    if (!spot) return this.squeeze(dt);
    this.tight = 0;
    const slow = Math.hypot(p.x - x0, p.y - y0) < Math.hypot(v.x, v.y) * dt * 0.2;
    // Held up against a wall under a roof: let go and come down, rather than hang there.
    this.caught = slow && spot.roof < Infinity && (want.swing || want.push > 0.3) ? (this.caught ?? 0) + dt : 0;
    if (this.caught > 0.5 && !this.sink) { this.sink = true; this.hold = null; this.to('air'); return true; }
    if (spot.roof === Infinity) this.open = { x: p.x, y: p.y, z: p.z };
    if (hit && !this.sink && this.mode !== 'roof' && (want.swing || want.push > 0.3 || this.mode === 'zip')) v.z = Math.max(v.z, Math.min(11, v.z + 70 * dt));   // run up the wall
    if (v.z > 0) {                                                            // mind your head
      const lid = this.solid.hit(p.x, p.y, p.z + 1, p.x, p.y, p.z + 1.85 + v.z * dt);
      if (lid && lid.z < -0.5) v.z = 0;
    }
    p.z += v.z * dt;
    if (p.z > spot.roof) { p.z = spot.roof; v.z = Math.min(0, v.z); }
    const drop = p.z - spot.floor;
    if (this.mode === 'roof' ? drop > 1.1 : drop > 0 || (v.z > 0 && drop > -0.8)) { if (this.mode === 'roof') this.to('air'); return hit; }
    if (this.mode === 'roof') p.z += (spot.floor - p.z) * Math.min(1, dt * 14);
    else { p.z = spot.floor; v.z = 0; }
    if (this.mode === 'swing' || this.mode === 'zip') return hit;             // skim along instead of stopping
    // Back on the ground, or standing on something above it?
    if (Math.abs(spot.floor - c.height(p.x, p.y, p.z)) < 0.7 && !s.inside(p.x, p.y, p.z)) this.land();
    else if (this.mode !== 'roof') { this.flown = false; this.hang = 0; this.hold = this.exit = null; this.to('roof'); }
    return hit;
  }

  // Too tight to fit, such as under a low overhang: sink out of it, or else go back to where there was still sky above.
  squeeze(dt) {
    const p = this.player, v = this.v; this.tight = (this.tight ?? 0) + dt; v.z = 0;
    const low = p.z - 6 * dt;
    if (this.skyline.under(p.x, p.y, low)) p.z = low;
    else if (this.open) { const k = Math.min(1, dt * 6); p.x += (this.open.x - p.x) * k; p.y += (this.open.y - p.y) * k; p.z += (this.open.z - p.z) * k; }
    if (this.tight > 1.5) { p.z += 14 * dt; }
    return true;
  }

  // ---- What you see ----
  drawSilk(scene) {
    const gold = new THREE.MeshBasicMaterial({ color: SILK });
    const rod = new THREE.CylinderGeometry(1, 1, 1, 6).translate(0, 0.5, 0);
    this.lines = Array.from({ length: 7 }, () => { const m = new THREE.Mesh(rod, gold); m.visible = false; m.frustumCulled = false; scene.add(m); return m; });
    this.sail = new THREE.Mesh(new THREE.SphereGeometry(2.6, 20, 6, 0, Math.PI * 2, 0, Math.PI * 0.36).scale(1.25, 0.8, 0.8),
      new THREE.MeshLambertMaterial({ color: SILK, emissive: SILK, emissiveIntensity: 0.35, side: THREE.DoubleSide, transparent: true, opacity: 0.86 }));
    this.sail.visible = false; this.sail.castShadow = true; scene.add(this.sail);
    // The ring that shows where the silk will hold on next.
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'); g.lineWidth = 20; g.strokeStyle = 'rgba(22,38,79,.75)'; g.beginPath(); g.arc(64, 64, 44, 0, 7); g.stroke();
    g.lineWidth = 11; g.strokeStyle = SILK; g.stroke(); g.fillStyle = SILK; g.beginPath(); g.arc(64, 64, 11, 0, 7); g.fill();
    this.ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false, depthWrite: false, sizeAttenuation: false, fog: false, opacity: 0 }));
    this.ring.renderOrder = 50; this.ring.visible = false; scene.add(this.ring);
    this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0);
  }
  line(i, ax, ay, az, bx, by, bz, thick) {
    const m = this.lines[i]; this.a.set(ax, az, -ay); this.b.set(bx, bz, -by).sub(this.a);
    const l = this.b.length() || 1;
    m.visible = true; m.position.copy(this.a); m.scale.set(thick, l, thick); m.quaternion.setFromUnitVectors(this.up, this.b.divideScalar(l));
  }
  mark(dt) {
    const at = this.next ?? (this.mode === 'swing' && this.time < 0.25 ? this.hold : null), m = this.ring.material;
    if (at && at !== this.marked) { this.marked = at; m.opacity = 0; }
    if (this.marked) this.ring.position.set(this.marked.x, this.marked.z, -this.marked.y);
    m.opacity = Math.max(0, Math.min(1, m.opacity + (at ? dt * 5 : -dt * 6))); this.ring.visible = m.opacity > 0;
    this.ring.scale.setScalar(0.062 + 0.035 * (1 - m.opacity));
  }
  // How to hold the body right now, or null for walking (see hero.js).
  pose() {
    if (!this.aloft || this.mode === 'roof') return null;
    const p = this.player, v = this.v, lean = still ? 0 : Math.max(-0.45, Math.min(0.45, (this.arc ?? 0) * 0.25));
    if (this.hold) {
      const h = this.hold, dx = h.x - p.x, dy = h.y - p.y, sin = Math.sin(p.heading), cos = Math.cos(p.heading), ahead = dx * sin + dy * cos, up = h.z - p.z - 1.4;
      const pitch = this.mode === 'zip' ? -0.95 : Math.max(-0.6, Math.min(0.35, -0.2 - v.z * 0.03)), side = this.side;
      const reach = Math.PI - Math.atan2(ahead, Math.max(1, up)) - pitch, kick = Math.max(0, Math.min(1, v.z / 10));
      const first = Math.max(1.9, Math.min(3.5, reach)), arms = [[first, 0.08], [first - 0.35, 0.75]], legs = [[0.25 + kick * 1.0, -0.3 - kick * 0.9], [-0.35 + kick * 0.7, -0.75 - kick * 0.4]];
      return { pitch, roll: lean - side * 0.12, arms: side > 0 ? arms : arms.reverse(), legs: side > 0 ? legs : legs.reverse() };
    }
    if (this.mode === 'launch') { const t = Math.min(1, this.time / 0.5); return { pitch: -0.12, roll: lean, arms: [[-0.5 + t * 0.2, 0.1], [-0.5 + t * 0.2, 0.1]], legs: [[0.1 + 0.9 * (1 - t), -0.15 - 1.2 * (1 - t)], [-0.1, -0.35]] }; }
    if (this.hang) return { pitch: -0.42, roll: lean, arms: [[1.75, 0.25], [1.45, 0.35]], legs: [[0.35, -0.9], [-0.25, -0.5]] };
    if (this.mode === 'glide') return { pitch: -0.18, roll: lean, arms: [[2.75, 0.15], [2.75, 0.15]], legs: [[0.3, -0.5], [-0.05, -0.65]] };
    const fall = Math.max(0, Math.min(1, -v.z / 12));                          // tucked on the way up, spread out on the way down
    return { pitch: -0.32 + fall * 0.12, roll: lean, arms: [[1.5 + fall * 0.9, 0.5], [0.6 + fall * 1.3, 0.6]], legs: [[1.25 - fall * 0.8, -1.5 + fall], [0.45 - fall * 0.6, -1.1 + fall * 0.5]] };
  }
  // Draws the silk from the hero's hands. Call after the hero is posed.
  show(dt, hero) {
    const p = this.player;
    this.mark(dt);
    for (const m of this.lines) m.visible = false;
    this.spread = this.mode === 'glide' ? Math.min(1, (this.spread ?? 0) + dt * 4) : 0;
    this.sail.visible = this.spread > 0;
    if (!this.aloft) return;
    if (this.mode === 'launch' && this.sling && this.time < 0.55) {
      const thin = 1 - this.time / 0.55;
      this.sling.forEach((g, i) => this.line(i, ...hero.hand(i), ...g, 0.05 * thin + 0.005));
    } else if (this.hold) {
      const h = hero.hand(this.side > 0 ? 0 : 1), g = this.hold, t = Math.min(1, this.time / 0.12);           // the silk shoots out quickly
      this.line(0, ...h, h[0] + (g.x - h[0]) * t, h[1] + (g.y - h[1]) * t, h[2] + (g.z - h[2]) * t, 0.045);
    } else if (this.spread) {
      const sin = Math.sin(p.heading), cos = Math.cos(p.heading), o = 1 - (1 - this.spread) ** 2;
      const x = p.x - sin * 0.2, y = p.y - cos * 0.2, z = p.z + 2.6 + 2.3 * o;
      this.sail.position.set(x, z - 1.2 * o, -y); this.sail.scale.setScalar(0.15 + 0.85 * o); this.sail.rotation.set(-0.12, -p.heading, still ? 0 : Math.sin(performance.now() / 700) * 0.06, 'YXZ');
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.5, u = Math.cos(a) * 2.9 * o, w = Math.sin(a) * 1.8 * o;
        this.line(i + 1, ...hero.hand(u > 0 ? 0 : 1), x + cos * u + sin * w, y - sin * u + cos * w, z - 0.3 * o, 0.018);
      }
    }
  }
}
