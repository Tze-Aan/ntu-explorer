// Swinging across campus on golden silk, for when walking takes too long.
//   Hold Swing: swing from roofs and trees. In the open, the silk opens into a sail and you glide.
//   Zip: pull yourself to a roof ahead, or dash if there is none.
// The player is "aloft" while in the air or standing on a roof. On the ground, main.js is in charge.
import * as THREE from '../vendor/three.module.min.js';
import { WALK_SPEED, RUN_SPEED, SWING_SPEED } from './config.js';
import { turn } from './people.js';

const GRAVITY = 20, SILK = '#f6c445';
const TREE_TOP = [8.5, 9.5, 8, 21];         // height of each kind of tree in world.js, at size 1
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Swing {
  constructor(scene, campus, skyline, player) {
    Object.assign(this, { campus, skyline, player });
    this.aloft = false; this.mode = 'ground';       // ground, air, swing, glide, zip or roof
    this.v = { x: 0, y: 0, z: 0 }; this.time = 0; this.side = 1; this.rested = 0;
    this.trees = new Map();
    for (const [x, y, size, kind] of campus.trees) {
      const k = `${Math.floor(x / 30)},${Math.floor(y / 30)}`;
      if (!this.trees.has(k)) this.trees.set(k, []);
      this.trees.get(k).push([x, y, campus.land(x, y) + TREE_TOP[kind] * size]);
    }
    this.drawSilk(scene);
  }

  // ---- Where the silk can hold on ----
  // Looks ahead for a roof edge or treetop, a little to one side, that nothing is hiding.
  findHold(yaw) {
    const p = this.player, z = p.z + 1.6;
    let best = null, most = 0;
    const consider = (x, y, h, tree) => {
      const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy), up = h - z;
      if (d < 7 || d > 48 || up < 4) return;
      const off = Math.atan2(Math.sin(Math.atan2(dx, dy) - yaw), Math.cos(Math.atan2(dx, dy) - yaw));
      if (Math.abs(off) > 1.05) return;
      const score = 3 - Math.abs(d - 24) / 16 - Math.abs(Math.abs(off) - 0.4) + Math.min(up, 14) / 14 + (off * this.side < 0 ? 0.5 : 0) - (tree ? 0.3 : 0);
      if (score > most && this.skyline.clear(p.x, p.y, z, x, y, h, 3)) { most = score; best = { x, y, z: h - (tree ? 1.5 : 0.2), off }; }
    };
    for (let a = -0.95; a <= 0.96; a += 0.19) for (let d = 10; d <= 46; d += 4) {
      const x = p.x + Math.sin(yaw + a) * d, y = p.y + Math.cos(yaw + a) * d;
      consider(x, y, this.skyline.top(x, y), false);
    }
    for (let i = Math.floor((p.x - 48) / 30); i <= Math.floor((p.x + 48) / 30); i++) {
      for (let j = Math.floor((p.y - 48) / 30); j <= Math.floor((p.y + 48) / 30); j++) {
        for (const t of this.trees.get(`${i},${j}`) ?? []) consider(...t, true);
      }
    }
    return best;
  }
  // A roof to land on, close to where the player is looking.
  findPerch(yaw) {
    const p = this.player, z = p.z + 1.6;
    let best = null, most = -Infinity;
    for (const a of [0, -0.1, 0.1, -0.22, 0.22, -0.36, 0.36]) for (let d = 10; d <= 75; d += 2.5) {
      const x = p.x + Math.sin(yaw + a) * d, y = p.y + Math.cos(yaw + a) * d, t = this.skyline.top(x, y);
      if (t - this.campus.height(x, y) < 2.5 || t > p.z + 32 || t < p.z - 25) continue;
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
      this.aloft = true; this.shut = false; p.z += p.height; p.height = p.rise = 0;
      this.v.x = Math.sin(p.heading) * p.effort * RUN_SPEED; this.v.y = Math.cos(p.heading) * p.effort * RUN_SPEED;
    }
    this.v.z = up; this.to('air');
  }
  to(mode) { this.mode = mode; this.time = 0; }
  land() {
    const p = this.player, way = this.campus.nearestWalkable(p.x, p.y, p.z);
    p.floor = this.campus.height(p.x, p.y, p.z);
    this.shut = Math.hypot(way.x - p.x, way.y - p.y) > 4;                    // in a courtyard with no way out on foot
    this.aloft = false; this.exit = null; this.to('ground'); this.v.x = this.v.y = this.v.z = 0; this.hold = null;
  }

  // want: { swing, zip, jump, run, push (0 to 1), angle (which way to go), look (which way the view faces) }
  // Returns true on the frame the player is back on the ground.
  update(dt, want) {
    const p = this.player, v = this.v;
    this.time += dt; this.rested -= dt;
    const zip = want.zip && !this.zipHeld; this.zipHeld = want.zip;
    if (zip && this.rested <= 0 && this.mode !== 'zip') this.startZip(want);
    else if (want.swing && (this.mode === 'ground' || this.mode === 'roof')) {
      this.takeOff(13);
      const a = want.push ? want.angle : want.look, go = Math.max(14, Math.hypot(v.x, v.y));
      v.x = Math.sin(a) * go; v.y = Math.cos(a) * go;
    }
    if (!this.aloft) return false;

    const n = Math.max(1, Math.ceil((Math.hypot(v.x, v.y, v.z) * dt) / 0.35));     // small steps, so nothing is skipped
    for (let i = 0; i < n && this.aloft; i++) this[this.mode](dt / n, want);

    const flat = Math.hypot(v.x, v.y);
    if (flat > 0.5) p.heading = turn(p.heading, Math.atan2(v.x, v.y), dt * 9);
    p.effort += ((this.mode === 'roof' ? Math.min(1, flat / 8) : 0) - p.effort) * Math.min(1, dt * 10);
    if (this.mode === 'roof') p.stride += flat * dt * 1.75;
    return !this.aloft;
  }

  air(dt, want) {
    const v = this.v;
    v.z = Math.max(-34, v.z - GRAVITY * dt);
    if (want.push) this.steer(dt, want, Math.max(9, Math.hypot(v.x, v.y)), 16);
    if (want.swing && v.z < 2 && this.time > 0.15) {
      const yaw = want.push ? want.angle : Math.hypot(v.x, v.y) > 4 ? Math.atan2(v.x, v.y) : want.look;
      const hold = this.findHold(yaw);
      if (hold) this.startSwing(hold, yaw); else this.to('glide');
    }
    this.travel(dt, want);
  }

  // The silk is drawn to a real roof or tree. The swing itself turns about a point straight ahead,
  // placed so that the lowest part of the arc always clears the ground and the roofs below.
  startSwing(hold, yaw) {
    const p = this.player, v = this.v, reach = 15;
    let low = -Infinity;
    for (let d = 0; d <= 34; d += 2) { const t = this.skyline.top(p.x + Math.sin(yaw) * d, p.y + Math.cos(yaw) * d); if (t < p.z + 1) low = Math.max(low, t); }
    const drop = Math.max(2.2, Math.min(9, p.z - low - 2.5)), length = (reach * reach + drop * drop) / (2 * drop);
    this.pivot = { x: p.x + Math.sin(yaw) * reach, y: p.y + Math.cos(yaw) * reach, z: p.z - drop + length };
    this.length = length; this.hold = hold; this.side = Math.sign(hold.off) || 1;
    const go = Math.max(15, Math.hypot(v.x, v.y));
    v.x = Math.sin(yaw) * go; v.y = Math.cos(yaw) * go;
    this.to('swing');
  }
  swing(dt, want) {
    const p = this.player, v = this.v, c = this.pivot;
    // Turning swings the whole arc round with you.
    if (want.push) {
      const now = Math.atan2(v.x, v.y), by = turn(now, want.angle, dt * 1.7) - now, k = Math.cos(by), s = Math.sin(by);
      [v.x, v.y] = [v.x * k + v.y * s, v.y * k - v.x * s];
      const dx = c.x - p.x, dy = c.y - p.y; c.x = p.x + dx * k + dy * s; c.y = p.y + dy * k - dx * s;
    }
    v.z -= GRAVITY * dt;
    const speed = Math.hypot(v.x, v.y, v.z), pull = 1 + dt * (speed < SWING_SPEED ? 0.9 : -0.6);
    v.x *= pull; v.y *= pull; v.z *= pull;
    const hit = this.travel(dt, want);
    if (this.mode !== 'swing') return;
    const dx = p.x - c.x, dy = p.y - c.y, dz = p.z - c.z, d = Math.hypot(dx, dy, dz);
    if (d > this.length) {
      const out = (v.x * dx + v.y * dy + v.z * dz) / d, back = (d - this.length) / d;
      if (out > 0) { v.x -= (dx / d) * out; v.y -= (dy / d) * out; v.z -= (dz / d) * out; }
      const z = p.z - dz * back;
      p.z = Math.min(z, this.skyline.under(p.x, p.y, z)?.roof ?? p.z);
    }
    const past = (dx * v.x + dy * v.y) / (Math.hypot(v.x, v.y) || 1);        // metres beyond the lowest point
    if (!want.swing || hit || past > 10 || this.time > 3.5) {
      if (want.swing && !hit) v.z = Math.max(v.z, 7) + 3;                     // a kick at the end of each swing
      this.hold = null; this.to('air');
    }
  }

  // No roof or tree in reach: young spiders cross open ground by riding the wind on their silk.
  glide(dt, want) {
    const p = this.player, v = this.v, above = p.z - this.skyline.top(p.x, p.y);
    v.z += ((above < 9 ? 5 : above < 14 ? -2 : -6) - v.z) * Math.min(1, dt * 2.5);
    this.steer(dt, want.push ? want : { angle: Math.hypot(v.x, v.y) > 2 ? Math.atan2(v.x, v.y) : want.look }, SWING_SPEED * 0.85, 18);
    this.travel(dt, want);
    if (this.mode !== 'glide') return;
    if (!want.swing) return this.to('air');
    if (this.time > 0.9) { this.time = 0.5; const yaw = Math.atan2(v.x, v.y), hold = this.findHold(yaw); if (hold) this.startSwing(hold, yaw); }
  }

  startZip(want) {
    const at = this.findPerch(want.look), v = this.v;
    this.takeOff(at ? 0 : 9);
    this.rested = at ? 0.35 : 1.1;
    if (at) { this.hold = { ...at, off: 0 }; this.goal = at; this.near = Infinity; this.to('zip'); return; }
    this.hold = null; v.x = Math.sin(want.look) * SWING_SPEED; v.y = Math.cos(want.look) * SWING_SPEED;
  }
  zip(dt, want) {
    const p = this.player, v = this.v, g = this.goal, dx = g.x - p.x, dy = g.y - p.y, dz = g.z - p.z, d = Math.hypot(dx, dy, dz) || 1;
    const fast = Math.min(38, 14 + this.time * 90);
    v.x = (dx / d) * fast; v.y = (dy / d) * fast; v.z = (dz / d) * fast + 1;
    const hit = this.travel(dt, want);
    if (this.mode !== 'zip') return;
    if (d < 1.6 || hit || this.time > 3) {
      const a = Math.atan2(v.x, v.y);
      this.hold = null; v.x = Math.sin(a) * 5; v.y = Math.cos(a) * 5; v.z = 3; this.to('air');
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
      if (up > 0.5 && up < 2.4) this.takeOff(8.5);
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

  steer(dt, want, speed, strength) {
    const v = this.v, dx = Math.sin(want.angle) * speed - v.x, dy = Math.cos(want.angle) * speed - v.y, d = Math.hypot(dx, dy);
    if (d < 1e-6) return;
    const k = Math.min(1, (strength * dt) / d); v.x += dx * k; v.y += dy * k;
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
    if (!spot) { p.z += 14 * dt; v.z = 0; return true; }                      // caught under an overhang: climb out over it
    const slow = Math.hypot(p.x - x0, p.y - y0) < Math.hypot(v.x, v.y) * dt * 0.2;
    this.caught = slow && spot.roof < Infinity && (want.swing || want.push > 0.3) ? (this.caught ?? 0) + dt : 0;
    if (this.caught > 0.5) { p.z = spot.roof + 1; return true; }
    if (hit && this.mode !== 'roof' && (want.swing || want.push > 0.3 || this.mode === 'zip')) v.z = Math.max(v.z, 11);   // run up the wall
    p.z += v.z * dt;
    if (p.z > spot.roof) { p.z = spot.roof; v.z = Math.min(0, v.z); }
    const drop = p.z - spot.floor;
    if (this.mode === 'roof' ? drop > 1.1 : drop > 0 || (v.z > 0 && drop > -0.8)) { if (this.mode === 'roof') this.to('air'); return hit; }
    if (this.mode === 'roof') p.z += (spot.floor - p.z) * Math.min(1, dt * 14);
    else { p.z = spot.floor; v.z = 0; }
    if (this.mode === 'swing' || this.mode === 'zip') return hit;             // skim along instead of stopping
    // Back on the ground, or standing on something above it?
    if (Math.abs(spot.floor - c.height(p.x, p.y, p.z)) < 0.7 && !s.inside(p.x, p.y, p.z)) this.land();
    else if (this.mode !== 'roof') { this.hold = this.exit = null; this.to('roof'); }
    return hit;
  }

  // ---- What you see ----
  drawSilk(scene) {
    const gold = new THREE.MeshBasicMaterial({ color: SILK });
    const rod = new THREE.CylinderGeometry(1, 1, 1, 6).translate(0, 0.5, 0);
    this.lines = Array.from({ length: 7 }, () => { const m = new THREE.Mesh(rod, gold); m.visible = false; m.frustumCulled = false; scene.add(m); return m; });
    this.sail = new THREE.Mesh(new THREE.SphereGeometry(2.6, 20, 6, 0, Math.PI * 2, 0, Math.PI * 0.36).scale(1.25, 0.8, 0.8),
      new THREE.MeshLambertMaterial({ color: SILK, emissive: SILK, emissiveIntensity: 0.35, side: THREE.DoubleSide, transparent: true, opacity: 0.86 }));
    this.sail.visible = false; this.sail.castShadow = true; scene.add(this.sail);
    // A golden scarf that streams out behind at speed.
    const cloth = new THREE.MeshLambertMaterial({ color: SILK, emissive: SILK, emissiveIntensity: 0.25 });
    this.scarf = new THREE.Group(); this.tails = [];
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.055, 8, 18).rotateX(Math.PI / 2), cloth); collar.position.y = 1.44; this.scarf.add(collar);
    let end = this.scarf, at = [0.05, 1.45, 0.14];
    for (let i = 0; i < 3; i++) {
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.15 - i * 0.02, 0.025, 0.27).translate(0, 0, 0.125), cloth);
      t.position.set(...at); t.castShadow = true; end.add(t); this.tails.push(t); end = t; at = [0, 0, 0.25];
    }
    this.scarf.rotation.order = 'YXZ'; scene.add(this.scarf);
    this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0);
  }
  line(i, ax, ay, az, bx, by, bz, thick) {
    const m = this.lines[i]; this.a.set(ax, az, -ay); this.b.set(bx, bz, -by).sub(this.a);
    const l = this.b.length() || 1;
    m.visible = true; m.position.copy(this.a); m.scale.set(thick, l, thick); m.quaternion.setFromUnitVectors(this.up, this.b.divideScalar(l));
  }
  // Draws the silk and scarf, and returns how to hold the player's arms and legs (see People.pose).
  show(dt) {
    const act = this.silk(dt), p = this.player, t = performance.now() / 1000;
    this.scarf.position.set(p.x, p.z + p.height + Math.abs(Math.sin(p.stride)) * 0.05 * p.effort, -p.y);
    this.scarf.rotation.set(act?.pitch ?? -0.1 * p.effort, -p.heading, act?.roll ?? 0);
    const wind = this.aloft && this.mode !== 'roof' ? 1 : p.effort;
    this.flow = (this.flow ?? 0) + (wind - (this.flow ?? 0)) * Math.min(1, dt * 5);
    this.tails.forEach((m, i) => { m.rotation.x = (i ? 0.25 : 0.75) * (1 - this.flow) + (still ? 0 : Math.sin(t * 11 - i * 1.3) * 0.22 * this.flow); });
    return act;
  }
  silk(dt) {
    const p = this.player, v = this.v;
    for (const m of this.lines) m.visible = false;
    this.sail.visible = this.mode === 'glide';
    this.lean ??= 0; this.lean += ((this.hold ? this.hold.off * -0.5 : 0) - this.lean) * Math.min(1, dt * 6);
    if (!this.aloft || this.mode === 'roof') return null;
    const sin = Math.sin(p.heading), cos = Math.cos(p.heading), side = this.side;
    const hand = (s) => [p.x + cos * 0.3 * s + sin * 0.28, p.y - sin * 0.3 * s + cos * 0.28, p.z + 1.88];
    if (this.hold) {
      const h = hand(side), t = Math.min(1, this.time / 0.09), g = this.hold;           // the silk shoots out quickly
      this.line(0, ...h, h[0] + (g.x - h[0]) * t, h[1] + (g.y - h[1]) * t, h[2] + (g.z - h[2]) * t, 0.045);
      const reach = [2.7, -0.7];
      return { pitch: this.mode === 'zip' ? -0.9 : Math.max(-0.7, Math.min(0.5, v.z * 0.04 - 0.25)), roll: still ? 0 : this.lean, arms: side > 0 ? reach : reach.reverse(), legs: v.z > 0 ? [1.1, 0.5] : [-0.5, -0.8] };
    }
    if (this.mode === 'glide') {
      const x = p.x - sin * 0.2, y = p.y - cos * 0.2, z = p.z + 4.9;
      this.sail.position.set(x, z - 1.2, -y); this.sail.rotation.set(-0.12, -p.heading, still ? 0 : Math.sin(performance.now() / 700) * 0.06, 'YXZ');
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.5, u = Math.cos(a) * 2.9, w = Math.sin(a) * 1.8;
        this.line(i + 1, ...hand(u > 0 ? 1 : -1), x + cos * u + sin * w, y - sin * u + cos * w, z - 0.3, 0.018);
      }
      return { pitch: -0.15, roll: 0, arms: [2.75, 2.75], legs: [0.35, -0.15] };
    }
    return { pitch: -0.2, roll: 0, arms: [1.5, -0.9], legs: v.z > 0 ? [1.2, 0.2] : [0.5, -0.5] };
  }

  // Follows from further back in the air, and stays clear of the roofs.
  camera(dt, camera, view, lookedAt, wide, least = 0) {
    const p = this.player, speed = Math.hypot(this.v.x, this.v.y);
    if (speed > 4 && performance.now() - lookedAt > 900) view.yaw = turn(view.yaw, p.heading, dt * 1.6);
    const far = least ? Math.max(least, view.far) : this.mode === 'roof' ? view.far * 1.2 : Math.max(8.5, view.far * 1.5);
    const back = Math.cos(view.pitch), rise = Math.sin(view.pitch + 0.06), sx = -Math.sin(view.yaw) * back, sy = -Math.cos(view.yaw) * back;
    const covered = (this.skyline.under(p.x, p.y, p.z)?.roof ?? Infinity) < Infinity;      // under a roof, not just beside a wall
    const near = (x, y) => Math.max(...[[0, 0], [0.5, 0.5], [0.5, -0.5], [-0.5, 0.5], [-0.5, -0.5]].map(([a, b]) => this.skyline.top(x + a, y + b)));      // with room beside the camera
    let d = 1;
    for (; d < far; d += 0.4) {
      const x = p.x + sx * d, y = p.y + sy * d, z = p.z + 1.9 + rise * d, t = near(x, y);
      if (covered ? this.skyline.inside(x, y, p.z) || z > Math.max(this.campus.height(x, y, p.z) + 3, p.z + 2.2) : t > z - 0.4 && t > p.z + 0.5) break;
    }
    d = Math.min(far, d - 0.4 * (d < far));
    view.dist += (d - view.dist) * (d < view.dist ? Math.min(1, dt * 14) : Math.min(1, dt * 3));
    const x = p.x + sx * view.dist, y = p.y + sy * view.dist;
    let z = p.z + 1.9 + rise * view.dist;
    if (!covered) z = Math.max(z, Math.min(this.skyline.top(x, y), p.z + 3) + 0.5);
    camera.position.set(x, z, -y);
    camera.lookAt(p.x + Math.sin(view.yaw) * 2, p.z + 1.7, -(p.y + Math.cos(view.yaw) * 2));
    this.widen(dt, camera, still ? wide : wide + Math.max(0, Math.min(12, speed - 10)));
  }
  widen(dt, camera, to) {
    if (Math.abs(camera.fov - to) < 0.05) return;
    camera.fov += (to - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix();
  }
}
