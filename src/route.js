// The guided route: the arrows on the ground, and how far there is left to go.
import * as THREE from '../vendor/three.module.min.js';

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export class Route {
  constructor(scene, campus) {
    this.campus = campus;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#d8322a'; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#fff'; g.lineWidth = 17; g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); g.moveTo(34, 88); g.lineTo(64, 46); g.lineTo(94, 88); g.stroke();
    this.map = new THREE.CanvasTexture(c);
    this.map.wrapT = THREE.RepeatWrapping; this.map.colorSpace = THREE.SRGBColorSpace; this.map.anisotropy = 8;
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map: this.map, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -30, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false; this.mesh.visible = false;
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 60, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: '#d8322a', transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    this.beam.visible = false;
    scene.add(this.mesh, this.beam);
    this.place = null; this.points = []; this.left = 0;
  }

  go(from, place) {
    this.place = place;
    this.beam.visible = true; this.beam.position.x = place.x; this.beam.position.z = -place.y; this.beam.position.y = place.z + 30;
    return this.replan(from);
  }
  replan(from) {
    const pts = this.campus.findPath(from, this.place);
    if (!pts) { this.points = []; this.mesh.visible = false; return false; }
    this.points = pts; this.next = 1; this.t = this.off = 0;
    this.tail = [0];
    for (let i = pts.length - 1; i > 0; i--) this.tail.unshift(this.tail[0] + dist(pts[i], pts[i - 1]));
    this.left = this.total = this.tail[0];
    this.climb = Math.round((this.place.z - from.z) / 4.3);
    this.draw(); this.mesh.visible = pts.length > 1;
    return true;
  }
  clear() { this.place = null; this.points = []; this.mesh.visible = this.beam.visible = false; }

  // A ribbon that follows the ground, floors and stairs, cut into half-metre pieces.
  draw() {
    const pos = [], uv = [], idx = [], p = this.points, w = 0.62, line = [];
    for (let i = 1; i < p.length; i++) {
      const n = Math.max(1, Math.ceil(dist(p[i - 1], p[i]) / 0.5));
      for (let k = i === 1 ? 0 : 1; k <= n; k++) line.push([0, 1].map((m) => p[i - 1][m] + ((p[i][m] - p[i - 1][m]) * k) / n));
    }
    let z = p[0]?.[2];                             // follow the route up and down from its start
    for (const b of line) b[2] = z = this.campus.height(b[0], b[1], z);
    let v = 0;
    line.forEach((b, i) => {
      const a = line[Math.max(0, i - 2)], c = line[Math.min(line.length - 1, i + 2)], l = dist(a, c) || 1;
      const nx = (-(c[1] - a[1]) / l) * w, ny = ((c[0] - a[0]) / l) * w;
      if (i) v += dist(line[i - 1], b) / 1.5;
      for (const s of [1, -1]) {
        const x = b[0] + nx * s, y = b[1] + ny * s, h = b[2], here = this.campus.height(x, y, h);
        pos.push(x, (Math.abs(here - h) < 0.4 ? Math.max(h, here) : h) + 0.05, -y); uv.push(s > 0 ? 0 : 1, v);
      }
      if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    this.mesh.geometry.dispose(); this.mesh.geometry = g;
  }

  // Call every frame. Returns true once the player has arrived.
  // While the player is aloft (swinging, or up on a roof) the route waits for them to land.
  update(player, dt, aloft = false) {
    if (!this.place) return false;
    this.map.offset.y -= dt * 0.9;
    this.beam.material.opacity = 0.24 + 0.08 * Math.sin(performance.now() / 300);
    const me = [player.x, player.y], p = this.points;
    if (aloft) { this.left = dist(me, [this.place.x, this.place.y]); return false; }
    if (dist(me, [this.place.x, this.place.y]) < (this.place.close ?? 6) && Math.abs(player.z - this.place.z) < 2.5) return true;
    if (p.length < 2) return false;
    // Find the closest stretch of the route near where the player last was.
    let best = Infinity, off = 0;
    for (let i = Math.max(1, this.next - 1); i < Math.min(p.length, this.next + 4); i++) {
      const a = p[i - 1], b = p[i], l = dist(a, b) || 1;
      const t = Math.max(0, Math.min(1, ((me[0] - a[0]) * (b[0] - a[0]) + (me[1] - a[1]) * (b[1] - a[1])) / (l * l)));
      const d = Math.abs(player.z - (a[2] + (b[2] - a[2]) * t)) * 0.7 + Math.hypot(me[0] - a[0] - (b[0] - a[0]) * t, me[1] - a[1] - (b[1] - a[1]) * t);
      if (d < best - 0.01) { best = d; this.left = this.tail[i] + l * (1 - t); off = i; this.t = t; }
    }
    this.next = off; this.off = best;
    this.wait = (this.wait ?? 0) - dt;
    if (best > 14 && this.wait <= 0) { this.wait = 1.5; this.replan(player); }
    return false;
  }

  // A point a little way ahead on the route, for walking it automatically.
  ahead(metres) {
    const p = this.points;
    let i = this.next, a = p[i - 1], b = p[i];
    let at = [a[0] + (b[0] - a[0]) * (this.t ?? 0), a[1] + (b[1] - a[1]) * (this.t ?? 0)];
    for (;;) {
      const l = dist(at, p[i]);
      if (l >= metres) return [at[0] + ((p[i][0] - at[0]) * metres) / l, at[1] + ((p[i][1] - at[1]) * metres) / l];
      metres -= l; at = p[i];
      if (++i >= p.length) return at;
    }
  }
}
