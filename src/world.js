// Builds everything you see that does not move: the hill, buildings, trees and signs.
import * as THREE from '../vendor/three.module.min.js';
import { insideRings } from './campus.js';
import { cutIntoTiles } from './tiles.js';
import { PHONE } from './config.js';
import { halls, hallLook } from './halls.js';
import { face, PATTERNS, facadeParts } from './facades.js';
import { landmarks, sportsGround } from './landmarks.js';
import { details, flatWalk } from './details.js';
import { dress, fadeNear, skyDome, seeThrough, nearest, tick, SUN, HAZE, toned } from './looks.js';

export const FLOOR = 3.8;       // height of one storey

const COLORS = {
  grass: '#5b7a3d', wood: '#3a5127', pitch: '#33694a', water: '#3c6a70',
  plaza: '#c0b5a6', flag: '#a5a5a1', yellow: '#e0b53c', parking: '#8a8d90', swim: '#4aa3cc', motorway: '#7f8182', works: '#b8a184', path: '#b5a08f', redpave: '#a5695f', pavers: '#8f8c8a', pavement: '#a9a9a2', cycle: '#3f8fd6', road: '#74787b', dirt: '#b98f69', bands: '#ffffff',
};
const BRICKS = ['path', 'plaza', 'flag', 'redpave', 'pavers'];
// look: how the surface is weathered, see looks.js
const lambert = (o, look = 'thing', rise) => dress(new THREE.MeshLambertMaterial(o), look, rise);
const dummy = new THREE.Object3D();
const BLOCK = new THREE.BoxGeometry(1, 1, 1);

// pause: called between the slow parts, so the loading bar can move.
export async function buildWorld(scene, campus, pause = async () => {}) {
  scene.fog = new THREE.Fog(toned(HAZE), 170, 780);
  scene.add(skyDome(), new THREE.HemisphereLight('#d6e5f5', '#b0a78c', 2.05));
  const sun = new THREE.DirectionalLight('#ffe8c2', 3.5);
  sun.castShadow = true;
  const detail = PHONE ? 1024 : 2048;
  sun.shadow.mapSize.set(detail, detail);
  Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 10, far: 720 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.07;
  scene.add(sun, sun.target);

  land = (x, y) => campus.land(x, y);
  const kit = new Kit(scene);
  artSchoolYard(campus, kit);
  await ground(scene, campus, pause);
  floors(scene, campus, kit);
  buildings(scene, campus, kit);
  await pause(0.75);
  northSpine(scene, campus, kit);
  const hip = (b, z, rise, color = '#8f5c4d') => { const g = bucket(); hipRoof(g, b, z, rise, 0.9); g.nor = []; scene.add(toMesh(g, lambert({ color, map: tiles, side: THREE.DoubleSide }, 'wall'), { cast: true })); };
  halls(campus, { scene, kit, lambert, canvasTexture, CYL, LEAF, hip });
  landmarks(campus, { box, scene, kit, toMesh, bucket, addFlat, lambert, canvasTexture, wallTexture, bush, CYL, BLOCK, LEAF, hip });
  details(campus, { scene, kit, bush, canvasTexture, CYL, LEAF });
  linkway(campus, kit);
  coveredWalks(scene, campus, kit);
  carParks(campus, kit);
  hive(scene, campus.hive, kit);
  railway(campus, kit);
  const forest = trees(scene, campus), blades = tufts(scene, campus);
  shops(scene, campus);
  for (const p of campus.places) scene.add(signpost(p, campus));
  const SEATS = { g: '#5d6468', l: '#8ccf2e', y: '#efb63a', b: '#3f7fc4', p: '#e0356f' };
  for (const [x, y, z, seat, turn] of campus.tables) table(kit, x, y, z, SEATS[seat], turn);
  await pause(0.9);
  kit.build();
  cutIntoTiles(scene);

  return {
    // Trees between the camera and the player fade out, so leaves never fill the screen.
    leaves: seeThrough,
    // The same for people and signs right in front of the camera.
    nearest,
    // Clouds and water move with the clock.
    tick,
    // The sun's shadow only covers the area around the player, so it moves with them.
    // high: 0 on the ground, 1 far above the roofs, where the haze lifts and shadows reach further.
    follow(x, y, z, high = 0) {
      scene.fog.near = 170 + high * 330; scene.fog.far = 780 + high * 720;
      forest(x, y, scene.fog.far - 20); blades(x, y, high);
      const wide = 80 + Math.round(high * 12) * 10, cam = sun.shadow.camera;
      if (cam.right !== wide) { cam.left = cam.bottom = -wide; cam.right = cam.top = wide; cam.updateProjectionMatrix(); }
      const s = ((wide * 2) / detail) * 8, sx = Math.round(x / s) * s, sz = Math.round(-y / s) * s, sy = Math.round(z);
      sun.target.position.set(sx, sy, sz);
      sun.position.copy(SUN).multiplyScalar(360).add(sun.target.position);
    },
  };
}

// Collects simple shapes by colour and draws each group in one go.
class Kit {
  constructor(scene) { this.scene = scene; this.groups = new Map(); }
  add(geo, color, x, y, h, sx, sy, sz, turn = 0, rx = 0, rz = 0, extra = {}) {
    const key = `${geo.uuid}${color}${JSON.stringify(extra)}`;
    if (!this.groups.has(key)) this.groups.set(key, { geo, color, extra, list: [] });
    dummy.position.set(x, h, -y); dummy.scale.set(sx, sy, sz); dummy.rotation.set(rx, turn, rz, 'YXZ'); dummy.updateMatrix();
    this.groups.get(key).list.push(dummy.matrix.clone());
  }
  // A box standing on height h. turn is anticlockwise on the map.
  box(color, x, y, h, w, d, tall, turn = 0, extra) { this.add(BLOCK, color, x, y, h + tall / 2, w, tall, d, turn, 0, 0, extra); }
  // A bar between two points in space.
  bar(color, a, b, thick, extra, deep = thick) {
    const p = new THREE.Vector3(a[0], a[2], -a[1]), q = new THREE.Vector3(b[0], b[2], -b[1]), l = p.distanceTo(q);
    const key = `bar${color}${JSON.stringify(extra ?? {})}`;
    if (!this.groups.has(key)) this.groups.set(key, { geo: BLOCK, color, extra: extra ?? {}, list: [] });
    dummy.position.copy(p).add(q).multiplyScalar(0.5); dummy.scale.set(thick, deep, l); dummy.rotation.set(0, 0, 0); dummy.lookAt(q); dummy.updateMatrix();
    this.groups.get(key).list.push(dummy.matrix.clone());
  }
  build() {
    // Small groups of the same shape are drawn together, each piece with its own colour. That saves many separate drawings.
    const large = [], small = new Map();
    for (const g of this.groups.values()) {
      const size = g.list.length * (g.geo.index ?? g.geo.attributes.position).count;
      if (size > 9000 || g.geo === LEAF) { large.push(g); continue; }
      const key = `${g.geo.uuid}${JSON.stringify(g.extra)}`;
      if (!small.has(key)) small.set(key, { ...g, color: '#ffffff', list: [], tints: [] });
      const to = small.get(key); to.list.push(...g.list); for (const _ of g.list) to.tints.push(g.color);
    }
    const tint = new THREE.Color();
    for (const { geo, color, extra, list, tints } of [...large, ...small.values()]) {
      const m = new THREE.InstancedMesh(geo, lambert({ color, ...extra }, geo === LEAF ? 'leaf' : 'thing'), list.length);
      list.forEach((x, i) => { m.setMatrixAt(i, x); if (tints) m.setColorAt(i, tint.set(tints[i])); });
      m.castShadow = !extra.transparent; m.receiveShadow = true; m.computeBoundingSphere(); m.userData.tree = geo === LEAF; this.scene.add(m);
    }
  }
}

function canvasTexture(w, h, draw, repeat = false) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const noise = (n) => { const v = Math.sin(n * 127.1) * 43758.5; return v - Math.floor(v); };

// ---- Flat shapes and walls -------------------------------------------------
const bucket = () => ({ pos: [], nor: [], uv: [], col: [], idx: [], rise: [] });
let land = () => 0;             // height of the hill, set when building starts
function toMesh(b, material, { cast = false, receive = true } = {}) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
  if (b.col.length) g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
  if (b.rise?.length) g.setAttribute('rise', new THREE.Float32BufferAttribute(b.rise, 1));       // metres above the ground
  g.setIndex(b.idx);
  if (b.nor.length) g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3)); else g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.castShadow = cast; m.receiveShadow = receive;
  return m;
}
function triangles(rings) {
  const v = rings.map((r) => r.map(([x, y]) => new THREE.Vector2(x, y))), pts = v.flat();
  const tris = THREE.ShapeUtils.triangulateShape(v[0], v.slice(1)).map(([a, b, c]) =>
    ((pts[b].x - pts[a].x) * (pts[c].y - pts[a].y) - (pts[b].y - pts[a].y) * (pts[c].x - pts[a].x) > 0 ? [a, b, c] : [a, c, b]));
  return { pts, tris };
}
function addFlat(out, rings, height, up, color, scale = 4) {
  const { pts, tris } = triangles(rings), base = out.pos.length / 3;
  for (const p of pts) {
    out.pos.push(p.x, typeof height === 'function' ? height(p.x, p.y) : height, -p.y);
    out.nor.push(0, up ? 1 : -1, 0); out.uv.push(p.x / scale, p.y / scale);
    if (color) out.col.push(color.r, color.g, color.b);
  }
  for (const [a, b, c] of tris) out.idx.push(base + a, base + (up ? b : c), base + (up ? c : b));
}
// The same for curved roofs: big triangles are halved until they follow the curve.
const LONG = 5;
const halve = (r) => r.flatMap((p, i) => {
  const cut = (a, b) => (Math.hypot(b[0] - a[0], b[1] - a[1]) > LONG ? [...cut(a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]), ...cut([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b)] : [a]);
  return cut(p, r[(i + 1) % r.length]);
});
function addCurved(out, rings, height) {
  const { pts, tris } = triangles(rings), e = 0.5;
  const put = (t) => {
    const l = t.map((p, i) => Math.hypot(t[(i + 1) % 3][0] - p[0], t[(i + 1) % 3][1] - p[1])), i = l.indexOf(Math.max(...l));
    if (l[i] > LONG) { const a = t[i], b = t[(i + 1) % 3], c = t[(i + 2) % 3], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; put([a, m, c]); put([m, b, c]); return; }
    const k = out.pos.length / 3;
    for (const [x, y] of t) {
      const n = new THREE.Vector3(height(x - e, y) - height(x + e, y), 2 * e, height(x, y + e) - height(x, y - e)).normalize();
      out.pos.push(x, height(x, y), -y); out.nor.push(n.x, n.y, n.z); out.uv.push(x / 8, y / 8);
    }
    out.idx.push(k, k + 1, k + 2);
  };
  for (const t of tris) put(t.map((i) => [pts[i].x, pts[i].y]));
}
// Upright walls round an outline. low and high are heights or functions of position.
// doors: tells where someone walks through the wall, and at what height, so that an opening is left there.
function addWalls(out, rings, low, high, tint, { bay = 4, storey = FLOOR, from = null, doors = null, other = null } = {}) {
  const home = out;
  const at = (h, p) => (typeof h === 'function' ? h(p[0], p[1]) : h);
  for (const r of rings) r.forEach((p, i) => {
    const q = r[(i + 1) % r.length], dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy);
    if (len < 0.05) return;
    const go = other?.(p, q, len, r), paint = go?.tint ?? tint; out = go?.to ?? home;
    const u = len < 2.5 ? len / bay : Math.max(1, Math.round(len / bay)), along = (t) => [p[0] + dx * t, p[1] + dy * t];
    const panel = (t0, t1, low, high) => {
      const k = out.pos.length / 3;
      for (const [c, uu] of [[along(t0), u * t0], [along(t1), u * t1]]) {
        const l = at(low, c), h = at(high, c), zero = from ?? at(top, c), foot = land(c[0], c[1]);       // storeys line up with the roof
        out.rise.push(l - foot, h - foot);
        out.pos.push(c[0], l, -c[1], c[0], h, -c[1]);
        out.uv.push(uu, (l - zero) / storey, uu, (h - zero) / storey);
        for (let s = 0; s < 2; s++) { out.nor.push(dy / len, 0, dx / len); out.col.push(paint.r, paint.g, paint.b); }
      }
      out.idx.push(k, k + 2, k + 1, k + 2, k + 3, k + 1);
    };
    const top = high, gaps = doors ? openings(along, len, dx / len, dy / len, (c) => at(low, c), (c) => at(high, c), doors) : [];
    let t = 0;
    for (const [t0, t1, sill] of gaps) {
      if (t0 > t) panel(t, t0, low, high);
      panel(t0, t1, low, sill); panel(t0, t1, sill + DOOR, high); t = t1;
    }
    if (t < 1) panel(t, 1, low, high);
  });
}

const DOOR = 3;                               // how high an opening in a wall is
// The parts of a wall that people walk through: [from, to, height of the floor], with 0 and 1 as the ends of the wall.
function openings(along, len, ux, uy, low, high, campus) {
  const n = Math.ceil(len / 0.5), found = [];
  const levels = (x, y) => [campus.land(x, y), ...campus.floorsAt(x, y).map((f) => campus.heightOn(f, x, y))].filter((h) => campus.costAt(x, y, h) && Math.abs(campus.height(x, y, h) - h) < 0.3);
  for (let i = 0; i < n; i++) {
    const c = along((i + 0.5) / n), a = [c[0] - uy * 0.8, c[1] + ux * 0.8], b = [c[0] + uy * 0.8, c[1] - ux * 0.8], there = levels(...b);
    const h = levels(...a).find((h) => h > low(c) + 0.2 && h < high(c) - 2 && there.some((g) => Math.abs(g - h) < 0.9)), last = found.at(-1);
    if (h === undefined) continue;
    if (last && last[1] === i / n && Math.abs(last[2] - h) < 0.9) { last[1] = (i + 1) / n; last[2] = Math.min(last[2], h); } else found.push([i / n, (i + 1) / n, h]);
  }
  return found.filter(([a, b]) => (b - a) * len > 0.9);
}

