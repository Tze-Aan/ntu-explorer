// Builds everything you see that does not move: ground, buildings, trees and signs.
import * as THREE from '../vendor/three.module.min.js';
import { stallCorners } from './campus.js';

export const FLOOR = 3.6;       // height of one storey
export const CEILING = 4.6;     // height of the open ground floor in the spines

const COLORS = {
  grass: '#7fb255', wood: '#5f9443', pitch: '#5fa86a', water: '#5fb4d6',
  plaza: '#e2d8c6', parking: '#8d9196', path: '#dccbb0', road: '#6f757c',
};
const lambert = (o) => new THREE.MeshLambertMaterial(o);
const dummy = new THREE.Object3D();

export function buildWorld(scene, campus) {
  scene.fog = new THREE.Fog('#cfe6f2', 160, 760);
  scene.add(sky(), new THREE.HemisphereLight('#f1f3f2', '#cbbf9f', 2.35));
  const sun = new THREE.DirectionalLight('#ffedc9', 2.3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 10, far: 330 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06;
  scene.add(sun, sun.target);

  ground(scene, campus);
  buildings(scene, campus);
  hive(scene, campus.hive);
  trees(scene, campus.trees);
  stalls(scene, campus);
  for (const p of campus.places) scene.add(signpost(p));

  return {
    // The sun's shadow only covers the area around the player, so it moves with them.
    follow(x, y) {
      const s = 150 / 2048 * 8, sx = Math.round(x / s) * s, sz = Math.round(-y / s) * s;
      sun.target.position.set(sx, 0, sz);
      sun.position.set(sx - 75, 140, sz + 65);
    },
  };
}

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function sky() {
  const tex = canvasTexture(4, 256, (g) => {
    const f = g.createLinearGradient(0, 0, 0, 256);
    f.addColorStop(0, '#3f97d8'); f.addColorStop(0.36, '#8fc9ec'); f.addColorStop(0.5, '#cfe6f2'); f.addColorStop(1, '#cfe6f2');
    g.fillStyle = f; g.fillRect(0, 0, 4, 256);
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1500, 24, 16), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false }));
  m.renderOrder = -30;
  const cloud = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false }), 90);
  for (let i = 0; i < 90; i++) {
    const g = Math.floor(i / 5), a = g * 2.4, r = 700 + (g % 4) * 130;
    dummy.position.set(Math.cos(a) * r + (i % 5) * 34, 230 + (g % 3) * 60 + (i % 2) * 7, Math.sin(a) * r);
    dummy.scale.set(38 - (i % 3) * 8, 11 + (i % 2) * 5, 24); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
    cloud.setMatrixAt(i, dummy.matrix);
  }
  const all = new THREE.Group(); all.add(m, cloud);
  return all;
}

// ---- Flat shapes and walls -------------------------------------------------

// Adds a flat polygon (outer ring first, then holes) at a height, facing up or down.
function addFlat(out, rings, height, up, color) {
  const v = rings.map((r) => r.map(([x, y]) => new THREE.Vector2(x, y)));
  const pts = v.flat(), base = out.pos.length / 3;
  for (const p of pts) {
    out.pos.push(p.x, typeof height === 'function' ? height(p.x, p.y) : height, -p.y);
    out.nor.push(0, up ? 1 : -1, 0); out.uv.push(p.x / 8, p.y / 8);
    if (color) out.col.push(color.r, color.g, color.b);
  }
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v[0], v.slice(1))) {
    const ccw = (pts[b].x - pts[a].x) * (pts[c].y - pts[a].y) - (pts[b].y - pts[a].y) * (pts[c].x - pts[a].x) > 0;
    out.idx.push(base + a, ...(ccw === up ? [base + b, base + c] : [base + c, base + b]));
  }
}
const bucket = () => ({ pos: [], nor: [], uv: [], col: [], idx: [] });
function toMesh(b, material, { cast = false, receive = true } = {}) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
  if (b.col.length) g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
  g.setIndex(b.idx);
  const m = new THREE.Mesh(g, material);
  m.castShadow = cast; m.receiveShadow = receive;
  return m;
}

