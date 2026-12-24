// Knows how high everything is: every roof, deck and canopy, seen from above.
// It is measured from the finished 3D scene when the game loads, so it always matches
// the map, however the buildings change.
import * as THREE from '../vendor/three.module.min.js';
import { insideRings } from './campus.js';

const LOW = -100, RANGE = 250;             // heights from -100 m to 150 m fit in the picture
const HEADROOM = 3.6;                      // how high you can fly while under a roof

export class Skyline {
  constructor(renderer, scene, campus) {
    this.campus = campus;
    const w = campus.east - campus.west, h = campus.north - campus.south;
    this.cell = Math.max(0.5, Math.max(w, h) / Math.min(4096, renderer.capabilities.maxTextureSize));
    this.nx = Math.floor(w / this.cell); this.ny = Math.floor(h / this.cell);
    this.measure(renderer, scene, w, h);

    // Buildings you cannot be inside, kept in 24 m squares so that lookups stay fast.
    this.blocks = new Map();
    for (const b of campus.buildings) {
      if (b.over) continue;
      const xs = b.rings[0].map((p) => p[0]), ys = b.rings[0].map((p) => p[1]);
      for (let i = Math.floor(Math.min(...xs) / 24); i <= Math.floor(Math.max(...xs) / 24); i++) {
        for (let j = Math.floor(Math.min(...ys) / 24); j <= Math.floor(Math.max(...ys) / 24); j++) {
          const k = `${i},${j}`;
          if (!this.blocks.has(k)) this.blocks.set(k, []);
          this.blocks.get(k).push(b);
        }
      }
    }
  }

  // Draws the campus from straight above, with height as the colour, and reads the picture back.
  measure(renderer, scene, w, h) {
    const { nx, ny, campus } = this, target = new THREE.WebGLRenderTarget(nx, ny);
    const camera = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 1, 400);
    camera.position.set(campus.west + w / 2, 150, -(campus.south + h / 2)); camera.up.set(0, 0, -1); camera.lookAt(camera.position.x, 0, camera.position.z);
    const paint = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      vertexShader: 'varying float up; void main() { vec4 p = vec4(position, 1.0);\n#ifdef USE_INSTANCING\np = instanceMatrix * p;\n#endif\np = modelMatrix * p; up = p.y; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `varying float up; void main() { float v = clamp((up - ${LOW.toFixed(1)}) / ${RANGE.toFixed(1)}, 0.0, 0.9999) * 255.0; gl_FragColor = vec4(floor(v) / 255.0, fract(v), 0.0, 1.0); }`,
    });
    const hidden = [];                      // you can fly through leaves and name boards
    scene.traverse((o) => { if (o.visible && (o.isSprite || o.userData.tree)) { o.visible = false; hidden.push(o); } });
    const before = { override: scene.overrideMaterial, shadows: renderer.shadowMap.enabled, color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha() };
    scene.overrideMaterial = paint; renderer.shadowMap.enabled = false;
    renderer.setRenderTarget(target); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, camera);
    const px = new Uint8Array(nx * ny * 4);
    renderer.readRenderTargetPixels(target, 0, 0, nx, ny, px);
    renderer.setRenderTarget(null); renderer.setClearColor(before.color, before.alpha);
    scene.overrideMaterial = before.override; renderer.shadowMap.enabled = before.shadows;
    for (const o of hidden) o.visible = true;
    target.dispose(); paint.dispose();
    this.tops = new Float32Array(nx * ny);
    for (let i = 0; i < nx * ny; i++) this.tops[i] = px[i * 4 + 3] ? LOW + ((px[i * 4] + px[i * 4 + 1] / 255) / 255) * RANGE : NaN;
  }

  // The highest thing at a point: a roof, a canopy, or simply the ground.
  top(x, y) {
    const i = Math.floor((x - this.campus.west) / this.cell), j = Math.floor((y - this.campus.south) / this.cell);
    const t = i < 0 || j < 0 || i >= this.nx || j >= this.ny ? NaN : this.tops[j * this.nx + i];
    return Number.isNaN(t) ? this.campus.height(x, y) : t;
  }
  // Whether someone at height z would be inside a building. Floors can lie under or over one.
  inside(x, y, z) { return this.blocksAt(x, y).some((b) => b.low < z + 1.6 && b.top > z + 0.5); }
  blocksAt(x, y) { return (this.blocks.get(`${Math.floor(x / 24)},${Math.floor(y / 24)}`) ?? []).filter((b) => insideRings(b.rings, x, y)); }
  // What is under your feet at a point if you are at height z, and how high you may rise there.
  // Gives null where something solid is in the way.
  under(x, y, z) {
    const t = this.top(x, y);
    if (z >= t - 0.8) return { floor: t, roof: Infinity };
    const g = this.campus.height(x, y, z);
    let cap = Math.min(t, this.campus.ceiling(x, y, z));
    for (const b of this.blocksAt(x, y)) {              // a building can start above your head
      if (b.top <= z + 0.5) continue;
      if (b.low < z + 0.5) return null;
      cap = Math.min(cap, b.low);
    }
    if (cap - g < 2.2 || g > z + 0.8) return null;
    const roof = g + Math.min(HEADROOM, cap - g - 0.4) - 1.8;
    return z > roof + 0.8 ? null : { floor: g, roof: Math.max(g, roof) };
  }
  // Whether a straight line through the air misses every building.
  clear(ax, ay, az, bx, by, bz, gap = 2) {
    const len = Math.hypot(bx - ax, by - ay), n = Math.ceil(len / 1.5);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      if ((1 - t) * len < gap) break;
      if (this.top(ax + (bx - ax) * t, ay + (by - ay) * t) > az + (bz - az) * t) return false;
    }
    return true;
  }
}