// ---- The hill ----------------------------------------------------------------
async function ground(scene, campus, pause) {
  const t = campus.terrain, z = (i, j) => t.cm[j * t.nx + i] / 100;
  const speck = canvasTexture(256, 256, (g) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1100; i++) {
      g.fillStyle = i % 2 ? 'rgba(40,70,20,.08)' : 'rgba(255,255,190,.16)';
      const r = 2 + (i % 4); g.fillRect(noise(i) * 250, noise(i + 5000) * 250, r, r);
    }
  }, true);
  const beyond = [], b = bucket(), xs = [t.x - 1700, t.x - 250, ...Array.from({ length: t.nx }, (_, i) => t.x + i * t.step), t.x + (t.nx - 1) * t.step + 250, t.x + (t.nx - 1) * t.step + 1700];
  const ys = [t.y - 1700, t.y - 250, ...Array.from({ length: t.ny }, (_, j) => t.y + j * t.step), t.y + (t.ny - 1) * t.step + 250, t.y + (t.ny - 1) * t.step + 1700];
  const c = (v, n) => Math.max(0, Math.min(n - 1, v - 2));
  ys.forEach((y, j) => xs.forEach((x, i) => {
    const far = i < 1 || j < 1 || i > xs.length - 2 || j > ys.length - 2;
    b.pos.push(x, far ? -20 : z(c(i, t.nx), c(j, t.ny)), -y); b.uv.push(x / 8, y / 8);
    if (i && j) { const n = xs.length, d = j * n + i, l = d - 1, dn = d - n, dl = dn - 1; (i < 3 || j < 3 || i > xs.length - 3 || j > ys.length - 3 ? beyond : b.idx).push(dl, dn, l, dn, d, l); }
  }));
  scene.add(toMesh(b, lambert({ color: COLORS.grass, map: speck }, 'grass')));
  scene.add(toMesh({ ...b, idx: beyond }, lambert({ color: COLORS.wood, map: speck }, 'grass')));      // forest colour beyond the map

  // Roads, paths and so on are cut along the same triangles as the hill, so they lie exactly on it.
  const drape = (shapes, color, order, map, scale = 8, look = 'paving') => {
    const out = { pos: [], uv: [], idx: [], nor: [], col: [] };
    for (const rings of shapes) {
      const { pts, tris } = triangles(rings);
      for (const tri of tris) {
        const p = tri.map((k) => [pts[k].x, pts[k].y]);
        const [x0, x1] = [0, 1].map((m) => Math.floor((Math[m ? 'max' : 'min'](...p.map((q) => q[0])) - t.x) / t.step));
        const [y0, y1] = [0, 1].map((m) => Math.floor((Math[m ? 'max' : 'min'](...p.map((q) => q[1])) - t.y) / t.step));
        for (let j = Math.max(0, y0); j <= Math.min(t.ny - 2, y1); j++) {
         // Long thin triangles touch only a few squares of each row, so first find where the triangle runs in this row.
         const Y = t.y + j * t.step, S = t.step; let from = Infinity, to = -Infinity;
         for (let k = 0; k < 3; k++) {
           const [ax, ay] = p[k], [bx, by] = p[(k + 1) % 3], low = Math.max(Y, Math.min(ay, by)), high = Math.min(Y + S, Math.max(ay, by));
           if (low > high) continue;
           for (const y of [low, high]) { const x = ay === by ? [ax, bx] : [ax + ((bx - ax) * (y - ay)) / (by - ay)]; from = Math.min(from, ...x); to = Math.max(to, ...x); }
         }
         for (let i = Math.max(0, x0, Math.floor((from - t.x) / S - 1e-6)); i <= Math.min(t.nx - 2, x1, Math.floor((to - t.x) / S + 1e-6)); i++) {
          const X = t.x + i * t.step;
          // Most need no cutting: small shapes that lie within one half of a square, and squares in the middle of big ones.
          let whole = -1;
          const [a, b, c] = p.map(([x, y]) => [(x - X) / S, (y - Y) / S]);
          if (Math.min(a[0], b[0], c[0], a[1], b[1], c[1]) >= 0 && Math.max(a[0], b[0], c[0], a[1], b[1], c[1]) <= 1) {
            const sums = [a[0] + a[1], b[0] + b[1], c[0] + c[1]];
            if (Math.max(...sums) <= 1) whole = 0; else if (Math.min(...sums) >= 1) whole = 1;
          }
          const covers = (x, y) => [[a, b], [b, c], [c, a]].every(([q, r]) => (r[0] - q[0]) * (y - q[1]) - (r[1] - q[1]) * (x - q[0]) >= 0);
          const full = whole < 0 && covers(0, 0) && covers(1, 0) && covers(0, 1) && covers(1, 1);
          for (const half of [0, 1]) {
            if (whole === 1 - half) continue;
            let poly = full ? (half ? [[X + S, Y], [X + S, Y + S], [X, Y + S]] : [[X, Y], [X + S, Y], [X, Y + S]]) : p;
            const edges = half ? [[X + S, Y, X + S, Y + S], [X + S, Y + S, X, Y + S], [X, Y + S, X + S, Y]] : [[X, Y, X + S, Y], [X + S, Y, X, Y + S], [X, Y + S, X, Y]];
            if (!full && whole < 0) for (const [ax, ay, bx, by] of edges) {
              const side = (q) => (bx - ax) * (q[1] - ay) - (by - ay) * (q[0] - ax), next = [];
              poly.forEach((q, k) => {
                const r = poly[(k + 1) % poly.length], a = side(q), d = side(r);
                if (a >= 0) next.push(q);
                if ((a > 0 && d < 0) || (a < 0 && d > 0)) { const m = a / (a - d); next.push([q[0] + (r[0] - q[0]) * m, q[1] + (r[1] - q[1]) * m]); }
              });
              poly = next; if (poly.length < 3) break;
            }
            if (poly.length < 3) continue;
            const A = z(i, j), B = z(i + 1, j), C = z(i, j + 1), D = z(i + 1, j + 1), base = out.pos.length / 3;
            for (const [x, y] of poly) {
              const u = (x - X) / S, v = (y - Y) / S;
              out.pos.push(x, half ? D + (C - D) * (1 - u) + (B - D) * (1 - v) : A + (B - A) * u + (C - A) * v, -y);
              out.uv.push(x / scale, y / scale);
            }
            const nx = half ? C - D : A - B, ny = half ? B - D : A - C, l = Math.hypot(nx, S, ny);
            for (let k = 0; k < poly.length; k++) out.nor.push(nx / l, S / l, -ny / l);
            for (let k = 1; k < poly.length - 1; k++) out.idx.push(base, base + k, base + k + 1);
          }
         }
        }
      }
    }
    if (!out.idx.length) return;
    const m = toMesh(out, lambert({ color, map: map ?? null, polygonOffset: true, polygonOffsetFactor: -order * 0.5, polygonOffsetUnits: -order * 4 }, look));
    m.renderOrder = -20 + order; scene.add(m);
  };
  const kerbs = [];                         // pale kerbstones along every road
  for (const rings of [...campus.ground.road, ...campus.ground.motorway]) for (const r of rings) r.forEach((p, i) => {
    const q = r[(i + 1) % r.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (l < 0.05) return;
    const nx = (-(q[1] - p[1]) / l) * 0.13, ny = ((q[0] - p[0]) / l) * 0.13;
    kerbs.push([[[p[0] - nx, p[1] - ny], [q[0] - nx, q[1] - ny], [q[0] + nx, q[1] + ny], [p[0] + nx, p[1] + ny]]]);
  });
  drape(kerbs, '#c9c6bb', 12);
  crossings(campus, drape);
  const brick = brickTexture('#ffffff', '#d9cfc8', 'rgba(90,50,30,.28)');
  for (const [i, name] of ['wood', 'dirt', 'works', 'pitch', 'plaza', 'flag', 'parking', 'road', 'motorway', 'redpave', 'pavers', 'yellow', 'pavement', 'path', 'cycle', 'water', 'swim'].entries()) {
    await pause(0.05 + i * 0.05);
    drape(campus.ground[name], COLORS[name], i + 1, name === 'wood' ? speck : BRICKS.includes(name) ? brick : null, BRICKS.includes(name) ? 2 : 8, { wood: 'grass', pitch: 'grass', water: 'water', swim: 'water' }[name]);
  }
  const stripes = canvasTexture(256, 64, (g) => {          // the long grey, white and brown stripes of the paving beside the spine
    for (let x = 0, i = 0; x < 256; i++) { const w = 6 + Math.floor(noise(i + 3) * 4) * 5; g.fillStyle = ['#d9d3c9', '#8c7468', '#c9c0b4', '#6f6a68', '#e4dfd6', '#a48a7a'][i % 6]; g.fillRect(x, 0, w, 64); x += w; }
  }, true);
  drape(campus.ground.bands, COLORS.bands, 9, stripes, 12);
  sportsGround(campus, drape);
  drape(campus.dashes.map(([x0, y0, x1, y1]) => {
    const l = Math.hypot(x1 - x0, y1 - y0), nx = (-(y1 - y0) / l) * 0.08, ny = ((x1 - x0) / l) * 0.08;
    return [[[x0 - nx, y0 - ny], [x1 - nx, y1 - ny], [x1 + nx, y1 + ny], [x0 + nx, y0 + ny]]];
  }), '#f3efe2', 10);
  drape(campus.bays.filter((b) => b[5]).flatMap(([x, y, , a]) => {         // the lines of the open car parks follow the ground
    const c = Math.cos(a), s = Math.sin(a), at = (u, v) => [x + u * c - v * s, y + u * s + v * c];
    return [-1.25, 1.25].map((v) => [[at(-2.5, v - 0.06), at(2.5, v - 0.06), at(2.5, v + 0.06), at(-2.5, v + 0.06)]]);
  }), '#eceff0', 12);
}

function brickTexture(a, b, line) {
  return canvasTexture(256, 256, (g) => {
    g.fillStyle = a; g.fillRect(0, 0, 256, 256);
    for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) {
      g.fillStyle = noise(j * 9 + ((i + 4) % 4)) > 0.55 ? b : a;
      g.fillRect(i * 64 + (j % 2) * 32, j * 32, 64, 32);
      g.strokeStyle = line; g.lineWidth = 2.5; g.strokeRect(i * 64 + (j % 2) * 32, j * 32, 64, 32);
    }
  }, true);
}

// Zebra crossings with yellow blocks on both sides, and the black and white kerbs that go with them.
function crossings(campus, drape) {
  const white = [], yellow = [], black = [], pale = [];
  for (const [x, y, a, half, main] of campus.zebras) {
    const c = Math.cos(a), s = Math.sin(a), at = (u, v) => [x + u * c - v * s, y + u * s + v * c];
    const put = (list, u0, v0, u1, v1) => list.push([[at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)]]);
    for (let v = -half + 0.5; v < half - 0.4; v += 1.1) put(white, -1.4, v, 1.4, v + 0.55);
    if (!main) continue;
    for (const side of [-1, 1]) for (let v = -half + 0.2, i = 0; v < half - 0.5; v += 0.62, i++) { const u = side * (2.35 + (i % 2) * 0.62); put(yellow, u - 0.31, v, u + 0.31, v + 0.62); }
  }
  for (const line of campus.kerbs) {                         // a block of kerb for every metre, black and white in turn
    let i = 0;
    for (let k = 1; k < line.length; k++) {
      const p = line[k - 1], q = line[k], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(l)); if (l < 0.05) continue;
      const nx = (-(q[1] - p[1]) / l) * 0.16, ny = ((q[0] - p[0]) / l) * 0.16, at = (t, o) => [p[0] + (q[0] - p[0]) * t + nx * o, p[1] + (q[1] - p[1]) * t + ny * o];
      for (let j = 0; j < n; j++) (i++ % 2 ? black : pale).push([[at(j / n, -1), at((j + 1) / n, -1), at((j + 1) / n, 1), at(j / n, 1)]]);
    }
  }
  for (let k = 0; k < 9; k++) for (const [x0, x1, d] of [[-309.8, -306.6, 1], [-306.2, -303, -1]]) { const y = -15.6 - k * 0.62; yellow.push([[[x0, y - d * 0.6 - 0.14], [x1, y + d * 0.6 - 0.14], [x1, y + d * 0.6 + 0.14], [x0, y - d * 0.6 + 0.14]]]); }      // hatching on Nanyang Drive before the bridge
  drape(white, '#eeeeea', 11); drape(yellow, '#e0a92c', 11); drape(pale, '#efeee9', 13); drape(black, '#33363a', 13);
}