// Ground layers are painted in order before anything else, so they never flicker.
function ground(scene, campus) {
  const speck = canvasTexture(256, 256, (g) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
    const rnd = (n) => { const v = Math.sin(n * 127.1) * 43758.5; return (v - Math.floor(v)) * 250; };
    for (let i = 0; i < 1100; i++) {
      g.fillStyle = i % 2 ? 'rgba(40,70,20,.06)' : 'rgba(255,255,190,.14)';
      const r = 2 + (i % 4); g.fillRect(rnd(i), rnd(i + 5000), r, r);
    }
  });
  speck.wrapS = speck.wrapT = THREE.RepeatWrapping;
  const layer = (b, color, order, map) => {
    const m = toMesh(b, lambert({ color, map: map ?? null, depthTest: false, depthWrite: false }));
    m.renderOrder = order; scene.add(m);
  };
  const base = bucket();
  addFlat(base, [[[-2200, -2200], [2200, -2200], [2200, 2200], [-2200, 2200]]], 0, true);
  layer(base, COLORS.grass, -20, speck);
  ['wood', 'pitch', 'plaza', 'parking', 'road', 'path', 'water'].forEach((name, i) => {
    const b = bucket();
    for (const rings of campus.ground[name]) addFlat(b, rings, 0, true);
    layer(b, COLORS[name], -19 + i, name === 'wood' ? speck : null);
  });
  const d = bucket();
  for (const [x0, y0, x1, y1] of campus.dashes) {
    const l = Math.hypot(x1 - x0, y1 - y0), nx = (-(y1 - y0) / l) * 0.08, ny = ((x1 - x0) / l) * 0.08;
    addFlat(d, [[[x0 - nx, y0 - ny], [x1 - nx, y1 - ny], [x1 + nx, y1 + ny], [x0 + nx, y0 + ny]]], 0, true);
  }
  layer(d, '#f3efe2', -10);

  // Tiled floor under the covered walkways, slightly lit so it stays warm in the shade.
  const tiles = canvasTexture(256, 256, (g) => {
    g.fillStyle = '#ead9bd'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#cf8f6c'; g.fillRect(0, 0, 256, 30); g.fillRect(0, 0, 30, 256);
    g.fillStyle = '#b9694b'; g.fillRect(0, 0, 30, 30);
    g.strokeStyle = 'rgba(110,70,40,.2)'; g.lineWidth = 2;
    for (let i = 30; i < 256; i += 56.5) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); }
  });
  tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping;
  const f = bucket();
  for (const b of campus.openBuildings) addFlat(f, b.rings, 0, true);
  const floor = toMesh(f, lambert({ map: tiles, emissive: '#ffffff', emissiveMap: tiles, emissiveIntensity: 0.14, depthTest: false, depthWrite: false }));
  floor.renderOrder = -9; scene.add(floor);
}

