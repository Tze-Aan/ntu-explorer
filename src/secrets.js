// Small things to find. Someone mentions one, and then you can go and look for it. Remembered on this device.
import * as THREE from '../vendor/three.module.min.js';
import { turn } from './people.js';

const KEY = 'explorer-secrets';

export class Secrets {
  constructor(scene, campus, list) {
    this.campus = campus; this.heard = new Set(); this.found = new Set();
    this.list = list.filter((s) => !s.place || campus.places.some((p) => p.id === s.place));
    try { const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}'); for (const k of ['heard', 'found']) for (const id of saved[k] ?? []) if (this.list.some((s) => s.id === id)) this[k].add(id); } catch { /* private mode */ }
    const by = campus.places.find((p) => p.id === list.find((s) => s.id === 'boar')?.near);
    if (by) this.boar = new Boar(scene, campus, by);
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify({ heard: [...this.heard], found: [...this.found] })); } catch { /* private mode */ } }
  hear(id) { this.heard.add(id); this.save(); }
  find(id) {                                 // the secret, the first time only
    const s = this.list.find((x) => x.id === id);
    if (!s || this.found.has(id)) return null;
    this.found.add(id); this.save(); return s;
  }
  // The secret the player has just walked up to. Places only count after someone has mentioned them.
  here(player) {
    const near = (o, d) => Math.hypot(o.x - player.x, o.y - player.y) < d && Math.abs(o.z - player.floor) < 3;
    const s = this.list.find((x) => !this.found.has(x.id) && (x.id === 'boar' ? this.boar && near(this.boar, 11) : x.place && this.heard.has(x.id) && near(this.campus.places.find((p) => p.id === x.place), 9)));
    return s ? this.find(s.id) : null;
  }
}

// A wild boar that potters about on the grass, and stops to look when you come close.
class Boar {
  constructor(scene, campus, by) {
    const { x, y, z } = this.home = this.grass(campus, by);
    Object.assign(this, { campus, x, y, z, heading: 1, step: 0, wait: 2, to: null });
    const fur = new THREE.MeshLambertMaterial({ color: '#4b3d33' }), dark = new THREE.MeshLambertMaterial({ color: '#2a221d' }), pale = new THREE.MeshLambertMaterial({ color: '#e9e0cc' });
    this.root = new THREE.Group();
    const add = (geo, mat, px, py, pz, to = this.root) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.castShadow = true; to.add(m); return m; };
    add(new THREE.SphereGeometry(0.34, 14, 10).scale(0.82, 1, 1.7), fur, 0, 0.56, 0.05); add(new THREE.BoxGeometry(0.07, 0.12, 0.85), dark, 0, 0.88, 0);
    this.head = new THREE.Group(); this.head.position.set(0, 0.6, -0.52); this.root.add(this.head);
    add(new THREE.ConeGeometry(0.21, 0.62, 10).rotateX(-Math.PI / 2), fur, 0, -0.02, -0.2, this.head); add(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 10).rotateX(Math.PI / 2), dark, 0, -0.02, -0.47, this.head);
    for (const s of [-1, 1]) {
      add(new THREE.ConeGeometry(0.06, 0.16, 6), dark, s * 0.12, 0.18, -0.02, this.head); add(new THREE.SphereGeometry(0.02, 6, 6), dark, s * 0.12, 0.06, -0.2, this.head);
      add(new THREE.ConeGeometry(0.018, 0.1, 6), pale, s * 0.08, -0.03, -0.36, this.head);
    }
    this.legs = [[-0.16, -0.34], [0.16, -0.34], [-0.16, 0.4], [0.16, 0.4]].map(([px, pz]) => add(new THREE.CylinderGeometry(0.055, 0.04, 0.42, 7).translate(0, -0.2, 0), dark, px, 0.42, pz));
    scene.add(this.root);
  }
  grass(campus, by) {                        // the first open patch of grass out from the building
    for (let r = 10; r < 70; r += 3) for (let a = 0; a < 6.2; a += 0.45) {
      const x = by.x + Math.sin(a + r) * r, y = by.y + Math.cos(a + r) * r, z = campus.height(x, y);
      if ([[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]].every(([p, q]) => campus.costAt(x + p, y + q, z) > 2) && Math.hypot(campus.collide(x, y, z, 2)[0] - x, campus.collide(x, y, z, 2)[1] - y) < 0.01) return { x, y, z };
    }
    return by;
  }
  update(dt, player) {
    const d = Math.hypot(player.x - this.x, player.y - this.y); this.root.visible = d < 200;
    if (!this.root.visible) return;
    let moving = 0;
    if (d < 9) this.heading = turn(this.heading, Math.atan2(player.x - this.x, player.y - this.y), dt * 2.5);
    else if ((this.wait -= dt) < 0) {
      this.to ??= [this.home.x + (Math.random() - 0.5) * 8, this.home.y + (Math.random() - 0.5) * 8];
      const dx = this.to[0] - this.x, dy = this.to[1] - this.y;
      if (Math.hypot(dx, dy) < 0.4) { this.to = null; this.wait = 2 + Math.random() * 6; } else {
        this.heading = turn(this.heading, Math.atan2(dx, dy), dt * 2); moving = 1;
        const [x, y] = this.campus.move(this.x, this.y, this.z, Math.sin(this.heading) * dt * 0.7, Math.cos(this.heading) * dt * 0.7, 0.5);
        if (Math.hypot(x - this.x, y - this.y) < dt * 0.1) { this.to = null; this.wait = 1; }
        this.x = x; this.y = y; this.step += dt * 7;
      }
    }
    this.z = this.campus.height(this.x, this.y, this.z);
    this.root.position.set(this.x, this.z, -this.y); this.root.rotation.y = -this.heading;
    this.legs.forEach((l, i) => { l.rotation.x = Math.sin(this.step + (i % 3 ? Math.PI : 0)) * 0.45 * moving; });
    this.head.rotation.x = d < 9 ? 0.05 : moving ? -0.1 : -0.45 + Math.sin(this.step + performance.now() / 300) * 0.06;       // sniffing the ground
  }
}