// ---- Floors, stairs and the storeys above the covered walkways ------------------
function floors(scene, campus, kit) {
  const looks = {
    brick: [brickTexture('#94604c', '#865342', 'rgba(230,205,185,.5)'), 1.6],
    deck: [brickTexture('#8f6554', '#815848', 'rgba(60,30,20,.4)'), 1.6],
    lines: [canvasTexture(64, 512, (g) => {        // grey, white and brown stripes that run across the lane, from shop to shop
      for (let y = 0, i = 0; y < 512; i++) { const h = 16 + Math.floor(noise(i + 11) * 4) * 12; g.fillStyle = ['#cfcac1', '#55585c', '#e6e3dc', '#84695b', '#c4bfb5', '#e0dcd3', '#6d6a69'][i % 7]; g.fillRect(0, y, 64, h); y += h; }
      g.fillStyle = 'rgba(0,0,0,.1)'; g.fillRect(0, 0, 1, 512);
    }, true), 9],
    timber: [canvasTexture(128, 128, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = ['#6b4a38', '#624334', '#70503d'][i % 3]; g.fillRect(0, i * 16, 128, 15); g.fillStyle = '#3d2a20'; g.fillRect(0, i * 16 + 15, 128, 1); } }, true), 1.6],
    bands: [canvasTexture(512, 256, (g) => {          // grey and white bands of the forecourt
      let y = 0;
      for (let i = 0; y < 256; i++) { const h = 16 + Math.floor(noise(i) * 3) * 8; g.fillStyle = ['#73777d', '#dcdcd8', '#8d8a88', '#5c6067', '#c4c5c4'][i % 5]; g.fillRect(0, y, 512, h); y += h; }
      g.strokeStyle = 'rgba(0,0,0,.14)'; g.lineWidth = 2; for (let i = 0; i < 512; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke(); }
    }, true), 7],
    pale: [canvasTexture(256, 256, (g) => {        // pale stone of the open court on the food lane
      for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) { g.fillStyle = ['#d8d6d0', '#d2d0ca', '#dedcd6'][Math.floor(noise(i * 9 + j) * 3)]; g.fillRect(i * 64, j * 32, 64, 32); g.strokeStyle = 'rgba(90,90,90,.22)'; g.strokeRect(i * 64, j * 32, 64, 32); }
    }, true), 3.6],
    plank: [canvasTexture(512, 256, (g) => {       // long grey planks in front of McDonald's and Subway
      for (let j = 0; j < 8; j++) for (let i = -1; i < 3; i++) { const x = i * 192 + (j % 3) * 64; g.fillStyle = ['#c9c7c4', '#bdbbb8', '#d3d1ce', '#c3c0bb'][Math.floor(noise(i * 7 + j * 3 + 40) * 4)]; g.fillRect(x, j * 32, 192, 32); g.strokeStyle = 'rgba(70,65,60,.25)'; g.strokeRect(x, j * 32, 192, 32); }
    }, true), 3.2],
    cream: [canvasTexture(256, 256, (g) => {       // warm shiny tiles of the South Spine canteen
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = ['#e2d6b8', '#dfd2b2', '#e6dbbf'][Math.floor(noise(i * 5 + j) * 3)]; g.fillRect(i * 64, j * 64, 64, 64); g.strokeStyle = 'rgba(140,120,80,.28)'; g.strokeRect(i * 64, j * 64, 64, 64); }
    }, true), 3.2],
    slate: [canvasTexture(256, 256, (g) => {       // dark tiles under the canopy outside it
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = ['#7d7c79', '#767572', '#84827f'][Math.floor(noise(i * 5 + j) * 3)]; g.fillRect(i * 64, j * 64, 64, 64); g.strokeStyle = 'rgba(40,40,40,.3)'; g.strokeRect(i * 64, j * 64, 64, 64); }
    }, true), 3.2],
    tile: [canvasTexture(256, 256, (g) => {        // large pale tiles of the covered concourses
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = ['#c9c4ba', '#c2bdb3', '#cec9c0'][Math.floor(noise(i * 5 + j) * 3)]; g.fillRect(i * 64, j * 64, 64, 64); }
      g.strokeStyle = 'rgba(80,70,60,.3)'; g.lineWidth = 2; for (let i = 0; i < 256; i += 64) { g.strokeRect(i, -4, 64, 264); g.strokeRect(-4, i, 264, 64); }
    }, true), 4.8],
    umber: [canvasTexture(256, 256, (g) => {       // dark brown stone tiles of the deck in front of Koufu
      for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) { g.fillStyle = ['#6f635b', '#695d55', '#756961'][Math.floor(noise(i * 5 + j) * 3)]; g.fillRect(i * 128, j * 64, 128, 64); g.strokeStyle = 'rgba(30,22,18,.35)'; g.strokeRect(i * 128, j * 64, 128, 64); }
    }, true), 2.4],
    cocoa: [canvasTexture(256, 256, (g) => {       // shiny brown tiles inside Koufu
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = ['#94796a', '#8d7264', '#9a8071'][Math.floor(noise(i * 7 + j) * 3)]; g.fillRect(i * 64, j * 64, 64, 64); g.strokeStyle = 'rgba(60,40,30,.28)'; g.strokeRect(i * 64, j * 64, 64, 64); }
    }, true), 2.4],
    tarmac: [canvasTexture(128, 128, (g) => { g.fillStyle = '#7f8386'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 260; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.08)'; g.fillRect(noise(i) * 126, noise(i + 400) * 126, 2, 2); } }, true), 6],
    stripe: [canvasTexture(256, 256, (g) => {      // the banded floor of the linkway
      ['#2f3338', '#d98a4a', '#2f3338', '#c9793c'].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * 64, 256, 64); });
      g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 2;
      for (let i = 0; i < 256; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); }
    }, true), 2.2],
  };
  const white = new THREE.Color('#e9eae7'), sides = bucket(), tops = {}, ceil = { plain: bucket(), blue: bucket(), dark: bucket(), hall: bucket(), panels: bucket(), white: bucket(), grid: bucket() }, over = bucket(), roof = bucket(), parapets = bucket();
  const TOP = campus.southTop;
  const every = [...campus.floors, ...campus.stairs];
  for (const f of every) {
    if (f.z !== undefined) addFlat(tops[f.look] ??= bucket(), f.rings, f.z, true, null, looks[f.look][1]);
    const under = (x, y) => campus.land(x, y) - 1.5;
    addWalls(sides, f.rings, f.thin ? () => f.z - 0.55 : under, (x, y) => (f.z ?? slopeAt(f, x, y)) - 0.01, white, { bay: 3, doors: campus });
    if (f.ceiling == null) continue;
    const link = f.above === 'link', canopy = f.above === 'canopy', top = link ? f.ceiling + 0.5 : canopy ? f.ceiling + 0.45 : TOP;
    addFlat(ceil[link ? 'blue' : { plank: 'dark', cream: 'hall', slate: 'panels', umber: 'white', cocoa: 'white', lines: 'grid' }[f.look] ?? 'plain'], f.rings, f.ceiling, false, null, 4);
    if (f.above === 'deck') continue;
    addWalls(link || canopy ? parapets : over, f.rings, f.ceiling, top + (link ? 1 : canopy ? 0 : 0.9), white, { doors: campus });
    addFlat(roof, f.rings, top, true, new THREE.Color(canopy ? '#d9ccb8' : '#b9bab6'));
  }
  for (const [k, b] of Object.entries(tops)) scene.add(toMesh(b, lambert({ map: looks[k][0], emissive: '#ffffff', emissiveMap: looks[k][0], emissiveIntensity: 0.1 })));
  scene.add(toMesh(sides, lambert({ vertexColors: true, side: THREE.DoubleSide }, 'wall'), { cast: true }));
  scene.add(toMesh(over, lambert({ map: wallTexture('slab'), vertexColors: true, side: THREE.DoubleSide }, 'wall', true), { cast: true }));
  scene.add(toMesh(parapets, lambert({ vertexColors: true, side: THREE.DoubleSide }, 'wall'), { cast: true }));
  scene.add(toMesh(roof, lambert({ vertexColors: true }), { cast: true }));
  const slats = canvasTexture(128, 128, (g) => {
    g.fillStyle = '#d9d8d2'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#c2c0b8'; for (let i = 0; i < 128; i += 16) g.fillRect(0, i, 128, 2);
    g.fillStyle = '#fffdf0'; g.fillRect(28, 58, 72, 10);
  }, true);
  const ribs = canvasTexture(128, 128, (g) => {
    g.fillStyle = '#3a79bd'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#2d65a5'; for (let i = 0; i < 128; i += 16) g.fillRect(i, 0, 5, 128);
    g.fillStyle = '#e6edf3'; g.fillRect(0, 0, 128, 12);
  }, true);
  scene.add(toMesh(ceil.plain, new THREE.MeshBasicMaterial({ map: slats }), { cast: true, receive: false }));
  scene.add(toMesh(ceil.blue, new THREE.MeshBasicMaterial({ map: ribs }), { cast: true, receive: false }));
  const ducts = canvasTexture(128, 128, (g) => {              // black ceiling with pipes and round lamps
    g.fillStyle = '#34312f'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#45413e'; for (const x of [10, 52, 90]) g.fillRect(x, 0, 5, 128); g.fillStyle = '#292624'; g.fillRect(0, 30, 128, 9); g.fillRect(0, 96, 128, 5);
    g.fillStyle = '#fffdf2'; g.beginPath(); g.arc(70, 66, 8, 0, 7); g.fill();
  }, true);
  const plaster = canvasTexture(128, 128, (g) => { g.fillStyle = '#e9e3d3'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#fffbe8'; g.beginPath(); g.arc(64, 64, 9, 0, 7); g.fill(); }, true);
  const grey = canvasTexture(128, 128, (g) => { g.fillStyle = '#b3b8ba'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#949a9d'; g.lineWidth = 3; g.strokeRect(0, 0, 64, 128); g.strokeRect(64, 0, 64, 128); g.beginPath(); g.moveTo(0, 64); g.lineTo(128, 64); g.stroke(); }, true);
  const smooth = canvasTexture(256, 256, (g) => {              // white ceiling with round lamps and an air vent
    g.fillStyle = '#eeece7'; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(120,120,115,.25)'; g.strokeRect(0, 0, 256, 256);
    g.fillStyle = '#d3d2cd'; g.fillRect(150, 40, 60, 60); g.fillStyle = '#b9b8b3'; for (let i = 0; i < 6; i++) g.fillRect(154, 46 + i * 9, 52, 3);
    g.fillStyle = '#fffbe9'; for (const [x, y] of [[50, 60], [50, 188], [180, 188]]) { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); }
  }, true);
  const crate = canvasTexture(256, 256, (g) => {              // open white grid under a dark void, with long lamps
    g.fillStyle = '#77736c'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#d6d2c8'; for (let i = 0; i < 256; i += 16) { g.fillRect(i, 0, 5, 256); g.fillRect(0, i, 256, 5); }
    g.fillStyle = '#fffdf2'; g.fillRect(40, 60, 100, 12); g.fillRect(150, 190, 90, 12);
  }, true);
  for (const [k, map] of [['white', smooth], ['grid', crate], ['dark', ducts], ['hall', plaster], ['panels', grey]]) scene.add(toMesh(ceil[k], new THREE.MeshBasicMaterial({ map }), { cast: true, receive: false }));

  // Steps, drawn as thin slabs across each flight and cut to its outline.
  for (const s of campus.stairs) {
    if (s.above === 'timber') { bleachers(kit, s); continue; }
    if (s.above === 'spiral') { spiralStep(kit, s); continue; }
    const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1], len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len, n = Math.round(Math.abs(s.zb - s.za) / 0.17);
    for (let i = 0; i < n; i++) {
      const at = (i + 0.5) / n, cx = s.a[0] + dx * at, cy = s.a[1] + dy * at, h = s.za + (s.zb - s.za) * (at + (s.zb > s.za ? 0.5 : -0.5) / n);
      // walk sideways across the flight to find where it is inside the outline
      let start = null;
      for (let w = -70; w <= 70; w += 0.5) {
        const inn = insideRings(s.rings, cx - uy * w, cy + ux * w);
        if (inn && start === null) start = w;
        if (!inn && start !== null) {
          const m = (start + w - 0.5) / 2;
          kit.box(i % 2 ? '#8d8a86' : '#a5a29d', cx - uy * m, cy + ux * m, Math.min(h, s.zb > s.za ? h : h + 0.17) - 0.5, len / n + 0.04, w - 0.5 - start, 0.5, Math.atan2(uy, ux));
          for (const e of [start, w - 0.5]) if (i % 9 === 4) kit.box('#7f8589', cx - uy * e, cy + ux * e, h, 0.07, 0.07, 1);
          start = null;
        }
      }
    }
    const lanes = [];
    let start = null;
    for (let w = -70; w <= 70; w += 0.5) {
      const inn = insideRings(s.rings, s.a[0] + dx * 0.5 - uy * w, s.a[1] + dy * 0.5 + ux * w);
      if (inn && start === null) start = w;
      if (!inn && start !== null) { lanes.push([start, w - 0.5]); start = null; }
    }
    for (const [p, q] of lanes) for (const e of [p, q, ...(q - p > 14 ? [(p + q) / 2] : [])]) {
      const at = (t, h) => [s.a[0] + dx * t - uy * e, s.a[1] + dy * t + ux * e, s.za + (s.zb - s.za) * t + h];
      kit.bar('#8a9094', at(0, 1.0), at(1, 1.0), 0.07);
    }
  }

  // White parapets wherever a floor ends in a drop.
  for (const f of campus.floors) for (const r of f.rings) r.forEach((p, i) => {
    const q = r[(i + 1) % r.length], dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy), n = Math.max(1, Math.round(len / 2));
    if (len < 0.6) return;
    for (let k = 0; k < n; k++) {
      const m = (k + 0.5) / n, x = p[0] + dx * m, y = p[1] + dy * m, ox = x + (dy / len) * 0.8, oy = y - (dx / len) * 0.8;
      if (f.look === 'timber' || f.z - campus.height(ox, oy, f.z) <= 0.6) continue;
      if (y > 126 && y < 216 && x > -120 && x < -25) {        // glass with a steel rail round the plaza
        const t = Math.atan2(dy, dx), at = [x - (dy / len) * 0.12, y + (dx / len) * 0.12];
        kit.box('#5f6265', ...at, f.z - 0.55, len / n + 0.02, 0.24, 0.65, t); kit.box('#cfe6e2', ...at, f.z + 0.1, len / n - 0.08, 0.05, 0.95, t, { transparent: true, opacity: 0.38 }); kit.box('#8a9094', ...at, f.z + 1.08, len / n + 0.02, 0.09, 0.07, t);
      } else kit.box('#f0f0ec', x - (dy / len) * 0.12, y + (dx / len) * 0.12, f.z - 0.2, len / n + 0.02, 0.24, 1.2, Math.atan2(dy, dx));
    }
  });
  for (const [x, y, z, tall] of campus.pillars) {
    if (Math.abs(tall - 4.1) < 0.05) { kit.add(CYL, '#a3a9ac', x, y, z + tall / 2, 0.42, tall, 0.42); kit.add(CYL, '#8f9598', x, y, z + tall - 1, 0.8, 0.14, 0.8); continue; }      // under the canopy of the South Spine canteen
    if (tall > 7) { kit.box('#e8dfc8', x, y, z, 0.85, 0.85, tall, Math.atan2(y + 324.7, x - 117.9), { emissive: '#e8dfc8', emissiveIntensity: 0.12 }); continue; }
    if (z === 0 && y > 127 && x > -72) { kit.add(CYL, '#8d857a', x, y, z + tall / 2, 0.6, tall, 0.6); continue; }      // round columns of the plaza's lower floor
    kit.box('#f1efe8', x, y, z, 0.7, 0.7, tall, y > -160 && x < 0 ? 0 : Math.PI / 4, { emissive: '#f1efe8', emissiveIntensity: 0.12 });
  }
}
// One twelfth of the spiral stairs: dark treads round a white post, with a steel rail on the outside.
function spiralStep(kit, s) {
  const [cx, cy] = s.rings[0].reduce((m, p) => [m[0] + p[0] / s.rings[0].length, m[1] + p[1] / s.rings[0].length], [0, 0]), turn = Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]) - Math.PI / 2, u = Math.cos(turn), v = Math.sin(turn);
  for (let i = 0; i < 3; i++) { const a = turn + (i - 1) * 0.174, x = cx - u * 1.24, y = cy - v * 1.24; kit.box('#55585b', x + Math.cos(a) * 1.2, y + Math.sin(a) * 1.2, s.za + ((s.zb - s.za) * (i + 1)) / 3 - 0.08, 1.8, 0.46, 0.08, a); }
  const out = (a, h) => [cx - u * 1.24 + Math.cos(a) * 2.08, cy - v * 1.24 + Math.sin(a) * 2.08, h];
  kit.bar('#c9cccd', out(turn - 0.262, s.za + 1), out(turn + 0.262, s.zb + 1), 0.07); kit.bar('#eceeed', out(turn - 0.262, s.za - 0.12), out(turn + 0.262, s.zb - 0.12), 0.08, null, 0.28);
  kit.bar('#c9cccd', out(turn, (s.za + s.zb) / 2), out(turn, (s.za + s.zb) / 2 + 1), 0.05);
}
// Broad timber steps to sit on.
function bleachers(kit, s) {
  const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1], long = Math.hypot(dx, dy), n = Math.max(3, Math.round((s.zb - s.za) / 0.6)), xs = s.rings[0].map((p) => p[0]), ys = s.rings[0].map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), along = Math.abs(dx) > Math.abs(dy);
  for (let i = 0; i < n; i++) {
    const from = (i / n) * long, h = s.za + ((s.zb - s.za) * (i + 1)) / n - 0.02, wide = along ? x1 - x0 - from : y1 - y0 - from, u = (along ? Math.sign(dx) : Math.sign(dy)) * (from / 2);
    if (along) kit.box(i % 2 ? '#76543e' : '#805d46', (x0 + x1) / 2 + u, (y0 + y1) / 2, s.za - 0.3, wide, y1 - y0, h - s.za + 0.3); else kit.box(i % 2 ? '#76543e' : '#805d46', (x0 + x1) / 2, (y0 + y1) / 2 + u, s.za - 0.3, x1 - x0, wide, h - s.za + 0.3);
  }
}
function slopeAt(f, x, y) {
  const dx = f.b[0] - f.a[0], dy = f.b[1] - f.a[1];
  return f.za + (f.zb - f.za) * Math.max(0, Math.min(1, ((x - f.a[0]) * dx + (y - f.a[1]) * dy) / (dx * dx + dy * dy)));
}

// ---- Buildings -------------------------------------------------------------------
// One storey of wall, 4 m wide. Building colours tint it.
const wallCache = {};
function wallTexture(style) {
  return (wallCache[style] ??= canvasTexture(256, 256, (g) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256);
    const pane = (x, y, w, h, top = '#5d7486', bottom = '#2e3d4a') => {
      const f = g.createLinearGradient(0, y, 0, y + h);
      f.addColorStop(0, top); f.addColorStop(1, bottom);
      g.fillStyle = f; g.fillRect(x, y, w, h);
    };
    const lines = (xs, w = 4, y = 0, h = 256, c = '#e9eef0') => { g.fillStyle = c; for (const x of xs) g.fillRect(x, y, w, h); };
    if (PATTERNS[style]) PATTERNS[style](g, pane, lines);
    else if (style === 'glass') {
      pane(0, 0, 256, 256, '#5f9db5', '#2f6d88'); lines([0, 64, 128, 192], 4, 0, 256, '#b9d3da'); g.fillRect(0, 0, 256, 5); g.fillRect(0, 128, 256, 3);
    } else if (style === 'hall') {
      for (const x of [34, 158]) { pane(x, 78, 64, 84); lines([x + 30], 5, 78, 84, '#fff'); g.fillStyle = 'rgba(40,34,28,.35)'; g.fillRect(x - 3, 162, 70, 5); }
      g.fillStyle = 'rgba(60,50,40,.15)'; g.fillRect(0, 0, 256, 7);
      g.fillStyle = '#d9d0bf'; g.fillRect(28, 66, 76, 9); g.fillRect(152, 66, 76, 9);
    } else if (style === 'gallery') {       // open corridors: doors and windows in the shade, white columns
      g.fillStyle = '#ece6d8'; g.fillRect(0, 0, 256, 256); pane(0, 26, 256, 230, '#57504a', '#8f867a');
      for (const x of [34, 162]) { g.fillStyle = '#4d5a55'; g.fillRect(x, 84, 40, 172); pane(x + 46, 92, 34, 60, '#3d4a54', '#2a343c'); }
      const f = g.createLinearGradient(0, 26, 0, 90); f.addColorStop(0, 'rgba(12,10,8,.75)'); f.addColorStop(1, 'rgba(12,10,8,0)'); g.fillStyle = f; g.fillRect(0, 26, 256, 64);
      g.fillStyle = '#ece6d8'; g.fillRect(0, 0, 14, 256);
    } else if (style === 'redbase') {       // red wall, white panels under green window frames
      g.fillStyle = '#c4604c'; g.fillRect(0, 0, 256, 256);
      for (const x of [14, 142]) { g.fillStyle = '#ece6da'; g.fillRect(x, 150, 100, 60); g.fillStyle = '#3c5f50'; g.fillRect(x, 52, 100, 100); pane(x + 7, 66, 86, 78, '#4d5b63', '#1f272c'); lines([x + 48], 5, 66, 78, '#3c5f50'); }
    } else if (style === 'redhall') {       // green window frames in pairs
      for (const x of [14, 142]) { g.fillStyle = '#3c5f50'; g.fillRect(x, 62, 100, 122); pane(x + 7, 78, 86, 72, '#4d5b63', '#1f272c'); lines([x + 48], 5, 78, 72, '#3c5f50'); g.fillStyle = '#ece6da'; g.fillRect(x + 4, 154, 92, 28); }
      g.fillStyle = 'rgba(50,40,30,.5)'; g.fillRect(0, 236, 256, 12);
    } else if (style === 'tower') {          // long window strips between white bands
      pane(0, 70, 256, 88, '#7c929c', '#3e4f59'); lines([0, 64, 128, 192], 5, 70, 88, '#c3cacd');
      g.fillStyle = 'rgba(40,52,64,.16)'; g.fillRect(0, 158, 256, 8); g.fillRect(0, 210, 256, 3);
    } else if (style === 'louvre') {         // Halls 3 and 16: tall blue-green windows behind silver louvres
      pane(14, 40, 104, 150, '#6fb0c4', '#2f6878'); pane(138, 40, 104, 150, '#6fb0c4', '#2f6878'); lines([48, 84, 172, 208], 5, 40, 150, '#eef4f4');
      g.fillStyle = '#aab4ba'; for (const x of [10, 134]) { g.fillRect(x, 30, 112, 7); for (let y = 122; y < 196; y += 13) g.fillRect(x, y, 112, 7); g.fillRect(x, 118, 5, 82); g.fillRect(x + 107, 118, 5, 82); }
      g.fillStyle = 'rgba(40,40,30,.22)'; g.fillRect(8, 200, 240, 7);
    } else if (style === 'slits') {          // painted end walls with a few narrow openings
      g.fillStyle = '#4b5152'; g.fillRect(150, 100, 76, 16); g.fillStyle = 'rgba(40,30,10,.12)'; g.fillRect(0, 0, 256, 3);
    } else if (style === 'oldhall') {        // Halls 1 and 2: dark windows in peach frames
      for (const x of [12, 136]) { g.fillStyle = '#e2ad7c'; g.fillRect(x, 62, 108, 116); pane(x + 9, 74, 90, 90, '#5c6d78', '#29333b'); lines([x + 36, x + 68], 4, 74, 90, '#20282e'); }
    } else if (style === 'crespion') {       // white louvres in front of long window bands
      pane(0, 70, 256, 86, '#5f8ba0', '#2c4250'); lines([0, 64, 128, 192], 6, 70, 86, '#f0f2f2');
      g.fillStyle = 'rgba(60,72,78,.32)'; for (let y = 8; y < 62; y += 13) g.fillRect(0, y, 256, 4); for (let y = 166; y < 250; y += 13) g.fillRect(0, y, 256, 4);
    } else if (style === 'flats') {          // small balconies and windows, one flat beside the other
      pane(14, 60, 104, 120, '#4c5a66', '#2b353e'); g.fillStyle = '#e6eaea'; g.fillRect(10, 146, 112, 40); g.fillStyle = 'rgba(30,40,50,.3)'; g.fillRect(10, 186, 112, 5);
      pane(152, 72, 76, 88, '#7b93a1', '#435561'); lines([188], 5, 72, 88, '#eef1f1'); g.fillStyle = 'rgba(40,50,60,.25)'; g.fillRect(146, 162, 88, 6);
      g.fillStyle = 'rgba(40,52,64,.16)'; g.fillRect(0, 0, 256, 4); g.fillRect(236, 0, 6, 256);
    } else if (style === 'limehall') {       // white frames round blue glass
      pane(18, 44, 220, 140, '#7fa3b8', '#46647a'); lines([18, 88, 160, 230], 8, 44, 140, '#f4f7f7'); g.fillStyle = '#f4f7f7'; g.fillRect(18, 128, 220, 8);
      g.fillStyle = 'rgba(40,52,64,.14)'; g.fillRect(0, 184, 256, 8);
    } else if (style === 'pinkhall') {       // deep openings with solid balcony fronts
      pane(16, 36, 100, 118, '#6b5a50', '#3b302b'); pane(152, 60, 84, 84, '#66757d', '#38444b');
      g.fillStyle = 'rgba(90,50,30,.16)'; g.fillRect(16, 154, 100, 6); g.fillRect(0, 226, 256, 5);
    } else if (style === 'sports') {
      g.fillStyle = 'rgba(40,50,60,.12)'; for (let x = 0; x < 256; x += 32) g.fillRect(x, 0, 3, 256); pane(0, 150, 256, 60, '#8fb0bd', '#567784');
    } else if (style === 'gaia') {          // timber frames in front of blue glass
      pane(0, 30, 256, 226, '#6d93b5', '#38597a');
      g.fillStyle = '#b87a44'; g.fillRect(0, 0, 256, 34); g.fillRect(0, 178, 256, 14);
      lines([0, 122], 26, 0, 256, '#c98a52');
    } else if (style === 'arc') {           // fine sand-coloured fins
      pane(0, 0, 256, 256, '#b79e8d', '#9a8271'); lines(Array.from({ length: 16 }, (_, i) => i * 16), 8, 0, 256, '#e2cfc0');
      g.fillStyle = '#f0e6dc'; g.fillRect(0, 0, 256, 16);
    } else if (style === 'brick') {
      g.fillStyle = '#a8553f'; g.fillRect(0, 0, 256, 256);
      g.fillStyle = 'rgba(255,225,205,.20)'; for (let y = 0; y < 256; y += 10) g.fillRect(0, y, 256, 2);
      for (const x of [44, 158]) { g.fillStyle = '#f2efe8'; g.fillRect(x, 74, 56, 116); pane(x + 5, 80, 46, 104, '#dfe5e4', '#7f8b8c'); lines([x + 26], 5, 80, 104, '#fff'); }
    } else if (style === 'shops') {
      pane(0, 40, 256, 200, '#58707c', '#2b3840'); lines([0, 126], 8); g.fillRect(0, 0, 256, 40);
    } else if (style === 'base') {           // white panels with square blue windows, at the foot of Block N2.1
      g.strokeStyle = 'rgba(60,70,75,.4)'; g.lineWidth = 3; for (const y of [0, 128]) for (const x of [0, 128]) g.strokeRect(x, y, 128, 128);
      g.fillStyle = '#c9ced0'; g.fillRect(70, 84, 112, 112); pane(76, 90, 100, 100, '#5b93c9', '#2c5580'); lines([123], 5, 90, 100, '#e4e9ea'); g.fillRect(76, 150, 100, 4);
    } else if (style === 'plain') {
      g.fillStyle = 'rgba(40,50,60,.10)'; g.fillRect(0, 0, 256, 4);
    } else if (style === 'lkc') {            // stone panels
      g.strokeStyle = 'rgba(40,20,10,.22)'; g.lineWidth = 3; for (const y of [0, 85, 170]) for (const x of [0, 128]) g.strokeRect(x, y, 128, 85);
    } else if (style === 'pavilion') {
      g.clearRect(0, 0, 256, 256);
    } else {                                 // white concrete bands with deep-set ribbon windows
      pane(0, 96, 256, 92); lines([0, 51, 102, 154, 205], 5, 96, 92, '#dfe4e6');
      const f = g.createLinearGradient(0, 84, 0, 126); f.addColorStop(0, 'rgba(10,18,26,.85)'); f.addColorStop(1, 'rgba(10,18,26,0)');
      g.fillStyle = f; g.fillRect(0, 84, 256, 42);
      g.fillStyle = 'rgba(40,52,64,.12)'; g.fillRect(0, 188, 256, 7); g.fillRect(0, 0, 256, 3); g.fillRect(0, 0, 3, 84);
    }
  }, true));
}