// One storey of wall, 4 m wide. Building colours tint it.
function wallTexture(style) {
  const t = canvasTexture(256, 256, (g) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256);
    const pane = (x, y, w, h, top = '#6f93a6', bottom = '#3c5566') => {
      const f = g.createLinearGradient(0, y, 0, y + h);
      f.addColorStop(0, top); f.addColorStop(1, bottom);
      g.fillStyle = f; g.fillRect(x, y, w, h);
    };
    if (style === 'glass') {
      pane(0, 14, 256, 226, '#8fc4dc', '#47809c');
      g.fillStyle = '#e9eef0';
      for (const x of [0, 64, 128, 192]) g.fillRect(x, 0, 5, 256);
      g.fillRect(0, 120, 256, 4);
    } else if (style === 'hall') {
      for (const x of [26, 146]) { pane(x, 62, 84, 112); g.fillStyle = '#fff'; g.fillRect(x + 39, 62, 6, 112); }
      g.fillStyle = 'rgba(60,50,40,.22)'; g.fillRect(0, 0, 256, 9);
      g.fillStyle = 'rgba(60,50,40,.28)'; g.fillRect(20, 174, 96, 7); g.fillRect(140, 174, 96, 7);
    } else if (style === 'timber') {
      pane(0, 50, 256, 130, '#7d8f86', '#40524c');
      g.fillStyle = '#ffffff'; for (let x = 0; x < 256; x += 32) g.fillRect(x, 0, 11, 256);
      g.fillStyle = 'rgba(70,35,10,.25)'; g.fillRect(0, 184, 256, 8);
    } else {
      pane(0, 66, 256, 112);
      g.fillStyle = '#e4e6e6'; for (const x of [0, 85, 170]) g.fillRect(x, 66, 5, 112);
      g.fillStyle = 'rgba(30,40,50,.35)'; g.fillRect(0, 60, 256, 14);
      g.fillStyle = 'rgba(30,40,50,.16)'; g.fillRect(0, 178, 256, 8); g.fillRect(0, 222, 256, 3);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

const TINTS = {
  slab: ['#f4f1ea', '#ecebe6', '#f1ece0', '#e8ebec'], hall: ['#f3dfc4', '#e9c9a8', '#dfe5d6', '#f0d9b5'],
  glass: ['#f3f7f8'], timber: ['#d9a468'], grass: ['#dfe3df'], heritage: ['#f3e6d2'],
};
const ROOFS = { slab: '#c3c5c2', hall: '#b8694c', glass: '#a9b7bd', timber: '#cdb08a', grass: '#79ad4d', heritage: '#a5472f' };

function buildings(scene, campus) {
  const walls = {}, tops = bucket(), under = bucket();
  campus.buildings.forEach((b, n) => {
    const { style } = b, low = b.open ? CEILING : 0;
    const tint = new THREE.Color(TINTS[style][n % TINTS[style].length]);
    const storeys = b.open ? Math.max(1, b.floors - 1) : b.floors;
    const top = low + storeys * FLOOR;
    const height = style === 'grass' ? rampedRoof(b.rings[0]) : top;
    const parapet = style === 'grass' || style === 'heritage' ? 0 : 0.9;
    const w = (walls[style === 'grass' ? 'glass' : style === 'heritage' ? 'hall' : style] ??= bucket());
    for (const r of b.rings) {
      r.forEach((p, i) => {
        const q = r[(i + 1) % r.length], dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy);
        if (len < 0.05) return;
        const u = len < 2.5 ? len / 4 : Math.max(1, Math.round(len / 4)), k = w.pos.length / 3;
        for (const [c, uu] of [[p, 0], [q, u]]) {
          const h = (typeof height === 'function' ? height(c[0], c[1]) : height) + parapet;
          w.pos.push(c[0], low, -c[1], c[0], h, -c[1]);
          w.uv.push(uu, 0, uu, (h - low) / FLOOR);
          for (let s = 0; s < 2; s++) { w.nor.push(dy / len, 0, dx / len); w.col.push(tint.r, tint.g, tint.b); }
        }
        w.idx.push(k, k + 2, k + 1, k + 2, k + 3, k + 1);
      });
    }
    addFlat(tops, b.rings, height, true, new THREE.Color(ROOFS[style]));
    if (b.open) addFlat(under, b.rings, CEILING, false);
  });
  for (const [style, b] of Object.entries(walls)) {
    scene.add(toMesh(b, lambert({ map: wallTexture(style), vertexColors: true, side: THREE.DoubleSide }), { cast: true }));
  }
  scene.add(toMesh(tops, lambert({ vertexColors: true }), { cast: true }));

  // Lit ceiling panels, so the covered walkways feel bright rather than gloomy.
  const lights = canvasTexture(128, 128, (g) => {
    g.fillStyle = '#d6d3cb'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#c6c3bb'; g.fillRect(0, 0, 128, 2); g.fillRect(0, 0, 2, 128);
    g.fillStyle = '#fffbea'; g.fillRect(24, 58, 80, 12);
  });
  lights.wrapS = lights.wrapT = THREE.RepeatWrapping;
  scene.add(toMesh(under, new THREE.MeshBasicMaterial({ map: lights }), { cast: true, receive: false }));

  instances(scene, new THREE.CylinderGeometry(0.42, 0.42, CEILING, 12), lambert({ color: '#f6efe0', emissive: '#f6efe0', emissiveIntensity: 0.2 }), campus.pillars,
    ([x, y]) => { dummy.position.set(x, CEILING / 2, -y); });
  instances(scene, new THREE.CylinderGeometry(0.46, 0.46, 1.1, 12), lambert({ color: '#b9694b', emissive: '#b9694b', emissiveIntensity: 0.2 }), campus.pillars,
    ([x, y]) => { dummy.position.set(x, 0.55, -y); });
  instances(scene, new THREE.BoxGeometry(7.6, 0.12, 5), lambert({ color: '#2c3f66' }), campus.panels,
    ([x, y, a, floors]) => { dummy.position.set(x, floors * FLOOR + 1.5, -y); dummy.rotation.set(0.12, a, 0, 'YXZ'); });
}

function instances(scene, geometry, material, list, place) {
  const m = new THREE.InstancedMesh(geometry, material, list.length);
  list.forEach((item, i) => {
    dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
    place(item, i); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
  });
  m.castShadow = m.receiveShadow = true;
  m.computeBoundingSphere();
  scene.add(m);
  return m;
}

// The art school's roof is a lawn that rises from the ground and comes back down.
function rampedRoof(ring) {
  const xs = ring.map((p) => p[0] + p[1]), lo = Math.min(...xs), hi = Math.max(...xs);
  return (x, y) => 3 + 13 * Math.sin((Math.PI * (x + y - lo)) / (hi - lo));
}

// ---- The Hive: stacks of round concrete rooms ------------------------------
function hive(scene, { x, y, towers }) {
  const panels = [], glass = [], legs = [];
  towers.forEach(([tx, ty, r], t) => {
    legs.push([tx, ty, r - 1.2]);
    const floors = 6 + (t * 5) % 3;
    for (let f = 0; f < floors; f++) {
      const s = r * (0.86 + 0.045 * f), a = t * 1.7 + f * 2.1;
      const px = tx + Math.cos(a) * 0.45, py = ty + Math.sin(a) * 0.45, h = CEILING + f * FLOOR;
      panels.push([px, py, s, h]); glass.push([px, py, s * 0.9, h]);
    }
  });
  const round = (material, list, geo, place) => instances(scene, geo, material, list, place);
  const drum = new THREE.LatheGeometry([[0, 0], [0.86, 0], [0.95, 0.08], [1, 0.45], [1.03, 0.9], [1.0, 1], [0, 1]].map(([a, b]) => new THREE.Vector2(a, b)), 26);
  const ribs = canvasTexture(8, 64, (g) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 8, 64);
    for (let i = 0; i < 64; i += 8) { g.fillStyle = 'rgba(80,50,30,.22)'; g.fillRect(0, i, 8, 3); }
  });
  round(lambert({ color: '#c9ab8c', map: ribs, side: THREE.DoubleSide }), panels, drum, ([a, b, s, h]) => { dummy.position.set(a, h, -b); dummy.scale.set(s, 2.45, s); });
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 26);
  round(lambert({ color: '#41606c' }), glass, cyl, ([a, b, s, h]) => { dummy.position.set(a, h + FLOOR / 2, -b); dummy.scale.set(s, FLOOR, s); });
  round(lambert({ color: '#a58a70' }), legs, cyl, ([a, b, s]) => { dummy.position.set(a, CEILING / 2, -b); dummy.scale.set(s, CEILING, s); });

  // Tables and planters in the atrium.
  const spots = [[-7, 3], [-3, -7], [6, 6], [8, -3]].map(([a, b]) => [x + a, y + b]);
  tables(scene, spots);
}

