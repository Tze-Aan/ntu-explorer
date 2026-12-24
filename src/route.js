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
    // Drawn straight after the ground, so buildings and people cover it properly.
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map: this.map, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
    this.mesh.renderOrder = -5; this.mesh.frustumCulled = false; this.mesh.visible = false;
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 60, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: '#d8322a', transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    this.beam.position.y = 30; this.beam.visible = false;
    scene.add(this.mesh, this.beam);
    this.place = null; this.points = []; this.left = 0;
  }

  go(from, place) {
    this.place = place;
    this.beam.visible = true; this.beam.position.x = place.x; this.beam.position.z = -place.y;
    return this.replan(from);
  }
  replan(from) {
    const pts = this.campus.findPath(from, this.place);
    if (!pts) { this.points = []; this.mesh.visible = false; return false; }
    this.points = pts; this.next = 1; this.t = 0;
    this.tail = [0];
    for (let i = pts.length - 1; i > 0; i--) this.tail.unshift(this.tail[0] + dist(pts[i], pts[i - 1]));
    this.left = this.tail[0];
    this.draw(); this.mesh.visible = pts.length > 1;
    return true;
  }
  clear() { this.place = null; this.points = []; this.mesh.visible = this.beam.visible = false; }

  draw() {
    const pos = [], uv = [], idx = [], p = this.points, w = 0.62;
    let v = 0;
    for (let i = 0; i < p.length; i++) {
      const a = p[Math.max(0, i - 1)], b = p[i], c = p[Math.min(p.length - 1, i + 1)];
      const d1 = dist(a, b) || 1, d2 = dist(b, c) || 1;
      let nx = -((b[1] - a[1]) / d1 + (c[1] - b[1]) / d2), ny = (b[0] - a[0]) / d1 + (c[0] - b[0]) / d2;
      const l = Math.hypot(nx, ny) || 1, stretch = Math.min(1.6, 2 / (l * (i && i < p.length - 1 ? 1 : 2)) || 1);
      nx = (nx / l) * w * stretch; ny = (ny / l) * w * stretch;
      if (i) v += dist(a, b) / 1.5;
      pos.push(b[0] + nx, 0, -(b[1] + ny), b[0] - nx, 0, -(b[1] - ny)); uv.push(0, v, 1, v);
      if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    this.mesh.geometry.dispose(); this.mesh.geometry = g;
  }

  // Call every frame. Returns true once the player has arrived.
  update(player, dt) {
    if (!this.place) return false;
    this.map.offset.y -= dt * 0.9;
    this.beam.material.opacity = 0.24 + 0.08 * Math.sin(performance.now() / 300);
    const me = [player.x, player.y], p = this.points;
    if (dist(me, [this.place.x, this.place.y]) < 6) return true;
    if (p.length < 2) return false;
    // Find the closest stretch of the route near where the player last was.
    let best = Infinity, off = 0;
    for (let i = Math.max(1, this.next - 1); i < Math.min(p.length, this.next + 4); i++) {
      const a = p[i - 1], b = p[i], l = dist(a, b) || 1;
      const t = Math.max(0, Math.min(1, ((me[0] - a[0]) * (b[0] - a[0]) + (me[1] - a[1]) * (b[1] - a[1])) / (l * l)));
      const d = Math.hypot(me[0] - a[0] - (b[0] - a[0]) * t, me[1] - a[1] - (b[1] - a[1]) * t);
      if (d < best - 0.01) { best = d; this.left = this.tail[i] + l * (1 - t); off = i; this.t = t; }
    }
    this.next = off;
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