const TINTS = {
  tct: ['#f4f4f1'], mural: ['#f3f3f0'], under: ['#d9d8d2'], lkc: ['#b08a72'], lid: ['#f1f2ef'], plain: ['#eceae3'],
  slab: ['#f3f4f2', '#eceeed', '#f0f0ec'], hall: ['#f6f3ea', '#f1ece0', '#f4efe6'], redhall: ['#f3ece0'], tower: ['#eef0f0', '#e6e9ea'], limehall: ['#eef1ef'], office: ['#d6dadd'], brownhall: ['#c9a08e'], pinkhall: ['#ecd2bd', '#efd8c6'], reservoir: ['#c9cbc6'], sports: ['#eef0ee'], station: ['#cfd1cd'], fins: ['#efe3c8'], gaia: ['#ffffff'], arc: ['#f6e9de'], heritage: ['#ffffff'],
  glass: ['#e6f0f2'], grass: ['#dfeaea'], drum: ['#f3f4f2'], drumlow: ['#f1f1ee'], shops: ['#f3f1ea'], base: ['#eeeeea'], fascia: ['#f1f1ec'], admin: ['#e4e2da'], auditorium: ['#eef3f4'], pavilion: ['#ffffff'],
};
const WALL = { office: 'wide', brownhall: 'tower', reservoir: 'plain', station: 'plain', fins: 'arc', tct: 'plain', mural: 'plain', under: 'plain', lkc: 'lkc', lid: 'plain', fascia: 'plain', grass: 'glass', heritage: 'brick', drum: 'slab', drumlow: 'plain', admin: 'plain', auditorium: 'glass' };
const ROOF = { mural: '#8f938f', lkc: '#3d4654', lid: '#3d4654', reservoir: '#a9aca6', sports: '#d9dcda', station: '#dfe1de', pinkhall: '#c4beb1', slab: '#b9bab6', drum: '#b9bab6', drumlow: '#c4c5c0', shops: '#a9a59b', gaia: '#cfcac0', arc: '#7ba556', glass: '#8d989c', admin: '#aaa8a1', auditorium: '#8b9398', grass: '#7aad4c' };

let tiles;                                   // the pattern of roof tiles
function buildings(scene, campus, kit) {
  const walls = {}, tops = bucket(), lawn = bucket(), caps = bucket(), pitched = {};
  campus.buildings.forEach((b, n) => {
    const style = b.style, rings = style === 'grass' || b.name === 'The Wave Sport Hall' ? b.rings.map(halve) : b.rings, tint = new THREE.Color(TINTS[style][n % TINTS[style].length]);
    const size = area(rings[0]);
    if (style === 'pavilion') return pavilion(kit, rings[0], b.ground, pitched);
    let top = b.top;
    if (style === 'grass') top = rampedRoof(rings[0], b.ground);
    if (style === 'auditorium') top = sweptRoof(rings[0], b.top);
    if (b.name === 'The Wave Sport Hall') top = waveArch(rings[0], b.top);
    const hip = !!b.roof || style === 'heritage';
    const parapet = style === 'grass' || style === 'auditorium' || hip || b.flat ? 0 : 0.9;
    const high = typeof top === 'function' ? top : top + parapet;
    const own = face(b), look = own ?? hallLook(b), pattern = look.wall ?? (style === 'tower' && !SLABS.test(b.name ?? '') ? 'flats' : WALL[style] ?? style), tall = b.top - b.ground > 7, end = look.ends && new THREE.Color(look.ends);
    const side = (p, q, len) => {                  // some sides of a hall are open corridors or blank painted walls
      const other = own?.part?.(p, q); if (other) return { to: walls[other] ??= bucket() };
      if (HALL.has(style) && !look.shut?.(p, q) && (tall || look.open !== undefined) && look.wall !== 'louvre' && (b.roof || look.gallery) && len > 7 && (faces(b, p, q, len) || (look.open !== undefined && Math.cos((look.open * Math.PI) / 180 - Math.atan2(q[1] - p[1], p[0] - q[0])) > 0.8 && len > 12))) { balconies(kit, b, p, q, len, look.gallery); return { to: walls.gallery ??= bucket() }; }
      return end && len > 5 && len < 14 ? { to: walls[look.wall ? 'slits' : pattern] ??= bucket(), tint: end } : null;
    };
    if (look.tint) tint.set(look.tint);
    addWalls(walls[pattern] ??= bucket(), rings, b.low, high, tint, { from: typeof top === 'function' ? b.ground + FLOOR * 3 : top, storey: STOREYS[style] ?? FLOOR, other: side });
    if (own || look.skirts) facadeParts(b, look, { campus, kit, CYL, land, addWalls, walls, bucket, grow, arch: top, color: (c) => new THREE.Color(c) });
    if (look.foot && !b.over) addWalls(walls.plain ??= bucket(), rings.slice(0, 1).map((r) => grow(r, 0.15)), b.low, b.ground + (style === 'pinkhall' ? 3.2 : 2), new THREE.Color(look.foot));
    if (/^(Blk [56]\d[A-Z]?|Block 1[57])$/.test(b.name ?? '') && b.ground - b.low > 3) addWalls(walls.plain ??= bucket(), rings.map((r) => grow(r, 0.12)), b.low, b.top - Math.floor((b.top - b.ground) / 3.3 + 0.1) * 3.3 + 0.2, tint);   // no windows in the foot on the low side of a slope
    if (style === 'pinkhall') strips(kit, rings[0], { ground: b.ground - 1, top: b.ground + 3.6 }, 4.6, 0.55, '#f3f3f1', 0.7);
    if (look.bands) for (let h = b.top - 0.7; h > b.ground + 2; h -= 3.3) addWalls(walls.plain ??= bucket(), rings.map((r) => grow(r, 0.12)), h - 0.25, h + 0.65, new THREE.Color(look.bands));
    if (style === 'redhall' && b.top - b.ground > 4.6) {
      const none = { to: bucket() }, mid = b.top - 8.2;         // red below, white above, on a dark stone foot, with a timber ledge under the top windows
      addWalls(walls.redbase ??= bucket(), rings.map((r) => grow(r, 0.12)), b.low, mid, new THREE.Color('#ffffff'), { from: top, storey: 3.3, other: (p, q, len) => (len > 7 && faces(b, p, q, len) ? none : b.name === 'Block 54' && len > 7 && len < 14 ? { to: walls.plain ??= bucket(), tint: new THREE.Color('#c4604c') } : null) });
      addWalls(walls.plain ??= bucket(), rings.map((r) => grow(r, 0.2)), b.low, (x, y) => Math.min(b.top - 4, land(x, y) + 1.2), new THREE.Color('#55524f'));
      for (const r of rings) r.forEach((p, i) => { const q = r[(i + 1) % r.length], dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy); if (len > 2) kit.box('#5e3a2e', (p[0] + q[0]) / 2 + (dy / len) * 0.35, (p[1] + q[1]) / 2 - (dx / len) * 0.35, b.top - 3.35, len + 0.6, 0.75, 0.14, Math.atan2(dy, dx)); });
    }
    if (/Tamarind|Saraca|Residence 7|Graduate/.test(b.name ?? '') && !b.over) addWalls(walls.hall ??= bucket(), rings.map((r) => grow(r, 0.15)), b.low, b.ground + 4, new THREE.Color('#d8cdb8'), { from: b.ground + 4, storey: 4 });
    if (b.name === 'The Wave Sport Hall') waveRoof(kit, rings[0], b.top);
    if (b.roof) tiledRoof(caps, pitched[b.colour] ??= bucket(), tops, b.roof, b.top);
    else if (hip) hipRoof(pitched[SLATE] ??= bucket(), rings[0], b.top, 5, 1.4);
    else if (style === 'grass') { addCurved(lawn, rings, top); lawnEdge(kit, rings[0], top); } else addFlat(tops, rings, top, true, new THREE.Color(b.colour ?? ROOF[style] ?? '#b9bab6'));
    if (['slab', 'tower', 'drum', 'admin'].includes(style) && size > 260 && !b.over && b.name !== 'Campus Club House, restaurant') rooftop(kit, rings, top, campus.panels, n);
    if (look.panels) hallPanels(walls[look.wall ?? 'hall'] ??= bucket(), rings[0], b, look.panels, look.ends);
    if (style === 'tower') {
      if (SLABS.test(b.name ?? '')) strips(kit, rings[0], b, 22, 2.2, '#4a535a', 0.14);
      else { strips(kit, rings[0], b, 10, 1.4, '#43484e', 0.14); if (rings[0][0][1] > 850 && rings[0][0][0] > 700) strips(kit, rings[0], b, 16, 1.7, '#e3bb3c', 0.2); if (rings[0][0][1] < 720 && rings[0][0][0] < 700) strips(kit, rings[0], b, 22, 1.6, '#d9824f', 0.1); }
    }
    if (style === 'office' && rings[0][0][0] < 745) strips(kit, rings[0], b, 14, 2.2, '#4a7434', 0.8);
    if (style === 'gaia') timberFins(kit, rings[0], b);
    if (b.over) {                                // the underside, with beams and lamps
      addFlat(tops, rings, b.low, false, new THREE.Color('#d8d6cc'));
      const m = box(rings[0]), c = Math.cos(m.a), s = Math.sin(m.a); if (look.soffit) m.l = 0;
      for (let u = -m.l + 2; u < m.l; u += 4) kit.box('#cfcdc3', m.x + u * c, m.y + u * s, b.low - 0.35, 0.5, m.w * 1.9, 0.4, m.a);
      for (let u = -m.l + 4; u < m.l; u += 6) kit.box('#fffbe6', m.x + u * c, m.y + u * s, b.low - 0.5, 1.6, 0.25, 0.12, m.a, { emissive: '#fff6d8' });
    }
    if (style === 'auditorium') {                // pale stone below, columns between the windows above
      const mid = b.ground + 6.5;
      addWalls(walls.plain ??= bucket(), rings.map((r) => grow(r, 0.25)), b.low, mid, new THREE.Color('#ecebe4'));
      for (const r of rings) r.forEach((p, i) => {
        const q = r[(i + 1) % r.length], dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy), n = Math.round(len / 9);
        for (let k = 0; k < n; k++) {
          const x = p[0] + (dx * (k + 0.5)) / n + (dy / len) * 0.4, y = p[1] + (dy * (k + 0.5)) / n - (dx / len) * 0.4;
          kit.add(CYL, '#b9bcbc', x, y, (mid + top(x, y)) / 2, 0.55, top(x, y) - mid, 0.55);
        }
      });
    }
    if (style === 'heritage') heritageCentre(kit, rings[0], b, walls, pitched);
    if (style === 'admin') adminGlass(scene, rings[0], b);
    if (style === 'auditorium') sweptEaves(tops, rings, top);
    if (style === 'arc') arcTerraces(kit, rings[0], b);
    if (b.sign) stairCores(scene, kit, rings[0], b);
    if (style === 'drum') bandedDrum(kit, rings[0], b);
  });
  for (const [style, b] of Object.entries(walls)) scene.add(toMesh(b, lambert({ map: wallTexture(style), vertexColors: true, side: THREE.DoubleSide }, 'wall', true), { cast: true }));
  if (caps.idx.length) { caps.nor = []; const m = toMesh(caps, lambert({ color: '#b98a76', side: THREE.DoubleSide }, 'wall')); m.userData.tree = true; scene.add(m); }
  if (lawn.idx.length) scene.add(toMesh(lawn, lambert({ color: '#5f8a45' }, 'grass'), { cast: true }));
  scene.add(toMesh(tops, lambert({ vertexColors: true, side: THREE.DoubleSide }, 'wall'), { cast: true }));
  tiles = canvasTexture(256, 256, (g) => {       // rounded tiles in rows, some of them darker with age
    g.fillStyle = '#f4efe9'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { const n = Math.abs(Math.sin(i * 12.9 + j * 78.2) * 43758.5) % 1; g.fillStyle = n > 0.6 ? `rgba(60,34,26,${(n - 0.6) * 0.6})` : `rgba(255,236,214,${n * 0.3})`; g.fillRect(i * 16, j * 16, 16, 16); }
    for (let i = 0; i < 256; i += 16) { g.fillStyle = 'rgba(30,12,8,.26)'; g.fillRect(i, 0, 4, 256); g.fillStyle = 'rgba(255,240,225,.25)'; g.fillRect(i + 7, 0, 4, 256); g.fillStyle = 'rgba(30,12,8,.2)'; g.fillRect(0, i, 256, 2); }
  }, true);
  for (const [color, b] of Object.entries(pitched)) { b.nor = []; scene.add(toMesh(b, lambert({ color, map: tiles, side: THREE.DoubleSide }, 'wall'), { cast: true })); }

  // Rows of solar panels, dark slate with thin pale seams.
  const cells = canvasTexture(256, 64, (g) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 64); g.fillStyle = 'rgba(190,205,225,1)'; for (let i = 0; i < 256; i += 32) g.fillRect(i, 0, 2, 64); g.fillRect(0, 31, 256, 2); }, true);
  const swept = campus.buildings.filter((b) => b.style === 'auditorium').map((b) => [b, sweptRoof(b.rings[0], b.top)]);
  const panels = new THREE.InstancedMesh(BLOCK, lambert({ color: '#343d4c', map: cells }), campus.panels.length);
  campus.panels.forEach(([x, y, a, top, long, deep], i) => {
    const under = swept.find(([b]) => insideRings(b.rings, x, y));
    dummy.position.set(x, (under ? under[1](x, y) + 0.8 : top + 0.75), -y); dummy.rotation.set(under ? 0 : 0.05, a, 0, 'YXZ'); dummy.scale.set(long, 0.12, deep); dummy.updateMatrix(); panels.setMatrixAt(i, dummy.matrix);
  });
  panels.castShadow = true; panels.computeBoundingSphere(); scene.add(panels);
}