export function tables(scene, spots) {
  instances(scene, new THREE.CylinderGeometry(0.75, 0.75, 0.07, 16), lambert({ color: '#f7f3ea' }), spots, ([a, b]) => dummy.position.set(a, 0.74, -b));
  instances(scene, new THREE.CylinderGeometry(0.06, 0.25, 0.72, 8), lambert({ color: '#5c6166' }), spots, ([a, b]) => dummy.position.set(a, 0.36, -b));
  const seats = spots.flatMap(([a, b]) => [0, 1, 2, 3].map((i) => [a + Math.cos(i * 1.57 + 0.7) * 1.2, b + Math.sin(i * 1.57 + 0.7) * 1.2]));
  instances(scene, new THREE.CylinderGeometry(0.22, 0.17, 0.45, 10), lambert({ color: '#d8322a' }), seats, ([a, b]) => dummy.position.set(a, 0.225, -b));
}

// ---- Trees -------------------------------------------------------------------
function trees(scene, list) {
  const blob = (parts) => {                 // several squashed spheres joined into one shape
    const b = { pos: [], nor: [] };
    for (const [px, py, pz, sx, sy] of parts) {
      const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.09 * Math.sin(x * 9 + y * 7 + z * 11);
        b.pos.push(px + x * sx * k, py + y * sy * k, pz + z * sx * k);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    g.computeVertexNormals();
    return g;
  };
  const palm = () => {
    const pos = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), at = (r, y, w) => [c * r - s * w, y, s * r + c * w];
      const A = at(0, 7, 0), B = at(1.7, 7.7, 0.45), C = at(1.7, 7.7, -0.45), D = at(3.4, 6.2, 0);
      pos.push(...A, ...B, ...C, ...B, ...D, ...C);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    return g;
  };
  const kinds = [
    { crown: blob([[0, 6.6, 0, 2.7, 2.3], [1.5, 5.6, 0.9, 1.9, 1.6], [-1.4, 5.8, -0.9, 2, 1.7]]), trunk: 5.2, thick: 0.24, greens: ['#5d9a3c', '#6fa845', '#4f8a3a'] },
    { crown: blob([[0, 8, 0, 3.9, 1.6], [2.8, 7.4, 1.2, 2.6, 1.2], [-2.7, 7.6, -1, 2.7, 1.2], [0.3, 7.3, -2.8, 2.3, 1.1]]), trunk: 7, thick: 0.34, greens: ['#4c8636', '#5a9140', '#417a34'] },
    { crown: palm(), trunk: 7, thick: 0.16, greens: ['#7fae3f', '#6d9f3b'], flat: true },
  ];
  // Split into 160 m squares, so trees behind you cost nothing to draw.
  const groups = new Map();
  for (const t of list) {
    const k = `${Math.floor(t[0] / 160)},${Math.floor(t[1] / 160)},${t[3]}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(t);
  }
  const bark = lambert({ color: '#7d6248' }), color = new THREE.Color();
  const mats = kinds.map((k) => lambert({ side: k.flat ? THREE.DoubleSide : THREE.FrontSide }));
  const trunks = kinds.map((k) => new THREE.CylinderGeometry(k.thick * 0.7, k.thick, k.trunk, 6).translate(0, k.trunk / 2, 0));
  for (const g of groups.values()) {
    const kind = g[0][3], k = kinds[kind];
    const put = ([x, y, s]) => { dummy.position.set(x, 0, -y); dummy.scale.setScalar(s); dummy.rotation.y = x * 3.1 + y; };
    const crown = instances(scene, k.crown, mats[kind], g, put);
    g.forEach((t, i) => crown.setColorAt(i, color.set(k.greens[Math.abs(Math.round(t[0] + t[1])) % k.greens.length])));
    instances(scene, trunks[kind], bark, g, put);
  }
}

// ---- Food stalls and signposts -------------------------------------------------
function stalls(scene, campus) {
  const spots = [];
  for (const s of campus.stalls) {
    const g = new THREE.Group();
    const box = (w, h, d, y, z, color) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lambert({ color }));
      m.position.set(0, y, z); m.castShadow = m.receiveShadow = true; g.add(m);
    };
    box(s.w, 3.6, s.d - 0.8, 1.8, -0.4, '#f6f1e6');
    box(s.w - 0.4, 1.05, 0.7, 0.52, s.d / 2 - 0.4, '#b98a5c');
    box(s.w - 0.8, 1.35, 0.1, 1.9, s.d / 2 - 0.78, '#4b4038');
    box(s.w, 0.12, 1.5, 2.75, s.d / 2 - 0.2, s.color);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(s.w, 0.95), new THREE.MeshBasicMaterial({
      map: canvasTexture(1024, 108, (c) => {
        c.fillStyle = s.color; c.fillRect(0, 0, 1024, 108);
        c.fillStyle = '#fff'; c.font = '700 74px Overpass, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s.label, 512, 58);
      }),
    }));
    sign.position.set(0, 3.25, s.d / 2 - 0.72); g.add(sign);
    g.position.set(s.x, 0, -s.y); g.rotation.y = (-s.rot * Math.PI) / 180;
    // rot 0 faces south on the map
    scene.add(g);
    const a = (-s.rot * Math.PI) / 180, fx = Math.sin(a), fy = -Math.cos(a);
    for (const side of [-2.2, 2.2]) spots.push([s.x + fx * 6 + fy * side, s.y + fy * 6 - fx * side]);
  }
  tables(scene, spots);
}

const KIND_COLORS = { Eat: '#d8322a', Study: '#1d3f9b', Learn: '#1d3f9b', Visit: '#1f6f5c', Help: '#8a5a00' };

function signpost(p) {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.1, 8), lambert({ color: '#4c5257' }));
  post.position.y = 1.55; post.castShadow = true;
  let w = 0;
  const map = canvasTexture(1024, 128, (c) => {
    c.font = '700 62px Overpass, Arial, sans-serif';
    w = Math.min(1024, c.measureText(p.name).width + 80);
    c.fillStyle = KIND_COLORS[p.kind]; c.beginPath(); c.roundRect(0, 0, w, 128, 22); c.fill();
    c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(p.name, 40, 69, 944);
  });
  map.repeat.x = w / 1024;
  const board = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, alphaTest: 0.4 }));
  board.scale.set((w / 128) * 0.72, 0.72, 1); board.position.y = 3.25;
  g.add(post, board);
  g.position.set(p.x + 1.6, 0, -(p.y + 1.6));
  return g;
}