const STOREYS = { hall: 3.3, brownhall: 3.3, redhall: 3.3, tower: 3.3, limehall: 3.3, pinkhall: 3.3 };
const SLATE = '#53695f';                     // the roof of the Chinese Heritage Centre
// Halls 3, 12 and 16 have lime green end walls. Colours of the panels on Halls 12 to 15, from Street View.
// Halls of residence wrap round a yard. The sides that look into the yard are open corridors with balcony walls.
const SLABS = /Graduate|Tamarind|Saraca|Residence 7/;     // Nanyang Crescent: long bands of glass; all other high blocks have small balconies
const HALL = new Set(['hall', 'redhall', 'limehall']);
function faces(b, p, q, len) {
  const nx = (q[1] - p[1]) / len, ny = -(q[0] - p[0]) / len, mx = (p[0] + q[0]) / 2 + nx, my = (p[1] + q[1]) / 2 + ny;
  return b.rings.some((r) => r.some((c, i) => {
    const d = r[(i + 1) % r.length], ex = d[0] - c[0], ey = d[1] - c[1], k = nx * ey - ny * ex;
    if (Math.abs(k) < 1e-6) return false;
    const t = ((c[0] - mx) * ey - (c[1] - my) * ex) / k, u = ((c[0] - mx) * ny - (c[1] - my) * nx) / k;
    return t > 4 && t < 45 && u >= 0 && u <= 1;
  }));
}
function balconies(kit, b, p, q, len, color) {
  const dx = (q[0] - p[0]) / len, dy = (q[1] - p[1]) / len, a = Math.atan2(dy, dx), x = (p[0] + q[0]) / 2 + dy * 0.3, y = (p[1] + q[1]) / 2 - dx * 0.3, ground = Math.min(land(...p), land(...q));
  for (let h = b.top - 3.3; h > ground + 1.6; h -= 3.3) kit.box(color ?? (b.style === 'redhall' ? '#e9e2d6' : '#efe8da'), x, y, h - 0.15, len - 0.5, 0.5, 1.2, a);
}
// Upright strips on the long walls: lime panels on the halls, climbing plants on the offices by Nanyang Drive.
function strips(kit, ring, b, every, wide, color, thick) {
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length], dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy), n = Math.floor(len / every);
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; kit.box(color, p[0] + dx * t + (dy / len) * thick * 0.5, p[1] + dy * t - (dx / len) * thick * 0.5, b.over ? b.low : b.ground, wide, thick, b.top - (b.over ? b.low : b.ground) - 0.3, Math.atan2(dy, dx)); }
  });
}
// Blocks of colour round the upper windows of a hall, on the outer walls.
function hallPanels(out, ring, b, color, blank) {
  const none = { to: bucket() }, tint = new THREE.Color(color);
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length], dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy), bays = Math.max(1, Math.round(len / 4));
    if (len < (blank ? 14 : 9) || faces(b, p, q, len)) return;
    const at = (t) => [p[0] + dx * t + (dy / len) * 0.06, p[1] + dy * t - (dx / len) * 0.06];
    for (let k = 1; k < bays; k += 3) { const from = at(k / bays); addWalls(out, [[from, at((k + 1) / bays)]], b.top - 9.9, b.top - 0.05, tint, { from: b.top, storey: 3.3, other: (c) => (c === from ? null : none) }); }
  });
}
// A tiled roof made of sloping rings, worked out by tools/build_map.py.
// Pale caps run along the ridges, and a flat middle is bare concrete.
function tiledRoof(caps, out, flat, parts, eaves) {
  const seen = new Set();
  for (const rings of parts) {
    const { tris } = triangles(rings), pts = rings.flat(), high = Math.max(...pts.map((p) => p[2]));
    if (high - Math.min(...pts.map((p) => p[2])) < 0.05) { addFlat(flat, rings, high, true, new THREE.Color('#cbc4b6')); continue; }
    // The tiles run down the slope: u goes along the eaves, v up to the ridge.
    let low = null;
    for (const r of rings) r.forEach((p, i) => { const q = r[(i + 1) % r.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (Math.abs(p[2] - q[2]) < 0.05 && p[2] < high - 0.1 && (!low || l > low.l)) low = { l, x: (q[0] - p[0]) / l, y: (q[1] - p[1]) / l }; });
    low ??= { x: 1, y: 0 };
    for (const r of rings) r.forEach((p, i) => {
      const q = r[(i + 1) % r.length], key = `${Math.round((p[0] + q[0]) / 1.2)},${Math.round((p[1] + q[1]) / 1.2)}`;
      if ((p[2] < eaves + 0.3 && q[2] < eaves + 0.3) || seen.has(key) || Math.hypot(q[0] - p[0], q[1] - p[1]) < 1.6) return;
      seen.add(key);
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (-(q[1] - p[1]) / l) * 0.2, ny = ((q[0] - p[0]) / l) * 0.2, k = caps.pos.length / 3;
      for (const [c, s] of [[p, 1], [p, -1], [q, 1], [q, -1]]) { caps.pos.push(c[0] + nx * s, c[2] + 0.12, -(c[1] + ny * s)); caps.uv.push(0, 0); }
      caps.idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    });
    for (const t of tris) {
      const k = out.pos.length / 3;
      for (const i of t) { const [x, y, h] = pts[i]; out.pos.push(x, h, -y); out.uv.push((x * low.x + y * low.y) / 6, (x * -low.y + y * low.x) / 6); }
      out.idx.push(k, k + 1, k + 2);
    }
  }
}
// The long timber roof of The Wave rises and falls along its length.
const waveArch = (ring, z) => { const m = box(ring), c = Math.cos(m.a), s = Math.sin(m.a); return (x, y) => z + 11 * Math.sin(Math.PI * Math.max(0, Math.min(1, ((x - m.x) * c + (y - m.y) * s) / (2 * m.l) + 0.5))); };
function waveRoof(kit, ring, z) {               // one long curve from end to end, on timber beams
  const m = box(ring), c = Math.cos(m.a), s = Math.sin(m.a), n = 30, arch = waveArch(ring, z), at = (i, h) => { const u = (i / n - 0.5) * 2 * (m.l + 1), x = m.x + u * c, y = m.y + u * s; return [x, y, arch(x, y) + h]; };
  for (let i = 0; i < n; i++) { kit.bar('#8f969d', at(i, 0.7), at(i + 1, 0.7), m.w * 2 + 3, {}, 0.35); kit.bar('#a98a60', at(i, 0.25), at(i + 1, 0.25), m.w * 2 + 2.4, {}, 0.55); }
}
// The Jurong Region Line: concrete decks on piers.
function railway(campus, kit) {
  for (const line of campus.rail) for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
    const low = (p, d, h) => [p[0] + nx * d, p[1] + ny * d, p[2] + h];
    kit.bar('#c6c8c4', low(a, 0, -0.8), low(b, 0, -0.8), 4.6, {}, 1.6);
    for (const d of [-2.4, 2.4]) kit.bar('#d6d8d4', low(a, d, 0.2), low(b, d, 0.2), 0.25, {}, 1.8);
  }
  for (const [x, y, low, high] of campus.piers) { kit.add(CYL, '#bfc1bc', x, y, (low + high) / 2 - 1.2, 0.95, high - low, 0.95); kit.box('#bfc1bc', x, y, high - 2.6, 3.6, 2.2, 1.2); }
}

// Pushes an anticlockwise outline outwards by d.
const grow = (r, d) => r.map((p, i) => {
  const a = r[(i + r.length - 1) % r.length], b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [p[0] + ((b[1] - a[1]) / l) * d, p[1] - ((b[0] - a[0]) / l) * d];
});
const area = (r) => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
// The tightest box round an outline: centre, half length, half width, direction of the long side.
function box(r) {
  let best = null;
  r.forEach((p, i) => {
    const q = r[(i + 1) % r.length], a = Math.atan2(q[1] - p[1], q[0] - p[0]), c = Math.cos(a), s = Math.sin(a);
    const u = r.map(([x, y]) => x * c + y * s), v = r.map(([x, y]) => y * c - x * s);
    const u0 = Math.min(...u), u1 = Math.max(...u), v0 = Math.min(...v), v1 = Math.max(...v), size = (u1 - u0) * (v1 - v0);
    if (!best || size < best.size - 0.01) {
      const m = (u0 + u1) / 2, k = (v0 + v1) / 2, long = u1 - u0 >= v1 - v0;
      best = { size, x: m * c - k * s, y: m * s + k * c, l: Math.max(u1 - u0, v1 - v0) / 2, w: Math.min(u1 - u0, v1 - v0) / 2, a: long ? a : a + Math.PI / 2 };
    }
  });
  return best;
}
function hipRoof(out, ring, z, rise, eave) {
  const b = typeof ring.l === 'number' ? ring : box(ring), c = Math.cos(b.a), s = Math.sin(b.a), L = b.l + eave, W = b.w + eave, r = Math.min(rise, W * 0.75), ridge = Math.max(0.2, L - W);
  const P = (u, v, h) => [b.x + u * c - v * s, h, -(b.y + u * s + v * c)];
  const A = P(-L, -W, z), B = P(L, -W, z), C = P(L, W, z), D = P(-L, W, z), E = P(-ridge, 0, z + r), F = P(ridge, 0, z + r);
  for (const [face, w] of [[[A, B, F, E], L], [[C, D, E, F], L], [[B, C, F], W], [[D, A, E], W]]) {
    const k = out.pos.length / 3;
    for (const p of face) out.pos.push(...p);
    (face.length === 4 ? [[0, 0], [w, 0], [w - 1, 2], [1, 2]] : [[0, 0], [w, 0], [w / 2, 2]]).forEach((t) => out.uv.push(...t));
    out.idx.push(k, k + 1, k + 2); if (face.length === 4) out.idx.push(k, k + 2, k + 3);
  }
}
function pavilion(kit, ring, z, pitched) {
  const b = box(ring), r = Math.min(b.w, 3.2);
  hipRoof(pitched['#3f7f78'] ??= bucket(), { ...b, l: r, w: r * 0.98 }, z + 3.1, 2.2, 0.9);
  for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; kit.add(CYL, '#b3302c', b.x + Math.cos(a) * r * 0.85, b.y + Math.sin(a) * r * 0.85, z + 1.6, 0.17, 3.2, 0.17); }
  kit.add(CYL, '#c9c4ba', b.x, b.y, z + 0.1, r * 1.15, 0.4, r * 1.15);
}
const CYL = new THREE.CylinderGeometry(1, 1, 1, 24);

// Red brick wings with white trim on a stone base, and a white hall with verandas in the middle, all under green tiled roofs.
function heritageCentre(kit, ring, b, walls, pitched) {
  const m = box(ring), roof = (pitched[SLATE] ??= bucket()), c = Math.cos(m.a), s = Math.sin(m.a), at = (u, v) => [m.x + u * c - v * s, m.y + u * s + v * c];
  const rect = (l, w) => [[-l, -w], [l, -w], [l, w], [-l, w]].map(([u, v]) => at(u, v));
  const plain = (walls.plain ??= bucket()), cream = new THREE.Color('#f4f0e6');
  addWalls(plain, [grow(ring, 0.2)], b.low, b.ground + 1.1, new THREE.Color('#a39b90')); addWalls(plain, [grow(ring, 0.25)], b.top - 0.9, b.top, cream);
  const mid = rect(9, m.w + 1.5), front = m.w + 1.5;
  addWalls(plain, [mid], b.low, b.top + 5, cream);
  hipRoof(roof, { ...m, l: 9, w: front }, b.top + 5, 4, 2);
  addWalls(plain, [rect(5.5, m.w * 0.6)], b.top + 6, b.top + 11, cream);
  hipRoof(roof, { ...m, l: 5.5, w: m.w * 0.6 }, b.top + 11, 4, 1.6);
  for (const d of [-1, 1]) {
    const face = (u, out, h, w, thick, tall, color) => kit.box(color, ...at(u, d * (front + out)), h, w, thick, tall, m.a), porch = b.ground + 4.4;
    for (const u of [-6.6, -3.9, -1.5, 1.5, 3.9, 6.6]) face(u, 2.4, b.ground, 0.5, 0.5, porch - b.ground, '#a8332a');            // the porch: red columns under a green roof
    face(0, 1.5, porch, 16, 3.2, 0.5, '#f6f3ea'); face(0, 1.6, porch + 0.5, 17, 3.8, 0.35, '#3f7a5c'); face(0, 1.3, porch + 0.85, 16, 2.6, 0.4, '#3f7a5c');
    face(0, 0.1, b.ground + 0.6, 2.6, 0.2, 3, '#5d1c18'); for (const u of [-5.2, 5.2]) face(u, 0.06, b.ground + 1.2, 2, 0.14, 2.2, '#3b4a52');
    for (const h of [porch + 1.2, b.top + 0.9]) {                 // white verandas with red railings
      face(0, 0.06, h + 0.3, 16.6, 0.12, 2.7, '#5a6468'); for (const u of [-8.4, -5.6, -2.8, 0, 2.8, 5.6, 8.4]) face(u, 0.5, h, 0.42, 0.42, 3.2, '#fbfaf5');
      face(0, 0.6, h, 17.4, 0.12, 0.8, '#b8493c'); face(0, 0.5, h - 0.35, 18, 1.1, 0.35, '#fbfaf5'); face(0, 0.5, h + 3.2, 18, 1.1, 0.4, '#fbfaf5');
    }
    face(0, 0.8, b.top + 4.5, 18.6, 1.4, 0.3, '#3f7a5c');
    for (let i = 0; i < 4; i++) face(0, 3.4 + i * 0.45, b.ground - 0.6, 7 + i * 0.8, 0.45, 1.2 - i * 0.28, '#cfc8bb');           // steps
  }
}
function adminGlass(scene, ring, b) {
  const m = box(ring), g = new THREE.Mesh(new THREE.PlaneGeometry(m.l * 1.5, b.top - b.ground - 5), new THREE.MeshLambertMaterial({ map: wallTexture('glass').clone(), color: '#8fd0d8' }));
  g.material.map.repeat.set(9, 5);
  const a = m.a, side = Math.sin(a) > 0 ? 1 : -1;       // the glass faces south-east, over the hill
  const nx = Math.sin(a) * side, ny = -Math.cos(a) * side;
  g.position.set(m.x + nx * (m.w + 0.15), (b.top + b.ground) / 2 + 0.6, -(m.y + ny * (m.w + 0.15)));
  g.rotation.y = Math.atan2(nx, -ny); scene.add(g);
}
const axis = (ring) => { const v = ring.map((p) => p[0] * 0.75 - p[1] * 0.66); return [Math.min(...v), Math.max(...v)]; };
function sweptRoof(ring, top) {
  const [lo, hi] = axis(ring);
  return (x, y) => { const t = (x * 0.75 - y * 0.66 - lo) / (hi - lo); return top - 6 + 8 * t * t + 2 * Math.sin(t * Math.PI); };
}
function sweptEaves(tops, rings, top) {
  const cx = rings[0].reduce((s, p) => s + p[0], 0) / rings[0].length, cy = rings[0].reduce((s, p) => s + p[1], 0) / rings[0].length;
  addFlat(tops, [rings[0].map(([x, y]) => [cx + (x - cx) * 1.07, cy + (y - cy) * 1.07])], (x, y) => top(x, y) + 0.7, true, new THREE.Color('#8b9398'));
}
function arcTerraces(kit, ring, b) {
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length], dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy);
    if (len < 1) continue;
    for (const [h, out, c] of [[-4.2, 1.6, '#f1ece4'], [-8.4, 2.4, '#f1ece4'], [-12.6, 3.2, '#f1ece4']]) {
      if (b.top + h < b.low + 2) continue;
      const x = (p[0] + q[0]) / 2 + (dy / len) * out * 0.5, y = (p[1] + q[1]) / 2 - (dx / len) * out * 0.5, a = Math.atan2(dy, dx);
      kit.box(c, x, y, b.top + h - 0.4, len + 0.4, out, 0.7, a); kit.box('#5f9a45', x, y, b.top + h + 0.3, len, out * 0.8, 0.5, a);
    }
  }
}
// White lift and stair towers on the long blocks, with the block's name on them.
function stairCores(scene, kit, ring, b) {
  const m = box(b.around ?? ring), c = Math.cos(m.a), s = Math.sin(m.a), n = Math.max(2, Math.round((m.l * 2) / 60));
  const label = canvasTexture(128, 128, (g) => { g.fillStyle = '#eceeed'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#5b6670'; g.font = '700 76px Overpass, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(b.sign, 64, 70); });
  for (let i = 0; i < n; i++) {
    const u = -m.l + ((i + 0.5) * m.l * 2) / n;
    for (const v of [-1, 1]) {
      const x = m.x + u * c - v * (m.w - 1.4) * s, y = m.y + u * s + v * (m.w - 1.4) * c;
      kit.box('#eef0ee', x, y, b.low, 6.5, 4.6, b.top + 4.6 - b.low, m.a);
      const g = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), lambert({ map: label }));
      g.position.set(x - v * 2.36 * s, b.top + 2.6, -(y + v * 2.36 * c)); g.rotation.y = m.a + (v > 0 ? Math.PI : 0); scene.add(g);
    }
  }
}
// The library: strong white rings standing out from the round wall.
function bandedDrum(kit, ring, b) {
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length], dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy);
    if (len < 0.2) return;
    for (let h = b.top; h > b.ground; h -= FLOOR) kit.box('#f3f4f2', (p[0] + q[0]) / 2 + (dy / len) * 0.4, (p[1] + q[1]) / 2 - (dx / len) * 0.4, h - 1.2, len + 0.5, 1, 1.7, Math.atan2(dy, dx));
  });
}
// Pale coping and a handrail along the edge of the art school's lawn roof.
function lawnEdge(kit, ring, top) {
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length], a = [p[0], p[1], top(...p)], b = [q[0], q[1], top(...q)];
    kit.bar('#c4c3bb', [a[0], a[1], a[2] + 0.15], [b[0], b[1], b[2] + 0.15], 0.75, null, 0.5);
    kit.bar('#8d9594', [a[0], a[1], a[2] + 1.25], [b[0], b[1], b[2] + 1.25], 0.06);
    kit.box('#8d9594', a[0], a[1], a[2] + 0.3, 0.06, 0.06, 0.95);
  });
}
// The art school wraps round a paved yard with a shallow pool and palms.
function artSchoolYard(campus, kit) {
  const oval = (x, y, l, w, a) => Array.from({ length: 28 }, (_, i) => { const t = (i / 28) * Math.PI * 2, u = Math.cos(t) * l, v = Math.sin(t) * w; return [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)]; });
  campus.ground.flag.push([oval(311, 432, 27, 16, 0.62)]);
  campus.ground.water.push([oval(314, 436, 17, 8, 0.62)]);
  // Level the yard, and mark it as paving.
  const t = campus.terrain, yard = oval(311, 432, 33, 21, 0.62), within = [];
  for (let j = 0; j < t.ny; j++) for (let i = 0; i < t.nx; i++) if (insideRings([yard], t.x + i * t.step, t.y + j * t.step)) within.push(j * t.nx + i);
  const level = within.reduce((s, k) => s + t.cm[k], 0) / within.length;
  for (const k of within) t.cm[k] = level;
  for (let x = 275; x < 350; x += campus.cell) for (let y = 400; y < 465; y += campus.cell) if (insideRings([oval(311, 432, 27, 16, 0.62)], x, y) && campus.cost[campus.index(x, y)] > 2) campus.cost[campus.index(x, y)] = 1.3;
  for (const [x, y] of [[297, 418], [306, 419], [330, 434], [336, 444]]) campus.trees.push([x, y, 0.95, 2]);
  const pool = oval(314, 436, 18.5, 9.5, 0.62);           // trees in the pool stand in round planters
  for (const [x, y] of campus.trees) if (insideRings([pool], x, y)) { kit.add(CYL, '#b9b7ae', x, y, level / 100 + 0.2, 1.7, 0.6, 1.7); for (let k = 0; k < 7; k++) bush(kit, x + Math.cos(k * 0.9), y + Math.sin(k * 0.9), level / 100 + 0.4, 0.75, k); }
}
// Gaia's timber frame stands in front of the glass: upright fins all the way round, under a pale roof edge.
function timberFins(kit, ring, b) {
  gaiaPorch(kit);
  ring.forEach((p, i) => {
    if (gaiaEnd(p, ring[(i + 1) % ring.length])) return;
    const q = ring[(i + 1) % ring.length], dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy), a = Math.atan2(dy, dx), n = Math.max(1, Math.round(len / 2.6));
    for (let k = 0; k < n; k++) kit.box('#c08a55', p[0] + (dx * (k + 0.5)) / n + (dy / len) * 0.22, p[1] + (dy * (k + 0.5)) / n - (dx / len) * 0.22, b.ground + 0.2, 0.2, 0.44, b.top - b.ground - 0.2, a);
    for (let h = b.top - FLOOR; h > b.ground + 2; h -= FLOOR) kit.box('#a8733f', (p[0] + q[0]) / 2 + (dy / len) * 0.25, (p[1] + q[1]) / 2 - (dx / len) * 0.25, h, len, 0.4, 0.16, a);
    kit.bar('#d6cbb8', [p[0], p[1], b.top + 1], [q[0], q[1], b.top + 1], 0.9, null, 0.35);
  });
}
// The ends of Gaia's two wings, north and south, are plain white walls with a few small windows.
const gaiaEnd = (p, q) => Math.abs(p[0] - q[0]) > 8 && ((p[1] > -298 && q[1] > -298) || (Math.max(p[1], q[1]) < -455 && q[0] - p[0] > 12));
// The way in from Nanyang Avenue: a flat timber roof on rows of timber posts, with broad stone steps down to the road.
function gaiaPorch(kit) {
  const x0 = 253, x1 = 268.5, y0 = -386, y1 = -364, floor = land(255, -375) + 0.15, h = floor + 5.4;
  kit.box('#c9c4b8', (x0 + x1) / 2, (y0 + y1) / 2, floor - 2.4, x1 - x0, y1 - y0, 2.4);
  kit.box('#b9804c', (x0 + x1) / 2, (y0 + y1) / 2, h, x1 - x0 + 1.4, y1 - y0 + 1.4, 0.5); kit.box('#8f9290', (x0 + x1) / 2, (y0 + y1) / 2, h + 0.5, x1 - x0 + 1, y1 - y0 + 1, 0.12);
  for (let y = y0 + 1; y <= y1; y += 2) kit.box('#a87241', (x0 + x1) / 2, y, h - 0.4, x1 - x0, 0.2, 0.4);
  for (let x = x0 + 5; x <= x1; x += 4.6) for (let y = y0 + 1; y <= y1; y += 4) kit.box('#b9804c', x, y, floor, 0.42, 0.42, h - floor);
}
// Air conditioning units and water tanks on the flat roofs.
function rooftop(kit, rings, z, panels, seed) {
  const r = rings[0], xs = r.map((p) => p[0]), ys = r.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, d = Math.max(...ys) - y0, turn = box(r).a;
  let left = Math.min(9, Math.round(area(r) / 260));
  for (let i = 0; i < 60 && left > 0; i++) {
    const x = x0 + noise(seed * 13 + i) * w, y = y0 + noise(seed * 7 + i * 3 + 0.5) * d;
    if (![[0, 0], [2.6, 0], [-2.6, 0], [0, 2.6], [0, -2.6]].every(([a, b]) => insideRings(rings, x + a, y + b)) || panels.some((p) => Math.abs(p[0] - x) < 7 && Math.abs(p[1] - y) < 7)) continue;
    left--;
    if (i % 5 === 4) { kit.add(CYL, '#d3d6d4', x, y, z + 1, 1.3, 2, 1.3); continue; }
    kit.box('#c3c7c5', x, y, z + 0.15, 2.6, 1.3, 1.25, turn); kit.box('#8f9695', x, y, z, 2.9, 1.6, 0.15, turn);
    for (const u of [-0.65, 0.65]) kit.add(CYL, '#4c5355', x + Math.cos(turn) * u, y + Math.sin(turn) * u, z + 1.42, 0.5, 0.06, 0.5);
  }
}
// The art school's roof is a lawn that rises from the ground and comes back down.
function rampedRoof(ring, z) {
  const xs = ring.map((p) => p[0] + p[1]), lo = Math.min(...xs), hi = Math.max(...xs);
  return (x, y) => z + 2 + 15 * Math.sin((Math.PI * (x + y - lo)) / (hi - lo));
}

// ---- North Spine: an open deck between two terraced buildings ----------------------
function northSpine(scene, campus, kit) {
  const Z = 4.3, W = '#f1f2ef', TOP = 18.5, H = 3.7;
  for (const b of campus.bars) {
    const s = Math.sign(b.x0 - b.x1), long = b.y1 - b.y0, mid = (b.y0 + b.y1) / 2;      // s points away from the deck
    for (let k = 0; k < 3; k++) {
      const h = Z + 3.8 + k * H, front = b.x1 + s * k * 1.7, depth = Math.abs(b.x0 - front);
      if (depth < 1) continue;
      kit.box('#33434f', front + s * (depth / 2 + 1.1), mid, h, depth - 1.1, long, H, 0);            // shaded rooms behind
      kit.box(W, front + s * (depth / 2), mid, h - 0.35, depth, long, 0.5, 0);                        // floor slab
      kit.box(W, front + s * 0.2, mid, h, 0.4, long, 1.15, 0);                                        // front ledge
      for (const e of [b.y0 - 0.2, b.y1 + 0.2]) kit.box(W, front + s * depth / 2, e, h - 0.35, depth + 0.5, 0.6, H + 0.6, 0);      // end walls
      kit.box('#5c9440', front + s * 0.75, mid, h + 0.7, 0.7, long - 1, 0.75, 0);                     // plants on it, with pink bougainvillea between
      for (let y = b.y0 + 2, i = 0; y < b.y1 - 1; y += 2.6, i++) if (noise(i * 3.7 + k * 11 + mid) > 0.45) kit.add(LEAF, ['#c2407f', '#d05a93', '#a8346c'][i % 3], front + s * 0.55, y, h + 1.4, 0.75, 0.42, 1.1, i);
    }
    const back = b.x1 + s * 2 * 1.7;
    kit.box(W, (back + b.x0) / 2, mid, 19.2, Math.abs(b.x0 - back) + 1.5, long, 0.7, 0);
    // slanted concrete fins, the most recognisable thing about the spine
    for (let y = b.y0 + 4; y < b.y1; y += 4) {
      if (b.towers.some((t) => Math.abs(y - t) < 5)) continue;
      kit.bar(W, [b.x1 - s * 0.5, y, Z + 3.7], [b.x1 + s * 3.6, y, 19.6], 0.42, null, 1.5);
    }
    for (const [x, y] of campus.fins) if (Math.abs(x - b.x1) < 6) kit.bar(W, [x - s * 0.5, y, Z], [b.x1 + s * 0.6, y, Z + 4.4], 0.5, null, 1);
    for (const y of b.towers) {
      kit.add(CYL, '#eceeeb', b.x1, y, (TOP + 4 + Z) / 2, 4.2, TOP + 4 - Z, 4.2);
      kit.box('#eceeeb', b.x1 + s * 5, y, Z, 10, 7.6, TOP + 3 - Z, 0);
      for (let h = Z + 0.6; h < TOP + 3; h += 0.5) kit.box('#9da09f', b.x1 - s * 4.05, y, h, 0.5, 1.5, 0.28, 0);   // ribbed strip
    }
    // walls of the lecture theatres, with their big blue numbers
    for (const [name, y0, y1] of b.lts) {
      const num = canvasTexture(256, 340, (g) => {
        g.fillStyle = '#2a5c9e'; g.fillRect(0, 0, 256, 340); g.fillStyle = '#fff';
        g.beginPath(); g.moveTo(256, 0); g.lineTo(256, 130); g.lineTo(130, 0); g.fill();
        g.font = '700 84px Overpass, Arial, sans-serif'; g.fillText('LT', 14, 84); g.font = '700 190px Overpass, Arial, sans-serif'; g.fillText(name.slice(2).padStart(2, '0'), 14, 306, 232);
      });
      for (const y of [y0 - 4, y1 + 4]) {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.2), lambert({ map: num, emissive: '#ffffff', emissiveMap: num, emissiveIntensity: 0.25 }));
        p.position.set(b.wall - s * 0.06, Z + 1.75, -y); p.rotation.y = s < 0 ? -Math.PI / 2 : Math.PI / 2; scene.add(p);
      }
    }
  }
  const w = bucket(), white = new THREE.Color('#eef0ed');
  for (const r of campus.walls) addWalls(w, [r], Z, Z + 3.9, white);
  scene.add(toMesh(w, lambert({ vertexColors: true, side: THREE.DoubleSide, emissive: '#eef0ed', emissiveIntensity: 0.12 }), { cast: true }));
  // Gardens in the car park, open to the sky through the deck above.
  for (const r of campus.planters) {
    const [x0, x1] = [Math.min(...r.map((p) => p[0])), Math.max(...r.map((p) => p[0]))], [y0, y1] = [Math.min(...r.map((p) => p[1])), Math.max(...r.map((p) => p[1]))];
    const x = (x0 + x1) / 2, y = (y0 + y1) / 2;
    for (const v of [y0 + 0.2, y1 - 0.2]) kit.box(W, x, v, 0, x1 - x0, 0.4, 0.8);
    for (const u of [x0 + 0.2, x1 - 0.2]) kit.box(W, u, y, 0, 0.4, y1 - y0, 0.8);
    kit.box('#4f8a3c', x, y, 0, x1 - x0 - 0.8, y1 - y0 - 0.8, 0.6);
    for (let i = 0; i < 26; i++) bush(kit, x0 + 1.4 + noise(i + y) * (x1 - x0 - 2.8), y0 + 1.4 + noise(i * 3 + y) * (y1 - y0 - 2.8), 0.6, 0.7 + noise(i * 7) * 0.7, i);
    for (let v = y0 + 4; v < y1 - 2; v += 7) {       // slim trees that rise past the deck
      const h = 6.5 + noise(v) * 2.5, u = x + (noise(v + 3) - 0.5) * 3;
      kit.bar('#7b6650', [u, v, 0.5], [u, v, h], 0.22);
      for (let k = 0; k < 6; k++) kit.add(LEAF, ['#4f8f3a', '#5f9f44', '#6ba84b'][k % 3], u + Math.cos(k * 2.1) * 1.2, v + Math.sin(k * 2.1) * 1.2, h - 0.6 + noise(k + v) * 1.6, 1.5, 1.1, 1.5, k);
    }
  }
  // Tan Chin Tuan Lecture Theatre: its name, a dark glass entrance and the flagpoles in front.
  const name = canvasTexture(1024, 96, (g) => {
    g.fillStyle = '#f4f4f1'; g.fillRect(0, 0, 1024, 96); g.fillStyle = '#28609f';
    g.font = '600 62px Overpass, Arial, sans-serif'; g.textBaseline = 'middle'; g.fillText('Tan Chin Tuan Lecture Theatre', 20, 50, 984);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.3), lambert({ map: name })); sign.position.set(-19, 8.6, 42.75); scene.add(sign);
  kit.box('#24313a', -6, -42.4, 1.9, 24, 0.5, 4.2); kit.box(W, -6, -43.4, 6.1, 27, 3.4, 0.8);
  for (let x = -17; x <= 5; x += 2) kit.box('#c9d0d2', x, -42.7, 1.9, 0.12, 0.12, 4.2);
  for (const [c, x] of [['#d8303a', 4], ['#c8354a', 7], ['#28447e', 10]]) { kit.box('#dfe3e4', x, -58.2, 0, 0.12, 0.12, 11); kit.box(c, x + 1.1, -58.2, 9.2, 2, 0.05, 1.3); }
  arched(scene, kit, -38, -31, 12, 17.5, 15, Z);
  // The curved white bridge between two round towers, on two levels
  for (const h of [Z + 4.1, Z + 7.9]) for (let i = 0; i < 12; i++) {
    const p = (k) => [-52 + (k / 12) * 34, 68 - 5 * Math.sin((k / 12) * Math.PI)], [a, d] = [p(i), p(i + 1)];
    kit.bar(W, [...a, h], [...d, h], 3, null, 0.4);
    for (const o of [-1.45, 1.45]) kit.bar(W, [a[0], a[1] + o, h + 0.65], [d[0], d[1] + o, h + 0.65], 0.14, null, 1);
  }
  // benches under the arcades
  for (const b of campus.bars) { const s = Math.sign(b.x0 - b.x1); for (const [, y0, y1] of b.lts) { const y = (y0 + y1) / 2; kit.box('#4b5157', b.x1 + s * 3.2, y, Z + 0.68, 0.8, 2.2, 0.08); kit.box('#4b5157', b.x1 + s * 3.2, y, Z, 0.2, 1.4, 0.7); for (const o of [-0.85, 0.85]) kit.box('#4b5157', b.x1 + s * 3.2 + o, y, Z + 0.4, 0.35, 2, 0.07); } }
}
// A curved white canopy on a steel frame.
function arched(scene, kit, x, y, half, deep, top, foot) {
  const R = half * 1.35, at = (u) => top - R + Math.sqrt(R * R - u * u), roof = bucket(), white = new THREE.Color('#f1f0ea');
  for (let i = 0; i <= 16; i++) { const u = (i / 8 - 1) * half; for (const v of [-deep, deep]) { roof.pos.push(x + u, at(u), -(y + v)); roof.uv.push(0, 0); roof.col.push(white.r, white.g, white.b); } if (i) { const k = i * 2; roof.idx.push(k - 2, k, k - 1, k, k + 1, k - 1); } }
  scene.add(toMesh(roof, lambert({ vertexColors: true, side: THREE.DoubleSide, emissive: '#f1f0ea', emissiveIntensity: 0.18 }), { cast: true }));
  for (let v = -deep; v <= deep; v += deep / 3) for (let i = -4; i < 4; i++) {
    const u = (i * half) / 4.05, w = ((i + 1) * half) / 4.05, m = (u + w) / 2;
    kit.bar('#a9a498', [x + u, y + v, at(u) - 0.3], [x + w, y + v, at(w) - 0.3], 0.16);
    kit.bar('#a9a498', [x + u, y + v, at(u) - 0.3], [x + m, y + v, at(m) - 1.3], 0.1); kit.bar('#a9a498', [x + m, y + v, at(m) - 1.3], [x + w, y + v, at(w) - 0.3], 0.1);
  }
  for (const u of [-half, half]) for (const v of [-deep, deep]) kit.box('#eceeed', x + u * 0.98, y + v, foot, 0.4, 0.4, at(half) - foot);
}
const LEAF = new THREE.IcosahedronGeometry(1, 1);
function bush(kit, x, y, z, r, i = 0) { kit.add(LEAF, ['#4f8f3a', '#5f9f44', '#3f7d36', '#76a84a'][Math.abs(i) % 4], x, y, z + r * 0.35, r, r * 0.8, r, i); }

function table(kit, x, y, z, seat, turn = 0) {
  if (seat === '#3f7fc4') {                                   // a long white table with blue seats fixed to the floor
    const c = Math.cos(turn), s = Math.sin(turn), at = (u, v) => [x + c * u - s * v, y + s * u + c * v];
    kit.box('#f3f4f2', x, y, z + 0.72, 0.72, 2.3, 0.06, turn); kit.box('#83898c', x, y, z, 0.1, 1.5, 0.72, turn);
    for (const u of [-0.72, 0.72]) for (const v of [-0.75, 0, 0.75]) { kit.box('#6a7074', ...at(u, v), z, 0.08, 0.08, 0.42, turn); kit.box(seat, ...at(u, v), z + 0.42, 0.42, 0.46, 0.07, turn); kit.box(seat, ...at(u * 1.28, v), z + 0.5, 0.06, 0.46, 0.34, turn); }
    return;
  }
  if (seat === '#e0356f') {                                   // Koufu: long pale timber tables, pink chairs with black frames
    kit.box('#dcc7a4', x, y, z + 0.72, 1.9, 0.8, 0.05); for (const u of [-0.6, 0.6]) kit.box('#2b2b2d', x + u, y, z, 0.07, 0.5, 0.72);
    for (const u of [-0.5, 0.5]) for (const s of [-1, 1]) {
      kit.box(seat, x + u, y + s * 0.72, z + 0.43, 0.42, 0.42, 0.05); kit.box(seat, x + u, y + s * 0.93, z + 0.52, 0.4, 0.04, 0.34);
      for (const k of [-0.2, 0.2]) { kit.box('#232325', x + u + k, y + s * 0.94, z, 0.04, 0.04, 0.9); kit.box('#232325', x + u + k, y + s * 0.54, z, 0.04, 0.04, 0.44); }
    }
    return;
  }
  if (seat === '#8ccf2e' || seat === '#efb63a') {             // white square tables with lime green or yellow chairs
    kit.box('#f6f6f2', x, y, z + 0.72, 1.15, 1.15, 0.05); kit.box('#9aa0a3', x, y, z, 0.09, 0.09, 0.72);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
      kit.box(seat, x + c * 0.92, y + s * 0.92, z + 0.42, 0.44, 0.44, 0.06, a); kit.box(seat, x + c * 1.14, y + s * 1.14, z + 0.48, 0.05, 0.42, 0.42, a);
      kit.box('#a7adb0', x + c * 0.92, y + s * 0.92, z, 0.36, 0.36, 0.03, a); kit.box('#a7adb0', x + c * 0.92, y + s * 0.92, z, 0.07, 0.07, 0.42, a);
    }
    return;
  }
  kit.add(CYL, '#f4f2ec', x, y, z + 0.74, 0.75, 0.07, 0.75); kit.add(CYL, '#6a7076', x, y, z + 0.36, 0.08, 0.72, 0.08);
  for (let i = 0; i < 4; i++) kit.add(CYL, seat, x + Math.cos(i * 1.57 + 0.7) * 1.2, y + Math.sin(i * 1.57 + 0.7) * 1.2, z + 0.22, 0.21, 0.44, 0.21);
}

// A small hatchback, seen from the side as a line of points (along, up) and then given its width. It faces along x.
const CAR = (() => {
  const side = (points, wide) => {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([u, h]) => new THREE.Vector2(u, h))), { depth: wide, bevelEnabled: false });
    return g.translate(0, 0, -wide / 2);
  };
  const join = (list) => {
    const pos = [], nor = [];
    for (const l of list) { const g = l.index ? l.toNonIndexed() : l; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
    return g;
  };
  const block = (u, v, h, l, w, t) => new THREE.BoxGeometry(l, t, w).translate(u, h, v), wheel = (u, v) => new THREE.CylinderGeometry(0.33, 0.33, 0.22, 10).rotateX(Math.PI / 2).translate(u, 0.33, v);
  return {
    body: join([side([[-2.08, 0.24], [2.08, 0.24], [2.14, 0.6], [1.95, 0.82], [1.05, 0.95], [-2.0, 0.98], [-2.14, 0.7]], 1.74), side([[-1.62, 1.44], [0.08, 1.44], [-0.12, 1.5], [-1.4, 1.5]], 1.38)]),
    glass: side([[-1.95, 0.96], [1.0, 0.94], [0.1, 1.45], [-1.62, 1.45]], 1.5),
    wheels: join([-1.32, 1.32].flatMap((u) => [wheel(u, -0.8), wheel(u, 0.8)])),
    front: join([-0.62, 0.62].map((v) => block(2.08, v, 0.64, 0.1, 0.34, 0.14))), back: join([-0.64, 0.64].map((v) => block(-2.08, v, 0.78, 0.12, 0.3, 0.2))),
  };
})();

// White lines and parked cars in the car parks.
function carParks(campus, kit) {
  const paint = ['#e8e9ea', '#2f3a46', '#9aa3aa', '#8f2f2c', '#2f5a86', '#c9ccce', '#4a4f54'];
  campus.bays.forEach(([x, y, z, a, car, open], i) => {
    const c = Math.cos(a), s = Math.sin(a), at = (u, v) => [x + u * c - v * s, y + u * s + v * c];
    if (!open) for (const v of [-1.25, 1.25]) kit.box('#eceff0', ...at(0, v), z, 4.8, 0.1, 0.02, a);
    if (!car) return;
    kit.add(CAR.body, paint[Math.floor(noise(i) * paint.length)], x, y, z, 1, 1, 1, a); kit.add(CAR.glass, '#1f2a32', x, y, z, 1, 1, 1, a); kit.add(CAR.wheels, '#1b1d1f', x, y, z, 1, 1, 1, a);
    kit.add(CAR.front, '#fff3d0', x, y, z, 1, 1, 1, a); kit.add(CAR.back, '#b3201b', x, y, z, 1, 1, 1, a);
  });
}

// ---- Covered walks -------------------------------------------------------------
function linkway(campus, kit) {
  for (let y = -148; y < -60; y += 2.2) for (const x of [-68, -54]) {
    const z = campus.land(x, y);
    if (campus.floorAt(x, y) || Math.abs(z) > 3) continue;
    bush(kit, x, y, z, 0.8 + noise(y) * 0.4, Math.round(y)); if (noise(y * 3) > 0.35) kit.add(LEAF, '#d77fb4', x + noise(y) - 0.5, y, z + 1, 0.45, 0.3, 0.45);
  }
}
// White roofs on green hoops, like the walkways beside Nanyang Avenue.
function coveredWalks(scene, campus) {
  const roof = bucket(), hoop = [], tint = new THREE.Color();
  for (const line of campus.covered) {
    if (flatWalk(line)) continue;                   // src/details.js draws those
    const [hx, hy] = line[0]; tint.set(hx > 380 && hx < 500 && hy > 560 && hy < 1100 ? '#a5614b' : hy > 226 && hy < 233 && hx > -90 && hx < -80 ? '#8f9396' : '#ffffff');       // Halls 8 to 11 have red roofs
    const pts = [];
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 4));
      for (let k = i === 1 ? 0 : 1; k <= n; k++) pts.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
    }
    let gap = true;                                  // no roof where there is already a ceiling
    pts.forEach((p, i) => {
      if (campus.ceiling(p[0], p[1]) < 99) { gap = true; return; }
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
      const z = campus.height(p[0], p[1]);
      hoop.push([p[0], p[1], z, Math.atan2(ny, nx)]);
      const base = roof.pos.length / 3;
      for (let k = 0; k <= 4; k++) { const t = k / 2 - 1; roof.pos.push(p[0] + nx * t * 1.9, z + 3.1 - t * t * 0.55, -(p[1] + ny * t * 1.9)); roof.uv.push(k, i); roof.col.push(tint.r, tint.g, tint.b); }
      if (!gap) for (let k = 0; k < 4; k++) roof.idx.push(base + k, base + k + 1, base + k - 5, base + k + 1, base + k - 4, base + k - 5);
      gap = false;
    });
  }
  scene.add(toMesh(roof, lambert({ color: '#dcdeda', vertexColors: true, side: THREE.DoubleSide }), { cast: true }));
  const arch = new THREE.TorusGeometry(1.7, 0.07, 6, 14, Math.PI).scale(1, 0.75, 1).translate(0, 1.72, 0);
  const add = (geo) => {
    const m = new THREE.InstancedMesh(geo, lambert({ color: '#3d5a50' }), hoop.length);
    hoop.forEach(([x, y, z, a], i) => { dummy.position.set(x, z, -y); dummy.rotation.set(0, a, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); });
    m.castShadow = true; m.computeBoundingSphere(); scene.add(m);
  };
  add(arch);
  for (const s of [-1.7, 1.7]) add(new THREE.CylinderGeometry(0.07, 0.07, 2, 6).translate(s, 0.75, 0));
}

// ---- The Hive: stacks of round, ribbed concrete rooms ---------------------------------
function hive(scene, { x, y, z, towers, columns }, kit) {
  const T = 3.95, tiers = [], slabs = [], decks = [];
  // Cast from soft moulds: uneven bands like layers of wet clay, each with a lit upper edge and a shadow below.
  const ribs = canvasTexture(1024, 256, (g) => {
    g.fillStyle = '#ddcdbb'; g.fillRect(0, 0, 1024, 256);
    for (let y = 0, i = 0; y < 256; i++) {
      const tall = 5 + Math.floor(noise(i) * 9);
      for (let x = -noise(i + 50) * 90, k = 0; x < 1024; k++) {
        const w = 50 + noise(i * 31 + k) * 190, t = noise(i * 17 + k * 5), rise = Math.round((noise(i * 3 + k * 11) - 0.5) * 3);
        g.fillStyle = t > 0.8 ? '#bba48e' : t > 0.45 ? '#e6d8c7' : t > 0.2 ? '#d5c3ae' : '#f2e8db'; g.fillRect(x, y + rise, w + 1, tall);
        g.fillStyle = 'rgba(255,250,240,.75)'; g.fillRect(x, y + rise, w, 1.4);
        g.fillStyle = 'rgba(74,50,36,.55)'; g.fillRect(x, y + rise + tall - 1.8, w, 1.8);
        x += w;
      }
      y += tall;
    }
    g.fillStyle = 'rgba(70,45,30,.45)'; g.fillRect(0, 0, 1024, 5); g.fillRect(0, 249, 1024, 7);
  }, true);
  ribs.repeat.set(3, 1);
  const heights = [6, 7, 5, 8, 6, 7, 8, 5, 7, 6, 8, 6];
  towers.forEach(([tx, ty, r], t) => {
    const n = heights[t % 12], a = Math.atan2(y - ty, x - tx), onLegs = t % 3 !== 0;
    for (let f = 0; f < n; f++) {
      const wide = r * (0.86 + 0.042 * f), h = z + f * T;
      if (f || !onLegs) tiers.push([tx, ty, wide, h + 0.35]);
      else {
        for (let k = 0; k < 5; k++) kit.bar('#bdb2a4', [tx + Math.cos(k * 1.26) * 3.3, ty + Math.sin(k * 1.26) * 3.3, h], [tx + Math.cos(k * 1.26 + 0.12) * 4, ty + Math.sin(k * 1.26 + 0.12) * 4, h + T + 0.3], 0.75);
        kit.add(CYL, '#cdb9a5', tx, ty, h + 0.45, 4.9, 0.9, 4.9); kit.add(CYL, '#548f3d', tx, ty, h + 1, 4.6, 0.5, 4.6); kit.add(CYL, '#a4623f', tx, ty, h + 2.2, 2.6, 4.4, 2.6, 0, 0, 0, { emissive: '#7a3f22', emissiveIntensity: 0.5 });
      }
      if (f) { slabs.push([tx, ty, wide * 0.9, h]); decks.push([tx + Math.cos(a) * 4.2, ty + Math.sin(a) * 4.2, r * 0.98, h]); }
    }
    if (!onLegs) for (let k = -3; k <= 3; k++) {              // hedge
      const b = Math.atan2(ty - y, tx - x) + k * 0.32; bush(kit, tx + Math.cos(b) * (r + 0.4), ty + Math.sin(b) * (r + 0.4), z, 0.8, k + 3);
    }
    // plants spilling out of the gaps between neighbouring stacks
    const w = towers[(t + 1) % towers.length], gx = (tx + w[0]) / 2, gy = (ty + w[1]) / 2, g = Math.atan2(gy - y, gx - x);
    if (Math.hypot(w[0] - tx, w[1] - ty) < 22) for (let f = 1; f < n; f++) for (let k = 0; k < 4; k++) bush(kit, gx + Math.cos(g) * (1.5 + noise(k + f)) - Math.sin(g) * (k - 1.5), gy + Math.sin(g) * (1.5 + noise(k + f)) + Math.cos(g) * (k - 1.5), z + f * T + noise(f * k + t) * 0.8, 0.9 + noise(f + k * 3) * 0.5, k + f);
    // gardens on top
    const top = z + n * T + 0.2;
    for (let k = 0; k < 11; k++) { const b = k * 0.9, d = r * (0.35 + 0.55 * noise(k + t)); bush(kit, tx + Math.cos(b) * d, ty + Math.sin(b) * d, top, 0.9 + noise(k * 5 + t) * 1.1, k + t); }
    for (let k = 0; k < 9; k++) { const b = k * 0.7 + t; kit.add(LEAF, '#5f9a3f', tx + Math.cos(b) * r * 1.1, ty + Math.sin(b) * r * 1.1, top - 0.6 - noise(k) * 1.6, 0.5, 1.2, 0.5); }
  });
  // Rough white columns carry the balconies.
  for (const [px, py] of columns) kit.bar('#cbc6bc', [px, py, z], [px + (px - x) * 0.05, py + (py - y) * 0.05, z + 4 * T], 0.75, { emissive: '#cbc6bc', emissiveIntensity: 0.15 });
  const drum = new THREE.LatheGeometry([[0, 0], [0.95, 0], [0.985, 0.1], [1, 0.5], [1.005, 0.9], [0.985, 1], [0, 1]].map(([a, b]) => new THREE.Vector2(a, b)), 36);
  const many = (geo, mat, list, place) => {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((q, i) => { dummy.rotation.set(0, i * 1.3, 0); place(q); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); });
    m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m);
  };
  many(drum, lambert({ color: '#f3e6d8', map: ribs, side: THREE.DoubleSide }), tiers, ([a, b, r, h]) => { dummy.position.set(a, h, -b); dummy.scale.set(r, T - 0.5, r); });
  many(CYL, lambert({ color: '#3a3532' }), slabs, ([a, b, r, h]) => { dummy.position.set(a, h + 0.1, -b); dummy.scale.set(r, 0.8, r); });
  // Balconies that ripple round the atrium, with dark railings and planting.
  many(CYL, lambert({ color: '#aaa69e', emissive: '#aaa69e', emissiveIntensity: 0.28 }), decks, ([a, b, r, h]) => { dummy.position.set(a, h + 0.12, -b); dummy.scale.set(r, 0.5, r); });
  const rail = new THREE.CylinderGeometry(1, 1, 1, 30, 1, true);
  const bars = canvasTexture(256, 32, (g) => { g.clearRect(0, 0, 256, 32); g.fillStyle = '#2b2b2a'; for (let i = 0; i < 256; i += 8) g.fillRect(i, 0, 3, 32); g.fillRect(0, 0, 256, 5); }, true);
  bars.repeat.set(8, 1);
  many(rail, lambert({ map: bars, alphaTest: 0.35, side: THREE.DoubleSide }), decks, ([a, b, r, h]) => { dummy.position.set(a, h + 0.87, -b); dummy.scale.set(r * 0.98, 1.05, r * 0.98); });
  // Stair and lift towers in the gaps between stacks, in red-brown concrete with line drawings pressed into it.
  const drawn = canvasTexture(512, 512, (g) => {
    g.fillStyle = '#9a6a52'; g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 128) { g.fillStyle = 'rgba(50,26,16,.5)'; g.fillRect(0, y, 512, 4); }
    g.strokeStyle = 'rgba(236,200,176,.75)'; g.lineWidth = 3; g.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const x = 64 + (i % 4) * 128, y = 66 + Math.floor(i / 4) * 128;
      g.beginPath();
      if (i % 5 === 0) for (let t = 0; t < 19; t += 0.3) g.lineTo(x + Math.cos(t) * t * 2.1, y + Math.sin(t) * t * 2.1);                                  // a shell
      else if (i % 5 === 1) for (const a of [0, 1.05, 2.1]) { g.moveTo(x + 40 * Math.cos(a), y + 40 * Math.sin(a)); g.ellipse(x, y, 40, 14, a, 0, 6.3); }        // an atom
      else if (i % 5 === 2) { g.moveTo(x, y + 44); g.lineTo(x, y - 40); for (let k = 0; k < 5; k++) for (const s of [-1, 1]) { g.moveTo(x, y + 28 - k * 15); g.quadraticCurveTo(x + s * 24, y + 22 - k * 15, x + s * (30 - k * 4), y + 4 - k * 15); } }      // a fern
      else if (i % 5 === 3) { g.arc(x, y, 34, 0, 6.3); for (let k = 0; k < 10; k++) { const a = k * 0.628; g.moveTo(x + Math.cos(a) * 40, y + Math.sin(a) * 40); g.lineTo(x + Math.cos(a) * 52, y + Math.sin(a) * 52); } }        // a sun
      else { g.moveTo(x - 44, y); g.quadraticCurveTo(x, y - 40, x + 30, y); g.quadraticCurveTo(x, y + 40, x - 44, y); g.moveTo(x + 30, y); g.lineTo(x + 50, y - 18); g.lineTo(x + 50, y + 18); g.closePath(); g.moveTo(x - 20, y - 4); g.arc(x - 23, y - 4, 3, 0, 6.3); }      // a fish
      g.stroke();
    }
  }, true);
  for (const i of [1, 5, 8]) {
    const [p, q] = [towers[i], towers[(i + 1) % towers.length]], a = Math.atan2((p[1] + q[1]) / 2 - y, (p[0] + q[0]) / 2 - x), top = Math.max(heights[i], heights[(i + 1) % 12]) * T;
    const core = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, top, 24), lambert({ map: drawn.clone() })); core.material.map.repeat.set(2, top / 9);
    core.position.set((p[0] + q[0]) / 2 + Math.cos(a) * 1.5, z + top / 2, -((p[1] + q[1]) / 2 + Math.sin(a) * 1.5)); core.castShadow = core.receiveShadow = true; scene.add(core);
  }
  // The bridge from B2 into Block S3.
  const b2 = z + 3 * 4.3; kit.bar('#b9b4aa', [x - 20, y + 18, b2], [x - 44, y + 34, b2], 0.6); kit.bar('#b9b4aa', [x - 21, y + 16, b2], [x - 45, y + 32, b2], 0.6); kit.bar('#b9b4aa', [x - 19, y + 20, b2], [x - 43, y + 36, b2], 0.6);
  for (const o of [-1, 1]) kit.bar('#33302d', [x - 20 + o * 1.5, y + 18 + o * 2.2, b2 + 1.2], [x - 44 + o * 1.5, y + 34 + o * 2.2, b2 + 1.2], 0.12);
}

const TREE_DETAIL = PHONE ? 55 : 95;                       // trees closer than this are drawn in full

// ---- Trees -------------------------------------------------------------------
// Smooth shading for a shape with few corners: light falls on it as if it were a ball.
function round(g) { g.setAttribute('normal', g.attributes.position.clone()); return g; }
function trees(scene, campus) {
  const blob = (parts) => {                 // several squashed spheres joined into one shape
    const pos = [], nor = [];
    for (const [px, py, pz, sx, sy] of parts) {
      const p = new THREE.IcosahedronGeometry(1, PHONE ? 1 : 2).attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.07 * Math.sin(x * 9 + y * 7 + z * 11), l = Math.hypot(x / sx, y / sy, z / sx);
        pos.push(px + x * sx * k, py + y * sy * k, pz + z * sx * k); nor.push(x / sx / l, y / sy / l, z / sx / l);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    return g;
  };
  const palm = () => {
    const pos = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 8) * Math.PI * 2 + (i > 7 ? 0.35 : 0), c = Math.cos(a), s = Math.sin(a), up = i > 7 ? 1 : 0, at = (r, y, w) => [c * r - s * w, y + up, s * r + c * w];
      const A = at(0, 7, 0), B = at(1.5, 7.5, 0.7), C = at(1.5, 7.5, -0.7), D = at(2.8 - up * 0.5, 6.2, 0);
      pos.push(...A, ...B, ...C, ...B, ...D, ...C);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    return g;
  };
  const cones = () => {                      // a tall conifer
    const pos = [];
    for (let i = 0; i < 8; i++) { const p = new THREE.ConeGeometry(2.7 - i * 0.29, 4.2, 9, 1, true).rotateY(i).translate(0, 4.6 + i * 2.1, 0).toNonIndexed().attributes.position; for (let k = 0; k < p.count; k++) pos.push(p.getX(k), p.getY(k), p.getZ(k)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
  };
  const kinds = [
    { crown: blob([[0, 6.6, 0, 2.9, 2.5], [1.6, 5.6, 0.9, 2.1, 1.8], [-1.5, 5.8, -0.9, 2.2, 1.9]]), trunk: 5.2, thick: 0.24, greens: ['#4a7f3c', '#578a42', '#3f7038'] },
    { crown: blob([[0, 9.2, 0, 3.8, 1.3], [4, 8.5, 1.2, 3.1, 1.05], [-3.9, 8.7, -1.2, 3.2, 1.05], [0.6, 8.4, -4.1, 3, 1], [-0.8, 8.3, 4.1, 3, 1], [6.2, 7.7, -2.4, 1.9, 0.7], [-6, 7.8, 2.6, 2, 0.7]]), limbs: true, trunk: 7, thick: 0.38, greens: ['#3f7237', '#4a7d3c', '#386632'] },
    { crown: palm(), trunk: 7, thick: 0.16, greens: ['#54873e', '#618f45'], flat: true },
    { flat: true, crown: cones(), trunk: 16, thick: 0.3, greens: ['#2f5a35', '#2a5232'] },
  ];
  // Rain trees fork low into long spreading branches.
  function limbs(k) {
    const pos = [], put = (g) => { const p = g.toNonIndexed().attributes.position; for (let i = 0; i < p.count; i++) pos.push(p.getX(i), p.getY(i), p.getZ(i)); };
    put(new THREE.CylinderGeometry(k.thick * 0.85, k.thick * 1.1, 4.5, 6).translate(0, 1.7, 0));
    for (let i = 0; i < 6; i++) put(new THREE.CylinderGeometry(0.07, 0.2, 5.6, 5).translate(0, 2.8, 0).rotateZ(-0.35 - (i % 3) * 0.2).translate(0, 3.6, 0).rotateY(i * 1.05));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
  }
  // Split into 160 m squares, so trees behind you cost nothing to draw.
  // Each square has a detailed set for close by and a simple one for far away.
  const squares = new Map();
  for (const t of campus.trees) {
    const i = Math.floor(t[0] / 160), j = Math.floor(t[1] / 160), k = `${i},${j}`;
    if (!squares.has(k)) squares.set(k, { x: i * 160 + 80, y: j * 160 + 80, list: [], near: new THREE.Group(), far: new THREE.Group() });
    squares.get(k).list.push(t);
  }
  const bark = lambert({ color: '#7d6853' }, 'bark'), color = new THREE.Color();
  const mats = kinds.map((k) => lambert({ side: k.flat ? THREE.DoubleSide : THREE.FrontSide }, 'leaf'));
  const trunks = kinds.map((k) => (k.limbs ? limbs(k) : new THREE.CylinderGeometry(k.thick * 0.7, k.thick, k.trunk + 1, 6).translate(0, k.trunk / 2 - 0.5, 0)));
  const undergrowth = lambert({ color: '#3f7a30' }, 'leaf');
  const simple = round(new THREE.IcosahedronGeometry(1, 0)), SHAPE = [[3.4, 3, 6], [6, 2, 8.4], [1.9, 1.2, 7], [2, 8, 11]];      // half width, half height, middle
  const put = (list, geo, mat, group, pose, tint, shade) => {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((t, i) => {
      const [x, y, s, kind] = t, greens = kinds[kind].greens;
      dummy.position.set(x, campus.land(x, y), -y); dummy.scale.setScalar(s); dummy.rotation.set(0, x * 3.1 + y, 0); pose?.(kind, s); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
      if (tint) m.setColorAt(i, color.set(greens[Math.abs(Math.round(x + y)) % greens.length]));
    });
    m.castShadow = m.receiveShadow = shade; m.computeBoundingSphere(); m.userData.tree = true; group.add(m);
  };
  for (const q of squares.values()) {
    kinds.forEach((k, kind) => {
      const list = q.list.filter((t) => t[3] === kind);
      if (!list.length) return;
      put(list, k.crown, mats[kind], q.near, null, true, true); put(list, trunks[kind], bark, q.near, null, false, true);
    });
    put(q.list, simple, mats[0], q.far, (kind, s) => { const [w, h, mid] = SHAPE[kind]; dummy.position.y += mid * s; dummy.scale.set(w * s, h * s, w * s); }, true, false);
    const wild = q.list.filter((t) => t[4]);            // ferns and bushes on the forest floor
    if (wild.length) put(wild, simple, undergrowth, q.near, (kind, s) => { const n = noise(dummy.position.x + dummy.position.z); dummy.position.x += Math.cos(n * 40) * 2; dummy.position.z += Math.sin(n * 40) * 2; dummy.position.y += 0.2; dummy.scale.set(0.9 + n * 0.6, 0.5 + n * 0.7, 1.1); }, false, false);
    q.near.visible = false; scene.add(q.near, q.far);
  }
  return (x, y, sight = 760) => {
    for (const q of squares.values()) {
      const d = Math.max(Math.abs(q.x - x), Math.abs(q.y - y)) - 80;       // metres to the edge of the square
      q.near.visible = d < TREE_DETAIL; q.far.visible = !q.near.visible && d < sight;
    }
  };
}

// ---- Tufts of grass round the player ---------------------------------------------
// There are only a few hundred, and they move along with you, so it looks like a whole campus of them.
function tufts(scene, campus) {
  const REACH = PHONE ? 13 : 20, GAP = PHONE ? 1.05 : 0.85, MOST = PHONE ? 420 : 1300, LAWN = 2;
  const pos = [], nor = [], col = [];
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, r = 0.05 + (i % 3) * 0.07, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.1 + (i % 4) * 0.035, w = 0.014, lean = 0.07 + (i % 2) * 0.05;
    pos.push(x - Math.sin(a) * w, 0, z + Math.cos(a) * w, x + Math.sin(a) * w, 0, z - Math.cos(a) * w, x + Math.cos(a) * lean, h, z + Math.sin(a) * lean);
    nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0); col.push(0.72, 0.72, 0.72, 0.72, 0.72, 0.72, 1.2, 1.2, 1.1);
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  const m = new THREE.InstancedMesh(g, lambert({ color: '#9ab86a', vertexColors: true, side: THREE.DoubleSide }, 'grass'), MOST);
  m.count = 0; m.receiveShadow = true; m.frustumCulled = false; m.userData.tree = true; scene.add(m);
  let at = [Infinity, Infinity];
  return (x, y, high) => {
    m.visible = high < 0.15;
    if (!m.visible || Math.hypot(x - at[0], y - at[1]) < 2) return;
    at = [x, y]; let n = 0;
    for (let i = Math.floor((x - REACH) / GAP); i <= (x + REACH) / GAP; i++) for (let j = Math.floor((y - REACH) / GAP); j <= (y + REACH) / GAP; j++) {
      const k = i * 57.3 + j * 131.7, r = noise(k), px = (i + noise(k + 1)) * GAP, py = (j + noise(k + 2)) * GAP, d = Math.hypot(px - x, py - y);
      if (r > 0.75 || d > REACH || n >= MOST || px < campus.west + 1 || px > campus.east - 1 || py < campus.south + 1 || py > campus.north - 1) continue;
      if (![[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].every(([a, b]) => campus.cost[campus.index(px + a, py + b)] > LAWN)) continue;
      const z = campus.land(px, py);
      if (Math.abs(campus.height(px, py, z) - z) > 0.1) continue;
      dummy.position.set(px, z - 0.02, -py); dummy.rotation.set(0, r * 40, 0); dummy.scale.setScalar((0.7 + r) * Math.min(1, (REACH - d) / 4)); dummy.updateMatrix(); m.setMatrixAt(n++, dummy.matrix);
    }
    m.count = n; m.instanceMatrix.needsUpdate = true;
  };
}

// ---- Shop fronts and signposts -------------------------------------------------
const FACE = {                    // or a compass bearing in degrees
  S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2, SE: Math.PI / 4, NW: -Math.PI * 0.75 };
const turned = (s) => FACE[s.face] ?? Math.PI - (s.face * Math.PI) / 180;
// Which way a shop front looks, as [east, north].
export const facing = (s) => [Math.sin(turned(s)), -Math.cos(turned(s))];
function shops(scene, campus) {
  let front = null;
  for (const s of campus.shops) {
    const turn = turned(s), [nx, ny] = facing(s), g = new THREE.Group();
    const map = canvasTexture(1024, 96, (c) => {
      c.fillStyle = s.color; c.fillRect(0, 0, 1024, 96);
      c.fillStyle = s.ink ?? '#fff'; c.font = '700 64px Overpass, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s.label, 512, 52, 980);
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.w * 0.094), new THREE.MeshBasicMaterial({ map }));
    sign.position.set(0, 3.45, 0.22);
    g.add(sign); g.position.set(s.x + nx * 0.05, s.z, -(s.y + ny * 0.05)); g.rotation.y = turn; scene.add(g);
    if (s.plain) continue;
    front ??= canvasTexture(512, 160, (c) => {         // glass front, lit up inside
      const f = c.createLinearGradient(0, 0, 0, 160); f.addColorStop(0, '#fbe9c4'); f.addColorStop(1, '#a9865c');
      c.fillStyle = f; c.fillRect(0, 0, 512, 160);
      for (let i = 0; i < 26; i++) { c.fillStyle = ['#7d5a3a', '#c9a26b', '#5f7f6a', '#b65b45'][i % 4]; c.fillRect(8 + i * 19.5, 62 + (i % 3) * 7, 13, 26 - (i % 3) * 7); }
      c.fillStyle = '#6d5038'; c.fillRect(0, 88, 512, 6); c.fillRect(0, 112, 330, 48);
      c.fillStyle = 'rgba(210,235,245,.25)'; for (const x of [40, 210, 380]) { c.beginPath(); c.moveTo(x, 160); c.lineTo(x + 60, 0); c.lineTo(x + 110, 0); c.lineTo(x + 50, 160); c.fill(); }
      c.fillStyle = '#e9ecec'; for (const x of [0, 126, 252, 378, 506]) c.fillRect(x, 0, 6, 160);
    });
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(s.w - 0.6, 2.9), new THREE.MeshBasicMaterial({ map: front })); glass.position.set(0, 1.5, 0.12);
    g.add(glass);
  }
}

const KIND_COLORS = { Eat: '#c5352c', Study: '#28447e', Learn: '#28447e', Visit: '#1f6f5c', Help: '#8a5a00', Live: '#7a3f63', Play: '#2d6a35' };

// Blue and white totems like the ones on campus, with a floating name that stays readable.
function signpost(p, campus) {
  const g = new THREE.Group();
  const face = canvasTexture(128, 320, (c) => {
    c.fillStyle = '#28609f'; c.fillRect(0, 0, 128, 320);
    c.fillStyle = '#e9f0f2'; c.beginPath(); c.moveTo(0, 90); c.lineTo(128, 30); c.lineTo(128, 190); c.fill();
    c.fillStyle = '#7fb6cf'; c.beginPath(); c.moveTo(0, 90); c.lineTo(128, 190); c.lineTo(0, 210); c.fill();
  });
  const totem = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.1, 0.3), lambert({ map: face }));
  totem.position.y = 1.05; totem.castShadow = true;
  let w = 0;
  const map = canvasTexture(1024, 128, (c) => {
    c.font = '700 62px Overpass, Arial, sans-serif';
    w = Math.min(1024, c.measureText(p.name).width + 80);
    c.fillStyle = KIND_COLORS[p.kind]; c.beginPath(); c.roundRect(0, 0, w, 128, 22); c.fill();
    c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(p.name, 40, 69, 944);
  });
  map.repeat.x = w / 1024;
  const board = new THREE.Sprite(fadeNear(new THREE.SpriteMaterial({ map, transparent: true, alphaTest: 0.4 }), 1.8));
  board.scale.set((w / 128) * 0.62, 0.62, 1); board.position.y = 2.65;
  if (!p.board) g.add(totem);                       // the halls have their own name boards
  g.add(board);
  // stand beside the spot, on the same level as it
  const at = [[2, 2], [-2, 2], [2, -2], [-2, -2]].map(([a, b]) => [p.x + a, p.y + b]).find(([a, b]) => Math.abs(campus.height(a, b, p.z) - p.z) < 0.4) ?? [p.x, p.y];
  g.position.set(at[0], p.z, -at[1]);
  return g;
}
