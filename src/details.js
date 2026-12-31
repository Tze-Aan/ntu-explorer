// Small things seen on street photos, each at its own spot: stair towers, garden walls, railings,
// steel stairs, planters. Drawn by hand. Numbers are metres on the map: x east, y north.
import * as THREE from '../vendor/three.module.min.js';
import { inside as within, inView, longSide } from './facades.js';

const RAIL = '#8f989c', WHITE = '#eceeed';

// Covered walks with a flat dark roof on thin posts: beside the health centre and along Nanyang Circle.
export const flatWalk = (line) => Math.abs(line[0][0] - 143.6) < 1 && Math.abs(line[0][1] + 3.4) < 1 || Math.abs(line[0][0] - 554.4) < 1 && Math.abs(line[0][1] - 89.6) < 1;

export function details(campus, { scene, kit, bush, canvasTexture, CYL, LEAF }) {
  const land = (x, y) => campus.land(x, y), rad = (d) => (d * Math.PI) / 180;
  // Walks along a line and calls back every `step` metres: position, direction, length of the piece.
  const along = (pts, step, put) => pts.slice(1).forEach((q, i) => {
    const p = pts[i], len = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(len / step)), a = Math.atan2(q[1] - p[1], q[0] - p[0]);
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; put(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, a, len / n, k); }
  });
  const railing = (pts, color = RAIL) => along(pts, 2.4, (x, y, a, l) => {
    const h = land(x, y); kit.box(color, x, y, h + 1.02, l, 0.07, 0.07, a); kit.box(color, x, y, h + 0.12, l, 0.05, 0.05, a);
    for (let u = -0.5; u < 0.49; u += 1 / 12) kit.box(color, x + Math.cos(a) * u * l, y + Math.sin(a) * u * l, h, 0.05, 0.05, 1.02, a);
  });
  const railing2 = (at, from, to, v, h, a) => { const len = to - from; kit.box(RAIL, ...at((from + to) / 2, v), h + 1, len, 0.06, 0.06, a); for (let u = from; u < to; u += 0.25) kit.box(RAIL, ...at(u, v), h, 0.04, 0.04, 1, a); };
  // A square stair tower against a block: plain sides, a few small windows, a little roof edge.
  const tower = ({ at: [x, y], turn, wide, deep, low, top, color, base, rows = 2, cols = 2 }) => {
    const a = rad(turn), put = (u, v) => [x + Math.cos(a) * u - Math.sin(a) * v, y + Math.sin(a) * u + Math.cos(a) * v];
    kit.box(color, x, y, low, wide, deep, top - low, a); kit.box('#d8cec4', x, y, top, wide + 0.3, deep + 0.3, 0.25, a);
    if (base) kit.box(base, x, y, low, wide + 0.08, deep + 0.08, (top - low) * 0.42, a);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) for (const s of [-1, 1]) kit.box('#4a5053', ...put((c - (cols - 1) / 2) * 1.5, s * (deep / 2 + 0.02)), top - 1.7 - r * 1.5, 0.6, 0.08, 0.6, a);
  };

  // Bus shelters and other open roofs, where the open map has them. The campus kind: a curved pale roof on
  // thick green posts with a yellow ring, over red bricks. The two on the northern roads have flat dark roofs.
  const curved = campus.shelters.filter(([, y, l, w, , tall]) => l > w * 1.5 && y < 1000 && !tall);
  const arc = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true, -0.85, 1.7).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).translate(0, -Math.cos(0.85), 0).scale(1, 1, 0.5 / Math.sin(0.85));
  const seams = canvasTexture(64, 256, (g) => { g.fillStyle = '#e6e8e6'; g.fillRect(0, 0, 64, 256); g.fillStyle = '#b9bebd'; for (let y = 0; y < 256; y += 32) g.fillRect(0, y, 64, 4); });
  const roofs = new THREE.InstancedMesh(arc, new THREE.MeshLambertMaterial({ map: seams, side: THREE.DoubleSide }), curved.length), m = new THREE.Object3D();
  roofs.castShadow = roofs.receiveShadow = true;
  for (const [x, y, l, w, a, tall] of campus.shelters) {
    const at = (u, v) => [x + Math.cos(a) * u - Math.sin(a) * v, y + Math.sin(a) * u + Math.cos(a) * v], feet = [[0, 0], [-l / 2, 0], [l / 2, 0], [0, -w / 2], [0, w / 2]].map(([u, v]) => land(...at(u, v))), h = Math.max(...feet);
    const n = Math.max(1, Math.round(l / 4)), k = curved.findIndex((s) => s[0] === x && s[1] === y);
    if (k >= 0) {
      m.position.set(x, h + 2.75, -y); m.rotation.set(0, a, 0); m.scale.set(l + 0.6, 2.4, w + 0.6); m.updateMatrix(); roofs.setMatrixAt(k, m.matrix);
      for (let i = 0; i <= n; i++) { const q = at((i / n - 0.5) * (l - 1.6), 0), foot = land(...q); kit.add(CYL, '#1f4f45', ...q, foot + (h + 3.4 - foot) / 2, 0.17, h + 3.4 - foot, 0.17); kit.add(CYL, '#e2b63a', ...q, foot + 1.5, 0.18, 0.12, 0.18); kit.box('#1f4f45', ...q, h + 2.85, 0.1, w - 0.4, 0.12, a); }
      if (h - Math.min(...feet) < 0.4) kit.box('#a8604c', x, y, h - 0.5, l, w, 0.53, a);
    } else if (tall) {                         // a high flat roof over a drive, white underneath, on thin steel columns
      kit.box('#8f979b', x, y, h + tall, l, w, 0.35, a); kit.box('#f1f2f0', x, y, h + tall - 0.08, l - 0.3, w - 0.3, 0.1, a);
      for (let i = 0; i < 4; i++) for (const v of [-w / 2 + 1.6, w / 2 - 1.6]) { const q = at((i / 3 - 0.5) * (l - 3), v), foot = land(...q); kit.add(CYL, '#5c676e', ...q, (foot + h + tall) / 2, 0.14, h + tall - foot, 0.14); }
    } else {
      const back = Math.min(w / 2 - 0.3, 1); kit.box('#565e64', x, y, h + 2.75, l, w, 0.2, a); kit.box('#dfe3e4', x, y, h + 2.7, l - 0.3, w - 0.3, 0.06, a);
      for (let i = 0; i <= n; i++) for (const v of [-back, back]) { const q = at((i / n - 0.5) * (l - 0.8), v), foot = land(...q); kit.box('#3f474c', ...q, foot, 0.14, 0.14, h + 2.75 - foot, a); }
    }
    if (l > w * 1.5 && !tall) for (const u of l > 9 ? [-l / 4, l / 4] : [0]) { kit.box('#6a7278', ...at(u, 0.5), h + 0.45, Math.min(2.4, l / 3), 0.4, 0.07, a); for (const e of [-1, 1]) kit.box('#3f474c', ...at(u + e * Math.min(1, l / 7), 0.5), h, 0.08, 0.3, 0.45, a); }
  }
  scene.add(roofs);

  // The Arc from the north road: a low white wall, yellow and orange flowers and a tall hedge behind it
  const bank = [[-4.4, 270], [-2.4, 262], [-0.6, 254.5], [1.4, 247]];
  along(bank, 2, (x, y, a, l) => kit.box('#e6e6e1', x, y, land(x, y) - 0.4, l + 0.05, 0.3, 1.25, a));
  along(bank, 1.1, (x, y, a, l, k) => { const n = [Math.cos(a - Math.PI / 2) * -1, Math.sin(a - Math.PI / 2) * -1]; bush(kit, x + n[0], y + n[1], land(x + n[0], y + n[1]) + 0.3, 0.75, k); kit.box(k % 3 ? '#d9c43e' : '#e0692e', x + n[0], y + n[1], land(x + n[0], y + n[1]) + 0.86, 0.5, 0.4, 0.12, k); });

  // The covered walk in front of the New Innovation Centre: a flat roof on thin striped posts
  along([[9, 316.6], [50, 340.6]], 4.2, (x, y, a, l) => {
    const h = land(x, y); kit.box('#8d8f8c', x, y, h + 2.6, l + 0.02, 1.9, 0.14, a);
    for (const v of [-0.75, 0.75]) { const px = x - Math.sin(a) * v, py = y + Math.cos(a) * v, g = land(px, py); kit.box('#3b3d3c', px, py, g, 0.09, 0.09, h + 2.6 - g); for (const z of [0.35, 0.95]) kit.box('#e2b63a', px, py, g + z, 0.1, 0.1, 0.3); }
  });

  // Steel fire stairs on the west side of the Student Services Centre
  {
    const a = rad(-78), c = [218.9, -33.5], foot = land(...c), at = (u, v) => [c[0] + Math.cos(a) * u - Math.sin(a) * v, c[1] + Math.sin(a) * u + Math.cos(a) * v];
    for (let k = 0; k < 5; k++) {
      const z = foot + 4.2 + k * 4, s = k % 2 ? -1 : 1;
      for (const e of [-1, 1]) kit.box('#7b8286', ...at(e * 4.4, 0), z - 0.15 + (e === s ? 0 : -2), 2.2, 2.8, 0.18, a);
      for (const [v, up] of [[-1.35, 1], [1.35, 1]]) kit.bar('#8f979b', [...at(-3.4 * s, v), z - 2.1 + up], [...at(3.4 * s, v), z - 0.1 + up], 0.05, null, 0.9);
      kit.bar('#6d7478', [...at(-3.4 * s, 0), z - 2.1], [...at(3.4 * s, 0), z - 0.1], 2.5, null, 0.16);
    }
    for (const u of [-5.3, 5.3]) kit.box('#7b8286', ...at(u, -1.3), foot, 0.16, 0.16, 21.5, a);
  }

  // Block S3.1: the white stair tower at the corner, with the number on its top
  {
    const p = [190.7, -141.3], a = rad(-45), foot = land(...p);
    kit.box(WHITE, ...p, foot - 0.4, 5.6, 5, -8.4 - foot, a); kit.box('#e4e7e7', ...p, -8.8, 4.8, 4.4, 3.6, a); kit.box('#d3d7d8', ...p, -5.2, 5.2, 4.8, 0.25, a);
    const q = [187.4, -138], map = canvasTexture(256, 96, (g) => { g.fillStyle = '#3c4246'; g.font = '700 74px Overpass, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('S3.1', 128, 52); });
    for (let h = foot; h < -10; h += 4.3) { kit.box('#3d4448', ...q, h + 0.2, 2.9, 0.25, 3.2, a); kit.box('#c9cfd1', q[0] - 0.2, q[1] - 0.2, h + 0.2, 2.9, 0.08, 0.9, a); }
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.9), new THREE.MeshLambertMaterial({ map, transparent: true, alphaTest: 0.3 })); sign.position.set(p[0] - 1.6, -6.4, -(p[1] - 1.6)); sign.rotation.y = -Math.PI / 4; scene.add(sign);
  }

  // Hall 1, Block 4: a raised white middle bay with the number under its own small roof
  {
    const p = [357.6, 251.5], a = rad(98.6), foot = land(...p), top = -5.2;
    kit.box('#f3efe6', p[0], p[1], foot + 2.9, 4.8, 1.8, top - foot - 2.9, a); for (const u of [-2.2, 2.2]) kit.box('#c98a5e', p[0] + Math.cos(a) * u + 0.8, p[1] + Math.sin(a) * u, foot, 0.28, 0.28, 3, a);
    kit.box('#4a3f36', p[0] + 0.9, p[1] + 0.14, top - 1.7, 3.2, 0.1, 1, a); kit.box('#a1543d', p[0], p[1], top, 5.8, 3, 0.3, a); kit.box('#a1543d', p[0], p[1], top + 0.3, 4.2, 1.7, 0.45, a);
    const map = canvasTexture(64, 64, (g) => { g.fillStyle = '#30414f'; g.font = '700 56px Overpass, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('4', 32, 35); });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshLambertMaterial({ map, transparent: true, alphaTest: 0.3 })); sign.position.set(p[0] + 0.98, foot + 3.9, -(p[1] + 0.14)); sign.rotation.y = Math.PI / 2 + rad(8.6); scene.add(sign);
  }

  // Terrace houses on Tan Lark Sye Walk: brick beside each door, a planted brick box, steps with a white rail
  for (const [x, y] of [[344.6, -14], [346.6, -27.5], [349, -41], [351, -54.5]]) {
    const a = rad(-81.5), h = land(x + 1, y); kit.box('#8a7f6e', x + 0.15, y, h, 4.4, 0.25, 5.4, a); kit.box('#9c5140', x + 0.3, y, h, 4.2, 0.3, 1.9, a); kit.box('#a45a47', x + 0.9, y - 1, h, 2.4, 0.9, 0.75, a);
    for (let k = -1; k < 2; k++) bush(kit, x + 0.95, y - 1 + k * 0.7, h + 0.85, 0.42, k + 1); kit.box('#4b2f26', x + 0.5, y + 1.6, h, 1, 0.12, 2.2, a);
  }

  // The railing between Nanyang Avenue and the Chinese garden
  railing([[294.4, -376], [290.6, -354], [287, -337]], '#6e7f8c');

  // White stair towers in the long red blocks of Halls 8 and 9
  tower({ at: [413, 736.7], turn: -40, wide: 6.4, deep: 7.4, low: -13.2, top: 2, color: '#ead9d2', base: '#b8503f', rows: 2, cols: 3 });
  tower({ at: [431.6, 657.4], turn: 72, wide: 5.6, deep: 6, low: -14.5, top: 1.6, color: '#ece0d8', rows: 2, cols: 3 });

  // The deep white porch of staff tower 21, off Nanyang Crescent, with its stairs up on the right
  {
    const p = [603.4, 855.4], a = rad(56), foot = land(600, 858), at = (u, v) => [p[0] + Math.cos(a) * u - Math.sin(a) * v, p[1] + Math.sin(a) * u + Math.cos(a) * v];
    kit.box('#e6e8e8', ...at(0, 0.6), foot + 3.7, 11, 6, 1.1, a); kit.box('#dfe2e2', ...at(4.6, -0.4), foot - 0.3, 0.3, 3.6, 4, a); kit.box('#2d3336', ...at(0.6, -2.3), foot, 3.4, 0.12, 2.6, a);
    kit.box('#e9ebeb', ...at(2.6, 1), foot - 0.2, 1.4, 2.6, 1, a); for (let k = -1; k < 2; k++) bush(kit, ...at(2.6, 1 + k * 0.8), foot + 0.9, 0.6, k + 1);
  }

  // Striped paving on the island in front of the Administration Building
  for (let k = 0; k < 15; k++) { const x = -34 + k * 1.7; kit.box(k % 2 ? '#8c8f90' : '#dddedb', x, -76, land(x, -76) + 0.02, 1.7, 5.6, 0.06); }

  // Machine boxes with grey louvres behind the School of Physical and Mathematical Sciences
  along([[107, -451.6], [92, -450.4], [82, -448.6]], 5, (x, y, a, l) => {
    const h = land(x, y); kit.box('#eceeee', x, y, h - 0.3, l + 0.02, 2, 4.3, a);
    for (const u of [-0.25, 0.25]) for (let z = 0.25; z < 3.6; z += 0.24) kit.box('#8b9296', x + Math.cos(a) * u * l + Math.sin(a) * 1.02 * (Math.cos(a) < 0 ? -1 : 1), y + Math.sin(a) * u * l - Math.abs(Math.cos(a)) * 1.02, h + z, l * 0.42, 0.06, 0.13, a);
  });

  // Patterned stair walls on the grey flats of Tan Lark Sye Walk, and on Block 17
  for (const [x, y, deg, wall = '#6d7c86', dot = '#eef0ef'] of [[696.4, 50, -47.4, '#e4dfcf', '#6f6a5c'], [332.7, 40.3, -76.4], [336.6, 24.3, -76.4], [340.4, 8.3, -76.4], [338.5, 64.4, -149.2], [353.5, 73.4, -149.2]]) {
    const a = rad(deg), out = [Math.sin(a) * -1, Math.cos(a)], h = land(x + out[0], y + out[1]), at = (u, v) => [x + Math.cos(a) * u + out[0] * v, y + Math.sin(a) * u + out[1] * v];
    kit.box(wall, ...at(0, 0.1), h, 2.5, 0.24, 9.4, a); kit.box('#4a3b35', ...at(0, 0.24), h, 1.2, 0.06, 2.2, a); kit.box('#8c5b4b', ...at(0, 1), h - 0.1, 2.6, 1.6, 0.2, a);
    for (let r = 0; r < 17; r++) for (let c = 0; c < 5; c++) kit.box(dot, ...at((c - 2) * 0.46 + ((r % 2) - 0.5) * 0.12, 0.26), h + 2.7 + r * 0.38, 0.27, 0.08, 0.27, a);
  }

  // The low hall between Halls 14 and 15: tall windows on a raised terrace with a railing
  {
    const p = [150.9, 843.25], a = rad(127.6), at = (u, v) => [p[0] + Math.cos(a) * u + Math.sin(a) * v, p[1] + Math.sin(a) * u - Math.cos(a) * v], floor = -31.6;
    kit.box('#f1ede2', ...at(0, 1.1), floor - 4, 19, 2.2, 4, a); kit.box('#d8d2c4', ...at(0, 1.1), floor, 19.2, 2.4, 0.12, a);
    for (let k = 0; k < 4; k++) { kit.box('#3f4a50', ...at(-6.3 + k * 4.2, 0.08), floor + 0.1, 3, 0.12, 3, a); for (const u of [-0.75, 0, 0.75]) kit.box('#e6e6e0', ...at(-6.3 + k * 4.2 + u, 0.16), floor + 0.1, 0.08, 0.06, 3, a); kit.box('#e6e6e0', ...at(-6.3 + k * 4.2, 0.16), floor + 2.1, 3, 0.06, 0.08, a); }
    for (const z of [0.35, 0.65, 1]) kit.box(RAIL, ...at(0, 2.1), floor + z, 19, 0.05, 0.05, a); for (let k = 0; k <= 10; k++) kit.box(RAIL, ...at(-9.5 + k * 1.9, 2.1), floor, 0.06, 0.06, 1.03, a);
  }

  // Block 16E towards Nanyang Walk: a bright green strip beside the white end wall
  kit.box('#a5bf3a', 16.4, 457.9, land(16.4, 457.9) - 3, 3.6, 0.5, 8.6 - land(16.4, 457.9) + 3, rad(-51.2));

  // Under Block N1, beside the drive: grey columns, dark parking behind them, a guard room with two small windows, a shutter
  for (let k = 0; k < 7; k++) {
    const y = 12 + k * 8, x = 1.5 + y * 0.005, h = land(x + 0.6, y);
    kit.box('#c9ccce', x + 0.5, y, h - 0.3, 1, 0.9, 4.4 - h); if (k === 6) continue;
    kit.box('#eceeee', x + 0.1, y + 4, h + 3.2, 0.3, 7.2, 0.9); if (k !== 3) kit.box('#2f3336', x + 0.12, y + 4, h, 0.2, 7, 3.2);
    if (k === 3) { kit.box('#e2e4e4', x + 0.1, y + 4, h, 0.3, 7.1, 3.3); for (const u of [-1.7, 1.7]) kit.box('#5d4a78', x + 0.24, y + 4 + u, h + 1.2, 0.1, 1.5, 1.1); }
    if (k === 4) { kit.box('#dadcdc', x + 0.2, y + 4, h, 0.2, 4.4, 3.2); kit.box('#8d9396', x + 0.32, y + 4, h, 0.06, 2.6, 2.5); }
  }

  // Medical school: round columns under the bridge, a pale wall with plants below the dark glass
  for (const [x, y] of [[-287.5, -66], [-284.5, -76], [-272, -66.8], [-260, -66.8]]) { const h = land(x, y); kit.add(CYL, '#e8e4d8', x, y, (h - 2.4) / 2, 0.6, -2.4 - h, 0.6); }
  along([[-295.2, -84.4], [-303.4, -64]], 2, (x, y, a, l, k) => { const h = land(x, y); kit.box('#d5d6d3', x, y, h - 0.3, l + 0.05, 0.35, 1.4, a); bush(kit, x - 0.5, y - 0.2, h + 1.1, 0.35, k); });

  // Biological Sciences: the front stairs from the road up to the first floor
  {
    const a = rad(12), top = [-219.5, -146.9], foot = land(-213, -146.5), rise = -2.6 - foot, at = (u, v) => [top[0] + Math.cos(a) * u - Math.sin(a) * v, top[1] + Math.sin(a) * u + Math.cos(a) * v];
    kit.box('#c9cdd0', ...at(-1, 0), foot - 0.4, 2, 2.2, rise + 0.4, a); kit.box('#2f3a42', ...at(-1, 1.2), foot + rise, 1.6, 0.4, 2.4, a);
    for (let k = 0; k < 20; k++) kit.box(k % 2 ? '#aeb4b7' : '#bcc2c5', ...at((k + 0.5) * 0.34, 0), foot - 0.4, 0.35, 2, rise * (1 - (k + 1) / 21) + 0.4, a);
    for (const v of [-1.05, 1.05]) for (const up of [0.5, 0.95]) kit.bar(RAIL, [...at(0, v), foot + rise + up], [...at(6.8, v), foot + up], 0.05);
  }

  // Block N1: covered stairs from the bus stop on Nanyang Drive
  {
    const pts = [[-287, 58.6], [-285.4, 50], [-280, 49.2], [-273, 49.6], [-265.5, 50]], z = [-18, -17.4, -16.6, -15.2, -13.8];
    pts.slice(1).forEach((q, i) => {
      const p = pts[i], len = Math.hypot(q[0] - p[0], q[1] - p[1]), a = Math.atan2(q[1] - p[1], q[0] - p[0]), n = Math.max(2, Math.round((z[i + 1] - z[i]) / 0.17)), side = [-Math.sin(a), Math.cos(a)];
      for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t, low = Math.min(land(x, y), z[i]) - 0.4, h = z[i] + (z[i + 1] - z[i]) * (k + 1) / n; kit.box(k % 2 ? '#b4b5b1' : '#c0c1bd', x, y, low, len / n + 0.02, 2.4, h - low, a); }
      kit.bar('#d9dcdb', [p[0], p[1], z[i] + 2.75], [q[0], q[1], z[i + 1] + 2.75], 3, null, 0.14);
      for (const s of [-1.15, 1.15]) { for (const up of [0.55, 1]) kit.bar(RAIL, [p[0] + side[0] * s, p[1] + side[1] * s, z[i] + up], [q[0] + side[0] * s, q[1] + side[1] * s, z[i + 1] + up], 0.05); kit.box('#1f4f45', q[0] + side[0] * s, q[1] + side[1] * s, z[i + 1] - 0.1, 0.14, 0.14, 2.85, a); }
    });
  }

  // Hall 8, kitchen lane: a rough stone foot under the low roof, dark louvred doors
  {
    const p = [421.4, 591.6], a = rad(59.6), h = land(420, 592), at = (u, v) => [p[0] + Math.cos(a) * u - Math.sin(a) * v, p[1] + Math.sin(a) * u + Math.cos(a) * v];
    kit.box('#7b6656', ...at(0, 0.35), h - 0.8, 34, 0.2, 1.8, a);
    for (const [u, w, c] of [[-14, 3, '#26292a'], [-9.6, 1.6, '#26292a'], [-6.4, 1.6, '#8c3a2c'], [11, 1.2, '#4b3a32']]) { kit.box(c, ...at(u, 0.5), h - 0.2, w, 0.12, 2.3, a); for (let z = 0.2; z < 2; z += 0.25) kit.box('#3d4142', ...at(u, 0.58), h + z - 0.2, w - 0.2, 0.05, 0.06, a); }
  }

  // Nanyang House: a rough stone wall along the bend, then plain concrete, and dark slits in the folded front
  {
    const stone = canvasTexture(256, 128, (g) => { g.fillStyle = '#8d8676'; g.fillRect(0, 0, 256, 128); for (let i = 0; i < 60; i++) { const r = (n) => Math.abs(Math.sin(i * n) * 43758.5) % 1; g.fillStyle = ['#a59d8a', '#b3aa95', '#968e7c'][i % 3]; g.beginPath(); g.ellipse(r(12.9) * 256, r(78.2) * 128, 15 + r(3.1) * 9, 9 + r(5.7) * 5, r(9.3) * 3, 0, 7); g.fill(); } });
    const piece = (p, q, tall) => { const h = Math.min(land(...p), land(...q)) - 0.3, len = Math.hypot(q[0] - p[0], q[1] - p[1]), m = new THREE.Mesh(new THREE.BoxGeometry(len, tall + 0.3, 0.5), new THREE.MeshLambertMaterial({ map: stone })); m.position.set((p[0] + q[0]) / 2, h + (tall + 0.3) / 2, -(p[1] + q[1]) / 2); m.rotation.y = Math.atan2(q[1] - p[1], q[0] - p[0]); scene.add(m); };
    piece([663, 506.6], [656.5, 508.9], 1); piece([656.5, 508.9], [650, 511.2], 1.2);
    along([[650, 511.2], [645, 512.9], [637, 513.2], [630.5, 511.8]], 3, (x, y, a, l) => kit.box('#a9a89f', x, y, land(x, y) - 0.4, l + 0.05, 0.4, 2.6, a));
    for (let k = 0; k < 5; k++) { const t = (k + 0.5) / 5, x = 641.1 - 17.4 * t - 0.08, y = 510.2 - 9.1 * t + 0.14; kit.box('#e9e2d2', x - 0.2, y + 0.4, -5, 2.6, 0.9, 8, rad(27.6)); kit.box('#3b4247', x + 1.6, y + 0.84, -4.4, 0.4, 0.3, 6, rad(27.6)); }
  }

  // Nanyang Heights: stair shafts in the corners between the wings, orange below, dark glass with a pointed top above
  for (const [x, y, deg, low, top] of [[689.2, 577.4, 58, -23.5, 8.6], [616.2, 613, 78, -26, 9.2], [606.4, 618, 48, -26, 9.2]]) {
    const a = rad(deg - 90), mid = low + (top - low) * 0.55, out = [Math.sin(a) * -1, Math.cos(a)];
    kit.box('#d9824f', x, y, low - 1, 2.9, 2.4, mid - low + 1, a); kit.box('#2c3a44', x, y, mid, 2.7, 2.2, top - mid, a); kit.box('#3f5260', x, y, top, 1.7, 1.4, 0.8, a);
    for (let h = mid + 1.2; h < top; h += 1.2) kit.box('#7f8f99', x, y, h, 2.76, 2.26, 0.07, a); for (const u of [-0.45, 0.45]) kit.box('#7f8f99', x + Math.cos(a) * u + out[0] * 1.12, y + Math.sin(a) * u + out[1] * 1.12, mid, 0.06, 0.06, top - mid, a);
    for (let h = low + 2.6; h < mid - 1; h += 3.3) kit.box('#3a464e', x + out[0] * 1.2, y + out[1] * 1.2, h, 0.8, 0.08, 1, a);
  }

  // NIE Block 1, car park side: a white roof edge on green beams, blue tiles at the foot of the piers, a hedge with red flowers
  for (const [p, q] of [[[-48.2, 357.2], [-49.2, 404.2]], [[-49.2, 404.2], [-48.2, 441.4]]]) {
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.floor(len / 5), a = Math.atan2(q[1] - p[1], q[0] - p[0]), m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    kit.box('#eef0ea', m[0] + 1.5, m[1], 5.6, len, 3, 0.12, a);
    for (let k = 0; k <= n; k++) { const x = p[0] + (q[0] - p[0]) * k / n, y = p[1] + (q[1] - p[1]) * k / n, h = land(x + 0.8, y); kit.box('#a9c26a', x + 1.6, y, 5.3, 0.3, 3.3, 0.32, a); kit.box('#46667c', x + 0.5, y, h - 0.3, 1.1, 1.08, 1.6); }
    along([[p[0] + 2.4, p[1]], [q[0] + 2.4, q[1]]], 1.2, (x, y, b, l, k) => { const h = land(x, y); kit.box('#e4dfd2', x + 0.5, y, h - 0.4, l + 0.04, 0.25, 1.1, b); bush(kit, x, y, h + 0.7, 0.55, k); if (k % 2) kit.box('#c8463c', x + 0.15, y, h + 1.2, 0.16, 0.16, 0.12); });
  }

  // SIMTech Valley Block: round white stair towers with three bands of dark louvres, a taller square shaft behind each with two red discs
  for (const [x, y, face] of [[147.2, 346.4, 210], [161.2, 371.8, 210], [173.8, 397.6, 210]]) {
    const foot = land(x - 2, y - 1), top = -9, a = rad(face), out = [Math.cos(a), Math.sin(a)], R = 2.75;
    kit.add(CYL, '#d9dee1', x, y, (foot + top) / 2 - 0.4, R, top - foot + 0.8, R); for (const z of [top, top - 6.35, top - 9.5]) kit.add(CYL, '#e6e9ea', x, y, z - 0.1, R + 0.1, 0.4, R + 0.1);
    for (const [z1, z0] of [[top - 2.7, top - 6], [top - 6.6, top - 9.2], [top - 10, top - 11.3]]) { if (z0 < foot + 0.6) continue; kit.add(CYL, '#2f363c', x, y, (z0 + z1) / 2, R + 0.06, z1 - z0, R + 0.06); for (let z = z0 + 0.15; z < z1; z += 0.3) kit.add(CYL, '#59626a', x, y, z, R + 0.11, 0.06, R + 0.11); }
    const b = [x - out[0] * 3.2, y - out[1] * 3.2]; kit.box('#d9dde0', ...b, top - 1, 3.6, 7, 8.4, a);
    for (const v of [-1.9, 1.9]) kit.bar('#a2322d', [b[0] + out[0] * 1.8 - out[1] * v, b[1] + out[1] * 1.8 + out[0] * v, -3.2], [b[0] + out[0] * 2 - out[1] * v, b[1] + out[1] * 2 + out[0] * v, -3.2], 1.3, null, 1.3);
  }

  // Hall 4: the tall white entrance with the house number 27 in the low front
  {
    const p = [573.6, -176.6], a = rad(-7.6), h = land(p[0], p[1] - 3), at = (u, v) => [p[0] + Math.cos(a) * u - Math.sin(a) * v, p[1] + Math.sin(a) * u + Math.cos(a) * v];
    kit.box('#eceeee', ...p, h - 0.4, 7.6, 4, 9.9, a); kit.box('#3a434a', ...at(0, -2.02), h + 5, 5.6, 0.1, 1.2, a); kit.box('#d9dddd', ...at(0, -2.4), h + 4.4, 6.4, 1, 0.3, a); kit.box('#4a5359', ...at(0, -2.02), h, 3.4, 0.1, 3, a);
    const map = canvasTexture(128, 96, (g) => { g.fillStyle = '#3c4246'; g.font = '700 84px Overpass, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('27', 64, 54); });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.1), new THREE.MeshLambertMaterial({ map, transparent: true, alphaTest: 0.3 })), q = at(0, -2.08);
    sign.position.set(q[0], h + 7.6, -q[1]); sign.rotation.y = a; scene.add(sign);
  }

  // The main entrance at Pioneer Road North: the long white name sign on the bank
  {
    const p = [930, 136], a = rad(-10), h = land(...p), n = [Math.cos(a), Math.sin(a)];
    kit.box('#e9e9e4', ...p, h - 0.5, 0.45, 12, 2.1, a);
    const map = canvasTexture(1024, 128, (g) => {
      g.fillStyle = '#1f3f7a'; g.fillRect(18, 18, 74, 92); g.fillStyle = '#c8323c'; g.fillRect(18, 18, 74, 26);
      g.fillStyle = '#4b5055'; g.textBaseline = 'middle'; g.font = '700 58px Overpass, Arial, sans-serif'; g.fillText('NANYANG TECHNOLOGICAL UNIVERSITY', 112, 68, 890);
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(11.2, 1.4), new THREE.MeshLambertMaterial({ map, transparent: true, alphaTest: 0.3 }));
    sign.position.set(p[0] + n[0] * 0.25, h + 0.85, -(p[1] + n[1] * 0.25)); sign.rotation.y = Math.PI / 2 + a; scene.add(sign);
  }

  // Nanyang View: a tall bay window on the long plain side of each block, and open stairs between two blocks
  const flats = campus.buildings.filter(inView);
  const covered = (x, y, own) => flats.some((b) => b !== own && within(b.rings[0], x, y));
  for (const b of flats) {
    const long = longSide(b), r = b.rings[0];
    r.forEach((p, i) => {
      const q = r[(i + 1) % r.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (len < 4 || !long(p, q)) return;
      const u = [(q[0] - p[0]) / len, (q[1] - p[1]) / len], n = [u[1], -u[0]], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], a = Math.atan2(u[1], u[0]);
      if ([-0.4, 0, 0.4].some((k) => covered(m[0] + u[0] * len * k + n[0] * 1.6, m[1] + u[1] * len * k + n[1] * 1.6, b))) return;
      const c = [m[0] + n[0] * 0.45, m[1] + n[1] * 0.45];
      for (let k = 0; k < 3; k++) {
        const h = b.top - 1 - (k + 1) * 3.3; if (h < land(...c) + 2.2) break;
        kit.box('#59616a', ...c, h, 2.5, 0.9, 0.8, a); kit.box('#2c3a46', ...c, h + 0.8, 2.4, 0.84, 2.1, a); kit.box('#59616a', ...c, h + 2.9, 2.5, 0.9, 0.4, a);
        for (const v of [-0.62, 0, 0.62]) kit.box('#7b848c', c[0] + u[0] * v + n[0] * 0.44, c[1] + u[1] * v + n[1] * 0.44, h + 0.8, 0.07, 0.05, 2.1, a);
      }
    });
  }
  const openStairs = ([x, y], turn, foot, top) => {      // two side walls, a landing on every floor with a railing, a small tiled roof
    const a = rad(turn), at = (u, v) => [x + Math.cos(a) * u - Math.sin(a) * v, y + Math.sin(a) * u + Math.cos(a) * v];
    for (const u of [-1.5, 1.5]) kit.box('#eeefed', ...at(u, 0), foot - 1, 0.25, 3.2, top - foot + 1, a);
    kit.box('#c9c5bd', ...at(0, 1.4), foot, 2.8, 0.2, top - foot, a);
    for (let h = foot + 3.3; h < top - 1.5; h += 3.3) {
      kit.box('#8b939a', ...at(0, 0), h - 0.35, 3, 3.2, 0.4, a); kit.box(RAIL, ...at(0, -1.5), h + 1, 2.8, 0.06, 0.06, a);
      for (let u = -1.3; u < 1.4; u += 0.2) kit.box(RAIL, ...at(u, -1.5), h, 0.04, 0.04, 1, a);
    }
    kit.box('#b4543c', ...at(0, 0), top, 3.7, 3.8, 0.35, a); kit.box('#a34a34', ...at(0, 0), top + 0.35, 2.4, 2.6, 0.5, a);
  };
  for (const [x, y, turn, [i, j]] of [[755, 779.6, -45, [757, 785]], [778, 779.8, -45, [779, 787]], [801.2, 779.6, -45, [802, 787]], [732, 779.6, -45, [734, 785]],
    [801.2, 757.6, 225, [802, 750]], [779, 758.4, 225, [780, 751]], [757, 758.6, 225, [757, 751]], [675.6, 815.2, 45, [666, 817]], [675.4, 838, 45, [667, 840]]]) {
    const b = flats.find((f) => within(f.rings[0], i, j)); if (b) openStairs([x, y], turn, land(x, y), b.top - 2.4);
  }
  for (const [x0, y0, x1, y1] of [[738, 775, 752, 775], [760, 775, 775, 775], [783, 775, 797, 775], [738, 763, 752, 763], [761, 763, 775, 763], [783, 763, 797, 763], [679.5, 818, 680, 834]])
    along([[x0, y0], [x1, y1]], 1.3, (x, y, a, l, k) => bush(kit, x, y + Math.sin(k * 2.4) * 0.5, land(x, y) + 0.1, 0.75 + (k % 3) * 0.12, k));

  // Hall 9: a stone wall holds the bank beside the brick road, with climbing plants
  along([[459.4, 795.5], [485.5, 841]], 2.6, (x, y, a, l, k) => {
    const h = land(x, y); kit.box('#7d6a58', x, y, h - 0.6, l + 0.05, 0.35, 2.3, a); kit.box('#94836f', x, y, h + 1.7, l + 0.05, 0.45, 0.12, a);
    if (k % 4 === 1) for (const v of [-0.7, 0.1, 0.8]) bush(kit, x + Math.cos(a) * v + Math.sin(a) * 0.3, y + Math.sin(a) * v - Math.cos(a) * 0.3, h + 0.9 - v * 0.3, 0.5, k);
  });

  // School of Communication: a high glass and steel roof over the drive, broad steps into the open hall, a ramp behind a low white wall
  {
    const f = [-190.4, -402.2], a = Math.atan2(-8, 9), at = (u, v) => [f[0] + Math.cos(a) * u - Math.sin(a) * v, f[1] + Math.sin(a) * u + Math.cos(a) * v], h = land(...at(0, -2)), roof = h + 5.6;
    kit.box('#4d5559', ...at(0, 0.1), h, 10.6, 0.4, 4.3, a);
    for (let u = -4.6; u < 5; u += 1.55) { kit.box('#7f97a3', ...at(u, -0.12), h + 0.6, 1.3, 0.06, 2.4, a); kit.box('#c9cfd1', ...at(u + 0.775, -0.14), h + 0.6, 0.12, 0.08, 3.7, a); } kit.box('#e9ebea', ...at(0, -0.1), h + 4.3, 11, 0.5, 0.4, a);
    for (let k = 0; k < 4; k++) kit.box('#b9b7b0', ...at(1.6, -0.5 - k * 0.35), h, 5.6, 0.36, 0.6 - k * 0.15, a);
    kit.box('#7a2f2a', ...at(4.6, -0.6), h, 1.4, 0.8, 1.2, a); kit.box('#2f5f8f', ...at(5.9, -0.7), h, 1.1, 1.4, 4.2, a);
    const fan = [[-6.4, -0.4], [5.8, -0.4], [5.2, -13.4], [-9.6, -10.6]];   // the four corners of the roof
    const span = (t) => [0, 1].map((e) => { const p = fan[e], q = fan[3 - e]; return at(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t); });
    for (let k = 0; k <= 60; k++) { const [p, q] = span(k / 60); kit.bar('#aeb5b9', [...p, roof + 0.35], [...q, roof + 0.35], 0.06, null, 0.16); }
    for (const t of [0, 0.33, 0.66, 1]) { const [p, q] = span(t); kit.bar('#8b9499', [...p, roof], [...q, roof], 0.3, null, 0.2); }
    for (const e of [0, 0.5, 1]) { const mix = (t) => { const [p, q] = span(t); return [p[0] + (q[0] - p[0]) * e, p[1] + (q[1] - p[1]) * e, roof + 0.15]; }; kit.bar('#8b9499', mix(0), mix(1), 0.25, null, 0.18); }
    for (const [u, v] of [[-5, -2.6], [4.6, -2.6], [-8.2, -9.6], [4.4, -12.2]]) { const p = at(u, v), g = land(...p); kit.add(CYL, '#e4e6e6', ...p, (g + roof) / 2, 0.24, roof - g, 0.24); }
    const wall = [at(-5.6, -1.4), at(-8.4, -3), at(-12, -3.6)];
    along(wall, 1.2, (x, y, b, l, k) => { const g = land(x, y); kit.box('#eceeed', x, y, g - 0.4, l + 0.1, 0.25, 1.15, b); bush(kit, x - Math.sin(b) * -0.7, y + Math.cos(b) * -0.7, g + 0.4, 0.5, k); });
  }

  // The Wave's north end: grey ribbed mesh round the corner, yellow walls with dark windows, a concrete plant house with mesh on top
  {
    const a = rad(-15.4), c = [940.2, 443.2], u = [Math.cos(a), Math.sin(a)], v = [-u[1], u[0]], at = (s, t) => [c[0] + u[0] * s + v[0] * t, c[1] + u[1] * s + v[1] * t], g = land(...at(1, 2)), top = g + 15.2;
    kit.box('#6b757d', ...at(2.3, -7.5), g - 1, 0.5, 15.4, top - g + 1, a);
    for (let h = g + 0.3; h < top; h += 0.45) kit.box('#505a62', ...at(2.62, -7.5), h, 0.16, 15.4, 0.14, a);
    for (const t of [-15, -7.5, 0]) kit.box('#c4c8ca', ...at(2.75, t), g, 0.3, 0.3, top - g, a);
    kit.box('#dfb978', ...at(-8, 1.6), g - 1, 20, 3, top - g, a); kit.box('#6b757d', ...at(2.1, 1.6), g - 1, 0.4, 3.1, top - g, a);
    for (const h of [5.4, 9.2]) for (const s of [-1, -5, -9, -13]) { kit.box('#3a2f2a', ...at(s, 3.12), g + h, 3, 0.12, 1.7, a); for (const w of [-0.75, 0, 0.75]) kit.box('#7a5a44', ...at(s + w, 3.2), g + h, 0.08, 0.08, 1.7, a); }
    const p = at(-12.5, 10.6); kit.box('#c3c5c2', ...p, g - 1, 21, 13, 10.4, a); kit.box('#8d979c', ...p, g + 9.4, 21, 13, 3.2, a);
    for (let k = -5; k <= 5; k++) for (const e of [-6.55, 6.55]) kit.box('#c4c8ca', p[0] + u[0] * k * 2.05 + v[0] * e, p[1] + u[1] * k * 2.05 + v[1] * e, g + 9.4, 0.12, 0.1, 3.3, a);
    kit.box('#454b4e', p[0] + u[0] * 10.5, p[1] + u[1] * 10.5, g, 0.15, 3.6, 3.4, a);
    along([at(4.4, -9), at(4.4, 2.6)], 1.1, (x, y, b, l, k) => { bush(kit, x, y, land(x, y) + 0.4, 0.95, k); });
    along([[947.5, 463], [947, 480]], 2.4, (x, y, b, l) => { const h = land(x, y); kit.box('#8d979c', x, y, h, l, 0.08, 2.9, b); kit.box('#c4c8ca', x, y, h, 0.12, 0.12, 3, b); });
  }

  // Health centre: the flat walk along Nanyang Avenue, planting in front, and a green railing across the road
  for (const line of campus.covered.filter(flatWalk)) along(line, 3, (x, y, a, l) => {
    if (campus.ceiling(x, y) < 99 || Math.hypot(x - 156.6, y - 1.6) < 7.6) return;
    const h = Math.max(...[-3, 0].map((v) => land(x - Math.sin(a) * v, y + Math.cos(a) * v)));      // level with the road beside it
    kit.box('#4b4a4c', x, y, h + 2.75, l + 0.1, 2.5, 0.16, a); kit.box('#d9dad7', x, y, h + 2.7, l, 2.3, 0.05, a);
    for (const v of [-1.05, 1.05]) { const [px, py] = [x - Math.sin(a) * v, y + Math.cos(a) * v], foot = land(px, py) - 0.1; kit.box('#3b4144', px, py, foot, 0.1, 0.1, h + 2.75 - foot, a); }
  });
  along([[198, 30.6], [184, 22.4], [174, 15.6]], 1.2, (x, y, a, l, k) => { bush(kit, x, y, land(x, y) + 0.1, 0.6, k); bush(kit, x + 1.6, y - 2.6 + Math.sin(k), land(x + 1.6, y - 2.6) + 0.5, 0.95, k + 1); });
  // the porch: a dark half-round roof on brown posts over the drive, with the name in yellow letters round its edge
  {
    const a = rad(23.4), h = Math.max(land(154, 6), land(157.3, -0.5)), [wide, deep] = [8, 6.2], brown = '#5a3d33', at = (u, v) => [157.3 + Math.cos(a) * u - Math.sin(a) * v, -0.5 + Math.sin(a) * u + Math.cos(a) * v];
    const map = canvasTexture(2048, 64, (g) => { g.fillStyle = '#33302f'; g.fillRect(0, 0, 2048, 64); g.fillStyle = '#e8d27a'; g.font = '700 50px Overpass, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('UNIVERSITY HEALTH SERVICE', 1024, 35, 960); });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.62, 40, 1, true, Math.PI / 2, Math.PI), new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide })), roof = new THREE.Mesh(new THREE.CircleGeometry(1, 40, 0, Math.PI).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#4a413d', side: THREE.DoubleSide }));
    for (const m of [band, roof]) { m.scale.set(wide, 1, deep); m.rotation.y = a; m.position.set(157.3, h + (m === band ? 3.55 : 3.7), 0.5); m.castShadow = true; scene.add(m); }
    for (const t of [18, 54, 90, 126, 162]) for (const r of [0.55, 0.93]) { if (t === 90 && r > 0.6) continue; const [x, y] = at(Math.cos(rad(t)) * wide * r, Math.sin(rad(t)) * deep * r); kit.box(brown, x, y, land(x, y) - 0.2, 0.24, 0.24, h + 3.6 - land(x, y) + 0.2, a); }
    along([[151, 5.4], [158.3, 9.1]], 0.9, (x, y, l, d, k) => bush(kit, x, y, land(x, y) + 0.25, 0.75, k));
  }
  along([[137, 20.6], [146, 22.4], [160, 30.4], [200, 51.4]], 2.4, (x, y, a, l) => { const h = land(x, y); for (const z of [0.25, 0.65, 1.05]) kit.box('#2f5a46', x, y, h + z, l, 0.05, 0.05, a); kit.box('#2f5a46', x, y, h, 0.08, 0.08, 1.15, a); });
  // College of Computing and Data Science: blue letters along the roof edge towards the road
  {
    const map = canvasTexture(1024, 64, (g) => { g.fillStyle = '#1f4f9c'; g.font = '700 46px Overpass, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('College of Computing and Data Science', 512, 34, 1000); });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(24, 1.5), new THREE.MeshLambertMaterial({ map, transparent: true, alphaTest: 0.3 }));
    sign.position.set(176, 12.45, -62.9); sign.userData.tree = true; scene.add(sign);
  }

  // School of Medicine: the black porch over the drive, dark glass doors behind columns, striped plants along the kerb
  {
    const p = [-282.6, -126], q = [-296, -88.2], len = Math.hypot(q[0] - p[0], q[1] - p[1]), a = Math.atan2(q[1] - p[1], q[0] - p[0]), n = [Math.sin(a), -Math.cos(a)];
    const at = (u, v) => [p[0] + Math.cos(a) * u + n[0] * v, p[1] + Math.sin(a) * u + n[1] * v], roof = land(...at(len / 2, 1)) + 5.9;
    kit.box('#2b2d2f', ...at(len / 2, 1.3), roof, len, 2.6, 0.7, a);
    for (let u = 1; u < len; u += 0.8) kit.add(LEAF, u % 1.6 < 0.8 ? '#a9bb74' : '#8aa556', ...at(u, 3.1), land(...at(u, 3.1)) + 0.25, 0.55, 0.45, 0.4, u);
    for (let u = 3; u < len; u += 5) kit.box('#f4f0dc', ...at(u, 1.5), roof - 0.04, 0.3, 0.3, 0.05, a);
    kit.box('#20262a', ...at(26, 0.25), land(...at(26, 0.5)) - 0.3, 17, 0.3, 5.8, a);
    for (let u = 18.5; u < 34; u += 1.6) kit.box('#5d676c', ...at(u, 0.42), land(...at(u, 0.5)), 0.08, 0.08, 5.4, a);
    for (const [e, f] of [[[-295, -87.9], [-289.9, -86.7]], [[-289.9, -86.7], [-282.9, -82.9]]]) {      // the bridge from this side: a black edge under dark glass
      const l = Math.hypot(f[0] - e[0], f[1] - e[1]), b = Math.atan2(f[1] - e[1], f[0] - e[0]), x = (e[0] + f[0]) / 2 + Math.sin(b) * 0.12, y = (e[1] + f[1]) / 2 - Math.cos(b) * 0.12;
      kit.box('#2b2d2f', x, y, -2.45, l + 0.1, 0.24, 0.95, b); kit.box('#4e5c64', x, y, -1.5, l + 0.1, 0.2, 1.25, b); kit.box('#2b2d2f', x, y, -0.25, l + 0.1, 0.26, 0.35, b);
    }
    for (const u of [18, 23.5, 29, 34.5]) kit.add(CYL, '#b4b7b6', ...at(u, 1.6), (land(...at(u, 1.6)) + roof) / 2, 0.3, roof - land(...at(u, 1.6)), 0.3);
  }

  // Hall 13, Block 64: the open ground floor behind white columns, beside the brick yard
  for (const [p, q] of [[[51.4, 715.8], [37.3, 700.4]], [[37.3, 700.4], [44.2, 693.9]]]) {
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]), a = Math.atan2(q[1] - p[1], q[0] - p[0]), n = [Math.sin(a), -Math.cos(a)], at = (u, v) => [p[0] + Math.cos(a) * u + n[0] * v, p[1] + Math.sin(a) * u + n[1] * v];
    const h = Math.max(land(...at(0, 1)), land(...at(len, 1)));
    kit.box('#7d776e', ...at(len / 2, 0.06), h - 1, len, 0.12, 3.7, a); kit.box('#f4efe6', ...at(len / 2, 0.25), h + 2.7, len + 0.4, 0.5, 0.45, a);
    const c = Math.max(2, Math.round(len / 3.4)); for (let k = 0; k <= c; k++) kit.add(CYL, '#f4efe6', ...at(len * k / c, 0.25), h + 1, 0.24, 3.6, 0.24);
  }

  // School of Biological Sciences: a tall blank slab stands in front of the end of the laboratories, on legs, with a roof frame over it
  {
    const p = [-166.6, -109], q = [-163.9, -123.3], len = Math.hypot(q[0] - p[0], q[1] - p[1]), a = Math.atan2(q[1] - p[1], q[0] - p[0]), n = [-Math.sin(a), Math.cos(a)], top = 17.4;
    const at = (u, v) => [p[0] + Math.cos(a) * u + n[0] * v, p[1] + Math.sin(a) * u + n[1] * v], foot = land(...at(5, 3.6));
    kit.box('#b9bdc0', ...at(len - 3.8, 3.6), foot + 5, 7.4, 0.9, top - foot - 5, a); kit.box('#8d9499', ...at(len - 7.7, 3.6), foot + 5, 0.5, 1, top - foot - 5, a);
    kit.box('#bfc3c6', ...at(len - 0.3, 1.9), foot + 5, 0.9, 4.2, top - foot - 5, a);
    for (const u of [len - 6.6, len - 1]) kit.box('#c4c8ca', ...at(u, 3.6), land(...at(u, 3.6)) - 0.3, 1.2, 0.9, foot + 5.4 - land(...at(u, 3.6)), a);
    for (const u of [0.4, len - 0.4]) kit.box('#c9cdcf', ...at(u, 2), top, 0.9, 5.2, 0.8, a);
    kit.box('#c9cdcf', ...at(len / 2, 4.6), top, len, 0.9, 0.8, a);
    kit.box('#c4c8ca', ...at(0.6, 4.4), land(...at(0.6, 4.4)) - 0.3, 1.1, 1.1, top - land(...at(0.6, 4.4)) + 0.3, a);
  }

  // Hall 13, Block 64: the blue stair block at the north corner, round balconies beside it, red-leaved plants
  {
    const b = campus.buildings.find((o) => o.name === 'Blk 64');
    for (const [p, q] of [[[64.5, 712.8], [59, 717.5]], [[59, 717.5], [56.2, 714]]]) {
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]), a = Math.atan2(q[1] - p[1], q[0] - p[0]), x = (p[0] + q[0]) / 2 + Math.sin(a) * 0.12, y = (p[1] + q[1]) / 2 - Math.cos(a) * 0.12;
      kit.box('#f4efe6', x, y, b.ground - 0.5, len + 0.3, 0.3, b.top - b.ground + 0.4, a); kit.box('#4a8fdc', x + Math.sin(a) * 0.02, y - Math.cos(a) * 0.02, b.ground + 2.9, len + 0.34, 0.3, b.top - b.ground - 6, a);
    }
    for (let h = b.top - 3.5; h > b.ground + 2; h -= 3.3) { kit.add(CYL, '#efe8da', 53.6, 715.4, h + 0.45, 1.45, 1.1, 1.45); kit.add(CYL, '#8f8a80', 53.6, 715.4, h + 1.01, 1.25, 0.04, 1.25); }
    for (let k = 0; k < 7; k++) { const x = 53.4 + k * 0.95, y = 719 + (k % 2) * 0.6; kit.add(LEAF, k % 3 ? '#a3476a' : '#7f3552', x, y, land(x, y) + 0.45, 0.55, 0.6, 0.55, k); }
  }

  // Hall 11: the low front has an open walk behind white pillars, on a dark stone foot, with steps at the end
  {
    const p = [493.9, 988.1], q = [470.2, 978.9], len = Math.hypot(q[0] - p[0], q[1] - p[1]), a = Math.atan2(q[1] - p[1], q[0] - p[0]), n = [Math.sin(a), -Math.cos(a)];
    const at = (u, v) => [p[0] + Math.cos(a) * u + n[0] * v, p[1] + Math.sin(a) * u + n[1] * v], b = campus.buildings.find((o) => o.style === 'redhall' && Math.abs(o.top - o.ground - 5.4) < 0.4 && within(o.rings[0], 480, 980));
    if (b) {
      const top = b.top, floor = top - 3.5;
      kit.box('#e9e4da', ...at(len / 2, 0.1), floor, len, 0.2, 3.5, a); kit.box('#6d675f', ...at(len / 2, 0.22), floor + 0.05, len - 1, 0.1, 2.7, a);
      kit.box('#4d4b4a', ...at(len / 2, 0.8), b.ground - 1, len, 1.6, floor - b.ground + 1, a); kit.box('#f4f0e8', ...at(len / 2, 0.8), top - 0.7, len + 0.3, 1.9, 0.8, a);
      for (let k = 0; k <= 7; k++) { kit.box('#f4f0e8', ...at(0.4 + (len - 0.8) * k / 7, 1.3), floor, 0.6, 0.6, 2.9, a); kit.box('#4d4b4a', ...at(0.4 + (len - 0.8) * k / 7, 1.3), floor, 0.66, 0.66, 0.8, a); }
      railing2(at, 0.4, len - 0.4, 1.4, floor, a);
      for (const u of [1.6, 7.6, 13.6, 19.6]) kit.box('#3f5a52', ...at(u, 0.3), floor, 1, 0.08, 2.1, a);
      const g = land(...at(len - 3, 2.6)); for (let k = 0; k < 8; k++) kit.box('#c9c4b8', ...at(len - 1 - k * 0.42, 2.3), g - 0.2, 0.42, 1.2, Math.max(0.2, (floor - g) * (1 - k / 8) + 0.2), a);
    }
  }

  // School of Physical and Mathematical Sciences: a white wall along the road under a ribbon of blue glass, dark slots under the round overhang
  {
    const wall = [[-21.7, -379.1], [9.1, -410.6], [17.3, -403.5]];
    wall.slice(1).forEach((q, i) => {
      const p = wall[i], len = Math.hypot(q[0] - p[0], q[1] - p[1]), a = Math.atan2(q[1] - p[1], q[0] - p[0]), n = [Math.sin(a), -Math.cos(a)], at = (u, v) => [p[0] + Math.cos(a) * u + n[0] * v, p[1] + Math.sin(a) * u + n[1] * v];
      kit.box('#f3f4f3', ...at(len / 2, 0.1), -25.5, len, 0.3, 7.1, a); kit.box('#dfe3e4', ...at(len / 2, 0.35), -18.4, len + 0.7, 0.8, 0.25, a);
      kit.box('#4f9ad0', ...at(len / 2, 0.12), -18.15, len + 0.2, 0.3, 3.2, a); kit.box('#b9cdd8', ...at(len / 2, 0.16), -17.2, len + 0.2, 0.3, 0.07, a); kit.box('#dfe3e4', ...at(len / 2, 0.15), -14.95, len + 0.2, 0.36, 0.2, a);
      for (let u = 1.3; u < len; u += 1.3) kit.box('#b9cdd8', ...at(u, 0.16), -18.15, 0.07, 0.3, 3.2, a);
      for (let u = 0.8; u < len - 1; u += 1) { const [x, y] = at(u, 1.1); kit.add(LEAF, ['#8fae3c', '#6f9a35', '#a5bb4a'][Math.round(u) % 3], x, y, land(x, y) + 0.4, 0.75, 0.8, 0.6, u); }
    });
    const drum = campus.buildings.find((b) => b.over && /Physical and Math/.test(b.name ?? '')), dir = [Math.sin(rad(38)), Math.cos(rad(38))], mid = [23, -412.4];
    if (drum) for (let k = -4; k <= 4; k++) {
      const spot = (t) => [mid[0] + dir[0] * t + dir[1] * k * 1.25, mid[1] + dir[1] * t - dir[0] * k * 1.25], on = []; for (let t = -8; t <= 8; t += 0.25) if ([-0.9, 0.9].every((e) => within(drum.rings[0], ...spot(t + e)))) on.push(t);
      if (on.length > 4) kit.box('#33383b', ...spot((on[0] + on.at(-1)) / 2), drum.low - 0.06, on.at(-1) - on[0], 0.45, 0.1, rad(52));
    }
    for (const [x, y] of [[16.4, -405.6], [17.7, -406.6], [15.2, -404.9]]) {              // slim palms and a round bush in the corner
      const h = land(x, y); kit.add(CYL, '#9aa07c', x, y, h + 2.6, 0.11, 5.2, 0.11); for (let k = 0; k < 7; k++) { const w = k * 0.9 + x; kit.bar(k % 2 ? '#6f9a3c' : '#5a8a34', [x, y, h + 5.1], [x + Math.cos(w) * 1.7, y + Math.sin(w) * 1.7, h + 4.6 + (k % 3) * 0.5], 0.09, null, 0.5); }
      kit.add(LEAF, '#4f8234', x + 0.3, y - 0.5, h + 0.5, 0.9, 1, 0.9, x);
    }
    for (let k = 0; k < 14; k++) { const t = k / 13, x = 17.4 + t * 4.4, y = -414.9 - t * 4.6; for (const v of [0, 1]) kit.add(LEAF, v ? '#d9803a' : '#6fa043', x + v * 0.7, y + v * 0.7, land(x, y) + 0.3, 0.5, 0.55, 0.5, k); }
  }

  // Nanyang Hill: a glass roof on dark steel over the road between Nanyang House and number 12, dark doors at the foot of the house
  {
    const p = [603.7, 450.6], a = Math.atan2(17.7, 33.8), n = [Math.sin(a), -Math.cos(a)], at = (u, v) => [p[0] + Math.cos(a) * u + n[0] * v, p[1] + Math.sin(a) * u + n[1] * v], h = land(...at(16, 1)) + 5.2;
    kit.box('#9fc3c4', ...at(14, 3.1), h + 0.42, 11.4, 6, 0.08, a);
    for (const u of [8.6, 12.2, 15.8, 19.4]) kit.box('#3c4247', ...at(u, 3.1), h, 0.3, 6, 0.42, a); for (const v of [0.5, 2.9, 5.6]) kit.box('#3c4247', ...at(14, v), h + 0.1, 11.4, 0.2, 0.3, a);
    for (const u of [17.4, 21]) kit.box('#8d979c', ...at(u, 1.5), land(...at(u, 1.5)) - 0.2, 0.18, 0.18, h - land(...at(u, 1.5)) + 0.3, a);
    const foot = land(...at(16, 0.5));
    for (let k = 0; k < 11; k++) { const u = 1.8 + k * 3.1, b = land(...at(u, 0.3)); if (u > 37) break; kit.box(k < 7 ? '#2b3236' : '#d9d2c0', ...at(u, 0.12), b, 2.6, 0.2, 2.8, a); if (k < 7) for (const e of [-0.65, 0.65]) kit.box('#5d666a', ...at(u + e, 0.2), b, 0.1, 0.12, 2.8, a); }
    for (let k = 0; k < 6; k++) kit.box('#cbbd9c', ...at(19, 0.55), foot + 3.1 + k * 0.24, 37, 0.14, 0.12, a);
    // Number 12: a passage, a grey door and a long slit of a window
    const e = [627.4, 456], f = (u, v) => [e[0] - Math.cos(0.469) * u - Math.sin(0.469) * v, e[1] - Math.sin(0.469) * u + Math.cos(0.469) * v], z = land(...f(8, 1));
    kit.box('#2f2d2a', ...f(6.7, 0.03), z - 0.2, 2.3, 0.12, 3.2, 0.469); kit.box('#6d767c', ...f(9.6, 0.05), z - 0.2, 1.2, 0.14, 2.6, 0.469); kit.box('#efe9da', ...f(9.6, 0.4), z + 2.45, 1.7, 0.8, 0.12, 0.469);
    kit.box('#39424a', ...f(17, 0.05), z + 2.6, 7.4, 0.14, 0.6, 0.469); kit.box('#efe9da', ...f(17, 0.2), z + 3.2, 7.8, 0.5, 0.14, 0.469); for (const u of [8.3, 10.9]) kit.box('#23282b', ...f(u, 0.1), z + 2.1, 0.16, 0.2, 0.35, 0.469);
  }

  // Its west wing towards Nanyang View: plain walls with one row of green windows right under the roof
  const west = campus.buildings.find((b) => b.name === 'Nanyang Executive Center, west wing');
  west?.rings[0].forEach((p, i, r) => {
    const q = r[(i + 1) % r.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]), a = Math.atan2(q[1] - p[1], q[0] - p[0]), n = Math.max(1, Math.round(len / 5.5)); if (len < 6 || p[0] > 690 && Math.sin(a) < 0 && len > 30) return;
    for (let k = 0; k < n; k++) { const u = (k + 0.5) * len / n; kit.box('#2f7f70', p[0] + Math.cos(a) * u + Math.sin(a) * 0.08, p[1] + Math.sin(a) * u - Math.cos(a) * 0.08, west.top - 2.5, len / n - 0.6, 0.16, 1.8, a); }
  });

  // Nanyang Executive Centre, road side: two boxes of green glass over dark doors, a glass roof at the way in
  for (const [p, q, from, to] of [[[722, 616.8], [751.7, 606.8], 12.4, 22.6], [[685.9, 628.9], [722, 616.8], 15, 26]]) {
    const a = Math.atan2(q[1] - p[1], q[0] - p[0]), n = [Math.sin(a), -Math.cos(a)], at = (u, v) => [p[0] + Math.cos(a) * u + n[0] * v, p[1] + Math.sin(a) * u + n[1] * v], m = (from + to) / 2, w = to - from, len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    kit.box('#3f9c89', ...at(m, 0.5), -20.6, w, 1.1, 7.6, a); for (let h = -20.6; h < -12.9; h += 1.27) kit.box('#7cc0af', ...at(m, 0.52), h, w + 0.05, 1.12, 0.08, a); for (let u = from; u <= to + 0.1; u += w / 4) kit.box('#7cc0af', ...at(u, 0.52), -20.6, 0.08, 1.12, 7.6, a);
    const foot = Math.min(land(...at(from, 1)), land(...at(to, 1))); kit.box('#2c3a3c', ...at(m, 0.1), foot - 0.2, w - 0.8, 0.2, -20.9 - foot, a); for (let u = from + 0.4; u < to; u += 1.55) kit.box('#dfe3e0', ...at(u, 0.2), foot - 0.2, 0.1, 0.16, -20.9 - foot, a);
    for (let u = 2.6; u < len; u += 2.6) if (u < from || u > to) kit.box('#d6d0c4', ...at(u, 0.05), foot - 0.2, 0.08, 0.14, -12.4 - foot, a);
  }
  {
    const x = 722.4, y = 612.4, a = -0.33, h = land(x, y) + 5, at = (u, v) => [x + Math.cos(a) * u - Math.sin(a) * v, y + Math.sin(a) * u + Math.cos(a) * v];
    kit.box('#a9cfc9', x, y, h, 10, 7, 0.1, a); for (const u of [-5, -1.7, 1.7, 5]) kit.box('#dfe3e2', ...at(u, 0), h - 0.28, 0.2, 7, 0.28, a);
    for (const u of [-4.6, 4.6]) { const f = at(u, -3); kit.add(CYL, '#dfe3e2', ...f, (land(...f) + h) / 2, 0.16, h - land(...f), 0.16); }
  }

  // Campus Clubhouse: the restaurant's one long roof slopes down towards the road, a thick pale edge over dark glass, palms in front
  {
    const c = [[733.9, 579.4], [756, 572.9], [761.1, 590.7], [739.5, 597]], north = -23.2, south = -19.6, r = [[-1, -0.6], [0.6, -0.9], [0.9, 0.6], [-0.7, 0.9]].map(([dx, dy], i) => [c[i][0] + dx, c[i][1] + dy, i < 2 ? south : north]);
    const v = [], tri = (...p) => p.forEach((q) => v.push(q[0], q[2], -q[1])), quad = (p, q, s, t) => { tri(p, q, s); tri(p, s, t); }, up = (p, h) => [p[0], p[1], p[2] + h], solid = (pts, low, high, color) => {
      v.length = 0; const n = pts.length; quad(...pts.map((p) => up(p, high))); quad(...pts.map((p) => up(p, low)).reverse()); pts.forEach((p, i) => { const q = pts[(i + 1) % n]; quad(up(p, low), up(q, low), up(q, high), up(p, high)); });
      const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(v.slice(), 3)); m.computeVertexNormals(); const o = new THREE.Mesh(m, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide })); o.castShadow = o.receiveShadow = true; scene.add(o);
    };
    solid(r, 0, 1, '#dcd6ca'); solid(r.map((p, i) => [p[0] + [0.5, -0.5, -0.5, 0.5][i], p[1] + [0.5, 0.5, -0.5, -0.5][i], p[2]]), 1, 1.12, '#9a5246');
    solid(c.map((p, i) => [...p, i < 2 ? south : north]), -4.5, 0, '#3a4346');
    const p = c[3], q = c[0], len = Math.hypot(q[0] - p[0], q[1] - p[1]), a = Math.atan2(q[1] - p[1], q[0] - p[0]), n = [Math.sin(a), -Math.cos(a)], at = (u, w) => [p[0] + Math.cos(a) * u + n[0] * w, p[1] + Math.sin(a) * u + n[1] * w];
    for (let k = 0; k <= 4; k++) { const u = 0.3 + (len - 0.6) * k / 4, foot = land(...at(u, 0.3)); kit.box('#e6ddcb', ...at(u, 0.15), foot - 0.3, 0.6, 0.4, north + (south - north) * k / 4 - foot + 0.3, a); }
    kit.box('#e6ddcb', ...at(len - 1.6, 0.12), land(...at(len, 0.3)) - 0.3, 2.6, 0.3, 5.2, a);
    for (const [u, w] of [[4, 2.6], [9, 3.2], [12, 2.2], [15, 3]]) { const [x, y] = at(u, w), h = land(x, y); kit.add(CYL, '#a39a88', x, y, h + 3.6, 0.19, 7.4, 0.19); for (let k = 0; k < 11; k++) { const t = k * 0.571 + u; kit.bar(k % 2 ? '#5f8f3a' : '#4c7a30', [x, y, h + 7.2], [x + Math.cos(t) * 2, y + Math.sin(t) * 2, h + 6.6 + (k % 3) * 0.7], 0.1, null, 0.8); } }
    for (let u = 1; u < len + 1; u += 0.9) { const [x, y] = at(u, 3.9); kit.add(LEAF, '#6b9a35', x, y, land(x, y) + 0.3, 0.6, 0.6, 0.5, u); const [s, t] = at(u, 1.6); kit.add(LEAF, Math.round(u * 3) % 5 ? '#4f8a35' : '#a8475a', s, t, land(s, t) + 0.6, 0.7, 1.2, 0.7, u); }
  }

  // Graduate Hall 2: a ceiling of timber slats on grey posts over the drive, the open floor behind it
  {
    const x = 547.4, y = 1140.6, l = 12, w = 10.6, h = land(545, 1141) + 4.4;
    kit.box('#8d9092', x, y, h + 0.35, l, w, 0.35, 0); for (let k = 0; k < 30; k++) kit.box(k % 2 ? '#c98f4e' : '#b67d40', x - l / 2 + 0.3 + k * (l - 0.6) / 29, y, h, 0.17, w - 0.2, 0.34, 0);
    for (const [px, py] of [[545.2, 1137], [551.6, 1137], [545.2, 1144.6], [551.6, 1144.6]]) { const g = land(px, py); kit.box('#8f9496', px, py, g - 0.3, 0.32, 0.32, h - g + 0.4, 0); }
    const wall = 1134.6, g = land(547, 1134) - 0.4; kit.box('#33363a', 547.4, wall + 0.1, g, 11.6, 0.3, h - g, 0);
    for (const px of [541.6, 544.4, 549.8, 553.2]) kit.box('#74787a', px, wall + 0.25, g, 0.5, 0.5, h - g, 0); kit.box('#d9dcd9', 547.2, wall + 0.28, g + 1.4, 3.6, 0.1, 1.1, 0); for (const px of [546.2, 547.2, 548.2]) kit.box('#74787a', px, wall + 0.32, g + 1.4, 0.12, 0.1, 1.1, 0); kit.box('#e0ae33', 551.6, wall + 0.6, g + 0.4, 0.3, 0.3, 1.1, 0);
  }

  // Block 18: a low stone garden wall with a clipped hedge between the road and the lawn
  {
    const line = [[767.5, -99], [770.5, -88], [772.5, -76], [773.5, -63]];
    along(line, 1.5, (x, y, a, l, k) => { const g = land(x, y); kit.box(k % 2 ? '#857b6b' : '#7a7164', x, y, g - 0.4, l + 0.05, 0.45, 1.05, a); kit.box('#a0967f', x, y, g + 0.65, l + 0.05, 0.5, 0.08, a); });
    along(line, 1, (x, y, a, l, k) => { const X = x - Math.sin(a) * 0.9, Y = y + Math.cos(a) * 0.9; kit.add(LEAF, k % 2 ? '#7fae3a' : '#6d9c35', X, Y, land(X, Y) + 0.55, 0.75, 0.9, 0.6, k); });
  }

  // A side of a building: a function that gives a point `u` metres along it and `v` metres in front of it, its length and its direction
  const side = (p, q) => { const len = Math.hypot(q[0] - p[0], q[1] - p[1]), a = Math.atan2(q[1] - p[1], q[0] - p[0]), n = [Math.sin(a), -Math.cos(a)]; return { len, a, at: (u, v) => [p[0] + Math.cos(a) * u + n[0] * v, p[1] + Math.sin(a) * u + n[1] * v] }; };

  // Hall 8, Block 41: open corridors on the side of the yard, between pillars that are red at the foot
  {
    const { len, a, at } = side([424.6, 570.6], [387.1, 539.5]), b = campus.buildings.find((o) => o.name === 'Block 41'), n = 11, step = len / n;
    if (b) {
      kit.box('#e8dbd2', ...at(len / 2, 0.16), b.low, len, 0.12, b.top - b.low - 0.1, a);
      for (let f = 0; f < 4; f++) {
        const h = b.top - 3.3 * (f + 1); kit.box('#e8dbd2', ...at(len / 2, 0.5), h - 0.25, len, 0.8, f === 3 ? 0.3 : 0.95, a); if (f < 3) kit.box(f === 1 ? '#3f6b52' : '#8a8f92', ...at(len / 2, 0.86), h + (f === 1 ? 0.7 : 1), len, 0.06, 0.07, a);
        for (let k = 0; k < n; k++) { const u = (k + 0.5) * step; kit.box('#8c8077', ...at(u, 0.24), h + 0.1, step - 0.7, 0.06, 2.45, a); kit.box('#40342d', ...at(u - 0.7, 0.28), h + 0.1, 0.9, 0.06, 2.05, a); kit.box('#4a565c', ...at(u + 0.75, 0.28), h + 1, 1.1, 0.06, 1.05, a); }
      }
      for (let k = 0; k <= n; k++) {
        const u = Math.min(len - 0.3, Math.max(0.3, k * step)), g = land(...at(u, 0.6)) - 0.3, red = b.top - 8.6;
        kit.box('#e8dbd2', ...at(u, 0.6), red, 0.65, 0.95, b.top - red - 0.5, a); kit.box('#b8472f', ...at(u, 0.6), g, 0.65, 0.95, red - g, a); kit.box('#33302e', ...at(u, 0.6), g, 0.72, 1.02, 1.4, a); kit.box('#33302e', ...at(u, 0.6), red - 0.12, 0.72, 1.02, 0.28, a);
        kit.box('#4b2f27', ...at(u, 0.95), b.top - 1.1, 0.25, 0.5, 1, a);
      }
      for (const [k, f] of [[1, 1], [2, 0], [5, 1], [8, 0], [9, 1], [10, 0]]) for (const e of [-0.5, 0.5]) kit.box('#dfe0dd', ...at((k + 0.5) * step + e * 1.1, 1.05), b.top - 3.3 * (f + 1) + 0.15, 0.85, 0.35, 0.62, a);
    }
    // The low common block: a dark stone foot and a wide tiled edge
    const low = campus.buildings.find((o) => o.name === 'Common block' && o.top - o.ground < 4);
    low?.rings[0].forEach((p, i, r) => { const e = side(p, r[(i + 1) % r.length]); if (e.len < 2.5) return; const g = Math.min(land(...e.at(0, 0.3)), land(...e.at(e.len, 0.3))); kit.box('#4f4b48', ...e.at(e.len / 2, 0.08), g - 0.4, e.len + 0.1, 0.2, Math.max(land(...e.at(0, 0.3)), land(...e.at(e.len, 0.3))) - g + 1.5, e.a); });
  }

  // Hall 6: round balconies one above the other at the corner towards Lien Ying Chow Drive
  {
    const b = campus.buildings.find((o) => o.name === 'Blk 34'), x = 637.6, y = 168.8;
    if (b) { for (let h = b.top - 3.3; h > land(x, y) + 1.5; h -= 3.3) { kit.add(CYL, '#e6dfb4', x, y, h + 0.45, 2.5, 1.15, 2.5); kit.add(CYL, '#8f8a80', x, y, h + 1.03, 2.3, 0.04, 2.3); } kit.add(CYL, '#efe9d2', x, y, (land(x, y) + b.top) / 2, 0.8, b.top - land(x, y), 0.8); kit.add(CYL, '#e6dfb4', x, y, b.top - 0.1, 2.1, 0.35, 2.1); }
  }

  // Saraca Hall: pink lower floors with green glass behind a long flat canopy, slim hanging trees on the island in front
  for (const [p, q] of [[[400.1, 1068.9], [383.6, 1040]], [[443.9, 1093.6], [400.1, 1068.9]]]) {
    const { len, a, at } = side(p, q), n = Math.round(len / 3.6), step = len / n;
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) * step, g = land(...at(u, 1)); kit.box('#4c4744', ...at(u, 0.3), g - 1.5, step + 0.04, 0.2, 5.1, a); kit.box('#4f9b85', ...at(u, 0.42), g + 0.3, step - 1, 0.1, 2.6, a); kit.box('#e4e8e4', ...at(u, 0.46), g + 0.3, 0.08, 0.1, 2.6, a);
      kit.box('#cfa394', ...at(u, 0.3), g + 3.6, step + 0.04, 0.24, 3.7, a); kit.box('#4f9b85', ...at(u, 0.42), g + 4.3, 1.9, 0.1, 2, a); kit.box('#e4e8e4', ...at(u, 0.46), g + 4.3, 0.08, 0.1, 2, a);
    }
    const h = Math.max(land(...at(0, 2)), land(...at(len, 2)), land(...at(len / 2, 2))) + 3.4; kit.box('#e4e6e5', ...at(len / 2, 1.8), h, len + 1, 2.8, 0.3, a);
    for (let k = 0; k <= n; k += 1) { const g = land(...at(k * step, 2.8)); kit.box('#5b6166', ...at(k * step, 2.8), g - 0.2, 0.18, 0.18, h - g + 0.2, a); }
  }
  for (const [x, y] of [[382.5, 1061], [378.4, 1060], [376.3, 1058.4]]) {
    const g = land(x, y); kit.add(CYL, '#8a7f6c', x, y, g + 3.8, 0.12, 7.6, 0.12); for (let k = 0; k < 9; k++) kit.add(LEAF, k % 2 ? '#6fa348' : '#5c8f3c', x + Math.cos(k * 2.4) * 0.5, y + Math.sin(k * 2.4) * 0.5, g + 2.6 + k * 0.65, 0.75 - k * 0.04, 1.6, 0.75 - k * 0.04, k);
  }
  for (let k = 0; k < 16; k++) { const x = 375 + (k % 8) * 1.1, y = 1063.4 + (k > 7 ? 1 : 0) - (k % 8) * 0.1; kit.add(LEAF, k % 3 ? '#7fae3f' : '#94b84c', x, y, land(x, y) + 0.35, 0.75, 0.8, 0.7, k); }

  // Hall 16, Block 16E: open landings in the white end wall, a blue slide and steps down the slope beside it
  {
    const { len, a, at } = side([14.8, 459.5], [23.5, 448.7]), b = campus.buildings.find((o) => o.name === 'Blk 16E');
    if (b) for (let h = b.top - 2.8; h > b.ground + 0.4; h -= 3.3) { kit.box('#3a3a36', ...at(len * 0.62, 0.1), h, 1.5, 0.2, 2.1, a); kit.box('#f0eee4', ...at(len * 0.62, 0.16), h, 1.5, 0.2, 0.85, a); }
    const line = [[31, 450.4], [28.4, 447.6], [25.8, 445], [23, 442.6]].map(([x, y], i) => [x, y, land(x, y) + [2.2, 1.5, 0.9, 0.25][i]]);
    line.slice(1).forEach((q, i) => { const p = line[i]; kit.bar('#2f6fc4', p, q, 0.12, null, 0.8); for (const s of [-0.4, 0.4]) kit.bar('#2f6fc4', [p[0] - s * 0.7, p[1] + s * 0.7, p[2] + 0.25], [q[0] - s * 0.7, q[1] + s * 0.7, q[2] + 0.25], 0.12); });
    for (let k = 0; k < 14; k++) { const t = k / 13, x = 33 - 7.6 * t, y = 448.6 - 7.4 * t; kit.box('#d9d6cc', x, y, land(x, y) - 0.4, 0.75, 1.4, 0.52, Math.atan2(-7.4, -7.6)); }
    for (const s of [0, 1]) { const x = [32.4, 26.4][s], y = [448, 442][s]; kit.box('#8d979c', x, y, land(x, y), 0.08, 0.08, 1.1, 0); } kit.box('#7a5a3c', 31.4, 450.8, land(31.4, 450.8) - 0.2, 1.6, 1.6, 2.3, 0.78);
  }

  // Tamarind Hall: white round columns where the drive runs below the block, green panels beside the opening
  {
    const over = campus.buildings.find((o) => o.over && o.name === 'Tamarind Hall'), { len, a, at } = side([386.9, 974.5], [430, 1038.4]);
    if (over) {
      for (const v of [-1.2, -11.2]) for (const u of [8.2, 14.4, 20.6]) { const g = land(...at(u, v)); kit.add(CYL, '#eceded', ...at(u, v), (g + over.low) / 2, 0.55, over.low - g, 0.55); }
      kit.box('#e2e3e1', ...at(16, 0.35), over.low - 0.5, 24.5, 0.7, 1.7, a);
    }
    const g = land(...at(29.5, 0.5)); for (const [k, c] of ['#3f9a4c', '#e9ecec', '#3b8f86'].entries()) kit.box(c, ...at(28.7 + k * 1.3, 0.3), g + 3, 1.3, 0.3, 27, a);
    for (let h = 0; h < 4; h++) kit.box('#7f8b93', ...at(30, 0.48), g + 6 + h * 6.6, 3.9, 0.08, 0.25, a);
  }

  // Hall 9, Block 44: plain stair tower at the road, small windows in pairs over a red band and a dark stone foot
  {
    const b = campus.buildings.find((o) => o.name === 'Block 44');
    if (b) for (const [p, q] of [[[458.8, 688.7], [456.2, 681]], [[456.2, 681], [457.9, 680.4]], [[457.9, 680.4], [453.5, 667.7]]]) {
      const { len, a, at } = side(p, q), g = Math.min(land(...p), land(...q)) - 0.5, foot = Math.max(land(...p), land(...q)) + 1.2, red = foot + 2.9;
      for (const [c, z, top] of [['#5a5552', g, foot], ['#b8472f', foot, red], ['#eee9e4', red, b.top - 0.3]]) kit.box(c, ...at(len / 2, 0.1), z, len + 0.2, 0.22, top - z, a);
      kit.box('#4b4745', ...at(len / 2, 0.14), red - 0.1, len + 0.24, 0.26, 0.25, a);
      if (len > 4) for (let f = 0; f < 4; f++) for (const t of len > 10 ? [0.16, 0.26, 0.5, 0.74, 0.84] : [0.25, 0.42, 0.75]) { const h = b.top - 2.4 - f * 3.3; kit.box('#2f5a4a', ...at(len * t, 0.16), h - 0.08, 1.02, 0.22, 1.16, a); kit.box('#2c3134', ...at(len * t, 0.2), h, 0.84, 0.22, 1, a); }
    }
  }

  // Hall 9, common block: a gallery on red pillars along the drive, stairs up to it and a roofed bridge to Block 46
  {
    const b = campus.buildings.find((o) => o.style === 'redhall' && within(o.rings[0], 471, 770)), { len, a, at } = side([470.2, 794.8], [452.7, 773.3]);
    if (b) {
      const h = b.top - 3.3, rail = (p, q) => { const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.5); kit.bar('#d9cfc4', [...p, h + 1.1], [...q, h + 1.1], 0.14); for (let k = 0; k <= n; k++) kit.box('#8f8a86', p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n, h + 0.2, 0.05, 0.05, 0.9, a); };
      kit.box('#e0cfc0', ...at(len / 2, 1.3), h - 0.25, len, 2.6, 0.45, a); kit.box('#b8472f', ...at(len / 2, 2.4), h - 0.75, len, 0.35, 0.55, a); rail(at(0, 2.5), at(len - 3.4, 2.5));
      const z = land(...at(len + 7, 1.8)); for (let k = 0; k < 24; k++) { const t = (k + 0.5) / 24; kit.box('#cbbfb4', ...at(len - 0.4 + 7.4 * t, 1.8), h - 0.3 - (h - z) * t, 0.33, 1.5, 0.22, a); }
      for (const v of [1, 2.6]) { kit.bar('#eee6de', [...at(len - 0.4, v), h - 0.25], [...at(len + 7, v), z + 0.1], 0.45, null, 0.12); kit.bar('#8f8a86', [...at(len - 0.4, v), h + 0.95], [...at(len + 7, v), z + 1.2], 0.07); }
      kit.box('#b8472f', ...at(len / 2, 0.14), h - 2.6, len, 0.1, 2.3, a); for (let k = 0; k < 8; k++) kit.box(k % 3 ? '#2f3a40' : '#22282c', ...at((k + 0.5) * len / 8, 0.22), h - (k % 3 ? 2.2 : 4.3), 1.5, 0.1, k % 3 ? 1.1 : 3.2, a);
      kit.box('#6b3a2c', ...at(len / 2, 1.2), b.top - 0.1, len + 0.6, 3.4, 0.2, a);
      for (let k = 0; k < 7; k++) { const u = 0.4 + k * (len - 0.8) / 6, g = land(...at(u, 2.4)) - 0.3; kit.box('#b8472f', ...at(u, 2.4), g, 0.55, 0.55, h - 0.5 - g, a); kit.box('#57514e', ...at(u, 2.4), g, 0.85, 0.85, 1.1, a); kit.box('#e6d9cf', ...at(u, 2.4), h, 0.45, 0.45, b.top - h, a); kit.box('#33302e', ...at(u, 2.4), h + 0.1, 0.52, 0.52, 0.25, a); }
      const from = at(len - 1.7, 2.5), to = [442.6, 781.6], d = Math.hypot(to[0] - from[0], to[1] - from[1]), e = Math.atan2(to[1] - from[1], to[0] - from[0]), n = [Math.sin(e) * 1.5, -Math.cos(e) * 1.5], mid = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
      kit.box('#e0cfc0', ...mid, h - 0.35, d, 3, 0.55, e); kit.box('#8a4433', ...mid, h + 2.9, d + 0.6, 3.8, 0.22, e);
      for (const s of [-1, 1]) { rail([from[0] + n[0] * s, from[1] + n[1] * s], [to[0] + n[0] * s, to[1] + n[1] * s]); for (const t of [0.05, 0.5, 0.95]) kit.box('#e6d9cf', from[0] + (to[0] - from[0]) * t + n[0] * s, from[1] + (to[1] - from[1]) * t + n[1] * s, h, 0.25, 0.25, 2.95, a); }
    }
  }

  // Hall 14, Block 66: the long side at the road, with two orange fields, open stair landings and small dark windows
  {
    const b = campus.buildings.find((o) => o.name === 'Blk 66'), { len, a, at } = side([61.5, 745], [84.6, 713.4]);
    if (b) {
      const wall = (c, u0, u1, z0, z1, v = 0.12) => kit.box(c, ...at((u0 + u1) / 2, v), z0, u1 - u0, 0.24, z1 - z0, a), T = b.top - 0.25;
      wall('#efeade', 0, len, b.ground - 6, T); wall('#eda23c', 0, 3.8, T - 6.6, T, 0.15); wall('#eda23c', 13.9, 23.5, T - 6.6, T, 0.15);
      for (let f = 0; f < 3; f++) { const z = T - 3.3 * f - 2.9; wall('#2b2d2f', 9.1, 11, z, z + 2.3, 0.15); wall('#e4ddcf', 9.1, 11, z, z + 0.7, 0.18); for (const u of [12.4, 18.2, 20.2, 28.7, 31, 34, 36.4]) { wall('#d8d1c2', u - 0.65, u + 0.65, z + 0.85, z + 2.05, 0.15); wall('#3a3330', u - 0.55, u + 0.55, z + 0.95, z + 1.95, 0.18); } }
      const g = land(...at(3.4, 0.3)); wall('#2f6fc4', 2.9, 3.9, g + 1.6, g + 2.7, 0.15);
    }
  }

  // Hall 13: blue parapets on the open corridors above the road
  for (const [p, q] of [[[6.3, 665.5], [-2.8, 673.3]]]) {
    const { len, a, at } = side(p, q), b = campus.buildings.find((o) => o.over && within(o.rings[0], 0, 667));
    if (!b) break;
    kit.box('#35322f', ...at(len / 2, 0.06), b.low + 1, len, 0.1, b.top - b.low - 1.4, a);
    for (let h = b.low + 0.1; h < b.top - 2; h += 3.3) { kit.box('#d9d4c8', ...at(len / 2, 0.45), h - 0.1, len, 0.9, 0.4, a); kit.box(h < b.low + 1 ? '#e9e5da' : '#4c86c6', ...at(len / 2, 0.85), h + 0.3, len - 0.6, 0.12, 1.05, a); }
    for (const u of [0.35, len - 0.35]) { const g = land(...at(u, 0.4)); kit.box('#e4dfd3', ...at(u, 0.4), g - 0.3, 0.7, 0.9, b.top - g, a); kit.box('#3b3a38', ...at(u, 0.4), g - 0.3, 0.76, 0.96, 0.9, a); }
  }

  // Nanyang View, the first block: a plain end wall with two bay windows one above the other
  {
    const b = campus.buildings.find((o) => within(o.rings[0], 651, 784)), { len, a, at } = side([643.7, 786.2], [652.3, 777.1]);
    if (b) {
      const g = b.ground - 2, box = (c, u, v, z, w, d, h) => kit.box(c, ...at(u, v), z, w, d, h, a), z = land(...at(len / 2, 1));
      box('#cdbdb8', len / 2, 0.35, g, len, 0.7, b.top - g - 0.2);
      for (const h of [1.3, 7.6]) { box('#efece8', 9.8, 1.1, z + h - 0.7, 3.1, 1.5, 0.8); box('#2f3f45', 9.8, 1.05, z + h, 2.8, 1.3, 4.4); box('#efece8', 9.8, 1.1, z + h + 4.4, 3.1, 1.5, 0.4); for (const u of [8.4, 9.33, 10.27, 11.2]) box('#5c6b70', u, 1.72, z + h, 0.1, 0.08, 4.4); box('#5c6b70', 9.8, 1.72, z + h + 2.6, 2.8, 0.08, 0.1); for (const u of [5.8, 7.6]) box('#39464b', u, 0.72, z + h + 3.6, 1.5, 0.08, 0.75); }
    }
    for (let k = 0; k < 9; k++) { const [x, y] = at(k * 1.35 + 0.4, 2.4 + (k % 2) * 0.5); kit.add(LEAF, k % 2 ? '#6d9a45' : '#86ad57', x, y, land(x, y) + 0.5, 1, 1.2, 0.9, k); }
  }

  // The low hall between Halls 14 and 15: a white awning and a pointed tiled roof over its door
  {
    const b = campus.buildings.find((o) => within(o.rings[0], 151, 825) && o.top - o.ground < 5), { len, a, at } = side([150.2, 821.2], [154.8, 823.9]);
    if (b) { kit.box('#f2f3f1', ...at(len / 2, 1.5), b.top - 0.9, len + 1.6, 3.2, 0.16, a); for (const u of [-0.5, len + 0.5]) { const g = land(...at(u, 2.8)); kit.box('#dcdcd8', ...at(u, 2.8), g, 0.14, 0.14, b.top - 0.9 - g, a); } kit.box('#26302f', ...at(len / 2, 0.1), b.top - 3.6, 2.6, 0.2, 2.6, a); }
  }

  // Hall 11, common block: the arcade at the drive, green frames between pale piers with a dark tiled foot, a small stair tower behind
  {
    const { len, a, at } = side([575.7, 1066.6], [560.2, 1046.2]), b = campus.buildings.find((o) => o.style === 'redhall' && within(o.rings[0], 572, 1052));
    if (b) {
      const box = (c, u, v, z, w, d, h) => kit.box(c, ...at(u, v), z, w, d, h, a), n = 6, step = len / n, h = Math.max(...[0, 0.5, 1].map((t) => land(...at(len * t, 1)))), top = Math.max(b.top + 0.5, h + 4.3), low = h - 2.5;
      box('#e6d6cd', len / 2, 0.1, low, len, 0.2, h + 3 - low); box('#ecdcd3', len / 2, 0.55, h + 2.9, len + 0.4, 1.1, top - h - 2.9); box('#f3ebe4', len / 2, 0.6, top, len + 0.7, 1.4, 0.18); box('#a9a49c', len / 2, 0.9, low, len, 1.8, h + 0.06 - low);
      for (let k = 0; k <= n; k++) { const u = Math.min(len - 0.4, Math.max(0.4, k * step)); box('#ecdcd3', u, 0.75, h, 0.8, 0.7, 3); box('#6b4a42', u, 0.76, h, 0.86, 0.78, 1.25); }
      for (let k = 0; k < n; k++) { const u = (k + 0.5) * step; box('#2f6b4c', u, 0.98, h + 2.65, step - 0.8, 0.3, 0.28); for (const s of [-1, 1]) box('#2f6b4c', u + s * (step / 2 - 0.5), 0.98, h, 0.2, 0.3, 2.7); box('#2b2a2c', u + 0.9, 0.24, h, 1, 0.08, 2.2); box('#3b3a3d', u - 0.8, 0.24, h + 1.3, 1.2, 0.08, 0.8); }
      tower({ at: at(len - 5, -13), turn: 53, wide: 4.2, deep: 4.2, low: h, top: h + 10, color: '#efe2da', rows: 1, cols: 1 });
    }
  }

  // Hall 3: a long glass roof on grey steel above the sandstone wall
  {
    const line = [[60.2, 566.2], [63.4, 569.8], [79.8, 588.3], [84.6, 588.4]], z = Math.max(...line.map((p) => land(...p))) + 6.4;
    line.slice(1).forEach((q, i) => {
      const { len, a, at } = side(q, line[i]); kit.box('#7fc0b6', ...at(len / 2, -0.6), z + 0.1, len + 0.6, 4.6, 0.1, a, { transparent: true, opacity: 0.75 }); for (const v of [1.7, -0.6, -2.8]) kit.box('#59626b', ...at(len / 2, v), z - 0.05, len + 0.6, 0.16, 0.2, a);
      const n = Math.max(1, Math.round(len / 3)); for (let k = 0; k <= n; k++) { kit.box('#59626b', ...at(len * k / n, -0.6), z - 0.08, 0.14, 4.6, 0.2, a); if (k % 2 === 0) kit.box('#59626b', ...at(len * k / n, -1.4), z - 2.2, 0.22, 0.22, 2.2, a); }
    });
  }

  // Nanyang Terrace, road side: white piers between tall blue windows, doors with a patterned or a plain panel above
  {
    const { len, a, at } = side([316.8, 165.1], [385.7, 187]), b = campus.buildings.find((o) => within(o.rings[0], 354, 184));
    if (b) {
      const z = b.ground - 0.1, box = (c, u0, u1, z0, z1, v = 0.12) => kit.box(c, ...at((u0 + u1) / 2, v), z + z0, u1 - u0, 0.24, z1 - z0, a);
      box('#eceeec', 0, len, -2.5, b.top - z - 0.15); box('#4c5a66', 0, len, -2.5, 0.35, 0.15); box('#d9dcda', 0, len, 3.05, 3.2, 0.2);
      const glass = (u0, u1, z0, z1) => { box('#34444f', u0, u1, z0, z1, 0.15); const n = Math.round((u1 - u0) / 0.75); for (let k = 0; k <= n; k++) box('#e8ebea', u0 + (u1 - u0) * k / n - 0.04, u0 + (u1 - u0) * k / n + 0.04, z0, z1, 0.18); box('#e8ebea', u0, u1, z0 + (z1 - z0) * 0.62, z0 + (z1 - z0) * 0.62 + 0.07, 0.18); };
      for (let k = -1; k < 6; k++) {
        const s = 4.5 + k * 12.1, room = (u0, u1, big) => { const l = Math.max(0.4, s + u0), r = Math.min(len - 0.4, s + u1); if (r - l < 1) return; glass(l, r, big ? 0.45 : 1.3, 2.75); glass(l, r, big ? 3.6 : 4, 5.75); if (!big) { box('#f6f7f5', l, r, 1.12, 1.3, 0.28); box('#f6f7f5', l, r, 3.82, 4, 0.28); } };
        if (s > 0) { box('#3b3536', s + 0.4, s + 1.7, 0, 2.3, 0.15); if (k % 2) for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) box('#aeb4b4', s + 0.2 + i * 0.36, s + 0.38 + i * 0.36, 3.5 + j * 0.34, 3.68 + j * 0.34, 0.15); for (const u of [s, s + 2.1]) box('#f6f7f5', u - 0.12, u + 0.12, -0.5, b.top - z - 0.15, 0.3); }
        room(2.4, 5.2, true); room(5.8, 9.4, false); room(9.7, 11.8, true);
      }
    }
  }

  // NIE Block 5, end wall at Nanyang Crescent: rows of small openings, a curved landing, a stone wall with a hedge and a fence along the lawn
  {
    const { a, at } = side([-444.5, 531.7], [-481.1, 521.9]), b = campus.buildings.find((o) => /BLK 5/.test(o.name ?? ''));
    if (b) {
      const z = land(...at(8, 6)), hole = (u, h, w, t) => { kit.box('#e9e6dc', ...at(u, 0.12), z + h - 0.15, w + 0.3, 0.24, t + 0.3, a); kit.box('#4a4b48', ...at(u, 0.16), z + h, w, 0.24, t, a); };
      for (const u of [3.4, 7, 10.6]) { hole(u, 15, 2.6, 1.7); hole(u, 11.6, 2.6, 1.7); } for (const u of [2.6, 4.6, 6.6, 8.6]) hole(u, 8.2, 1, 1.5); hole(4.5, 3.2, 4.4, 2.1); hole(22, 3, 4, 2.8);
      kit.add(CYL, '#f0ede3', ...at(16, 0), z + 8.4, 2.4, 1.1, 2.4); kit.add(CYL, '#4a4b48', ...at(16, 0), z + 9.8, 2.1, 1.7, 2.1); kit.add(CYL, '#f0ede3', ...at(16, 0), z + 10.9, 2.4, 0.5, 2.4); kit.bar('#f0ede3', [...at(17.6, 1), z + 8.4], [...at(21.6, 1), z + 6.2], 0.9, null, 0.25);
    }
    const e = side([-455.5, 543.8], [-484, 535.6]), n = 30;
    for (let k = 0; k < n; k++) for (let r = 0; r < 3; r++) { const u = (k + 0.5 + (r % 2) * 0.4) * e.len / n, g = land(...e.at(u, 0)); if (u < e.len) kit.box(['#b99a5e', '#a5834b', '#c7ad78', '#8f7446'][(k * 7 + r * 3) % 4], ...e.at(u, 0), g + r * 0.42 - (r ? 0 : 0.4), e.len / n - 0.03, 0.45 + (k % 3) * 0.05, r ? 0.41 : 0.81, e.a); }
    for (let k = 0; k < n; k++) { const u = (k + 0.5) * e.len / n, g = land(...e.at(u, 0)); kit.add(LEAF, k % 2 ? '#8aa83f' : '#9bb850', ...e.at(u, -0.7), g + 1.45, 0.75, 0.75, 0.6, k); if (k % 3 === 0) kit.box('#3f4a45', ...e.at(u, -1.4), g, 0.07, 0.07, 2.2, e.a); }
    kit.bar('#3f4a45', [...e.at(0, -1.4), land(...e.at(0, -1.4)) + 2.15], [...e.at(e.len, -1.4), land(...e.at(e.len, -1.4)) + 2.15], 0.06);
  }

  // Tan Lark Sye Walk, road side: blue-grey and white bays with rows of long windows, pierced screens over the doors
  {
    const { len, a, at } = side([419.5, 110], [466, 129]), b = campus.buildings.find((o) => within(o.rings[0], 440, 122));
    if (b) {
      const z = land(435, 112), top = b.top - 0.15, box = (c, u0, u1, z0, z1, v = 0.12, d = 0.24) => { const l = Math.max(0, u0), r = Math.min(len, u1); if (r - l > 0.05) kit.box(c, ...at((l + r) / 2, v), z + z0, r - l, d, z1 - z0, a); };
      const panes = (u0, u1, n, v) => { if (u0 < 0 || u1 > len) return; for (const [z0, z1] of [[1.35, 2.6], [4.55, 5.8], [7.4, 8.6]]) { box('#dfe4e6', u0 - 0.06, u1 + 0.06, z0 - 0.06, z1 + 0.06, v); for (let k = 0; k < n; k++) box('#2c3a44', u0 + (u1 - u0) * k / n + 0.03, u0 + (u1 - u0) * (k + 1) / n - 0.03, z0, z1, v + 0.03); } };
      box('#f1f2f2', 0, len, -3, top - z); box('#dfe3e4', 0, len, 3, 3.2, 0.2); box('#dfe3e4', 0, len, 3.35, 3.5, 0.2);
      for (let k = -1; k < 3; k++) {
        const s = 10.8 + k * 15.4;
        for (const u of [s + 2.7, s + 12.1]) { box('#93a5ae', u, u + 3.3, -3, top - z, 0.35, 0.7); panes(u + 0.25, u + 3.05, 4, 0.6); box('#dfe3e4', u - 0.05, u + 3.35, 3, 3.2, 0.42, 0.7); }
        panes(s + 6.4, s + 8.7, 3, 0.14); panes(s + 8.95, s + 11.5, 3, 0.14); box('#93a5ae', s + 6, s + 12.1, -3, 0.75, 0.5, 1); for (let i = 0; i < 7; i++) if (s + 6.5 + i * 0.85 > 0 && s + 6.5 + i * 0.85 < len) kit.add(LEAF, i % 2 ? '#5f9a43' : '#7bb054', ...at(s + 6.5 + i * 0.85, 0.7), z + 1, 0.55, 0.65, 0.4, i);
        if (s > 0) { box('#3a2622', s + 0.6, s + 2.1, 0.1, 2.4, 0.15); for (let i = 0; i < 5; i++) for (let j = 0; j < 13; j++) box('#3e474b', s + 0.25 + i * 0.5 + (j % 2) * 0.12, s + 0.45 + i * 0.5 + (j % 2) * 0.12, 3.7 + j * 0.4, 3.92 + j * 0.4, 0.15); }
      }
    }
  }

  // Physical and Mathematical Sciences, corner at Nanyang Link: a plain white end with a tall slot of windows, cooling units at its foot
  {
    const { a, at } = side([111.9, -447.6], [113.2, -396.2]), b = campus.buildings.find((o) => /Physical and Math/.test(o.name ?? '') && within(o.rings[0], 108, -440));
    if (b) {
      const z = land(...at(4, 2)), box = (c, u, v, h, w, d, t) => kit.box(c, ...at(u, v), z + h, w, d, t, a);
      box('#eef0f2', 6.5, 0.15, -2, 13.4, 0.3, b.top - z + 1.8); for (let h = 5.8; h < b.top - z - 2; h += 3.8) { box('#d4dade', 4, 0.32, h - 0.15, 2.2, 0.1, 3.3); box('#33434d', 4, 0.36, h, 1.9, 0.1, 3); box('#d4dade', 4, 0.4, h + 1.4, 1.9, 0.1, 0.12); }
      box('#f4f5f6', 1.2, 1.1, -1, 2.4, 1.6, 6.2); box('#dfe3e5', 5, 0.9, 5, 10.4, 1.8, 0.2); box('#3a444a', 4, 0.36, 1.6, 1.4, 0.1, 2.6);
      for (const [u, t] of [[6.2, 1.5], [7.7, 1.2], [9.4, 1.5], [11, 1]]) { box('#c9ced0', u, 1, -0.4, 1.2, 0.8, t + 0.4); kit.box('#7f888c', ...at(u, 1.42), z + t - 1, 0.8, 0.04, 0.8, a); } box('#b9bfc2', 8, 0.5, 3.3, 5, 0.1, 0.1); box('#b9bfc2', 7.4, 0.5, 0, 0.1, 0.1, 5);
    }
    for (let k = 0; k < 9; k++) { const x = 113.6 + (k % 3) * 1.1, y = -450.3 + Math.floor(k / 3) * 1; kit.add(LEAF, k % 2 ? '#3f7a34' : '#4c8a3c', x, y, land(x, y) + 0.7, 1.05, 1.7, 1, k); }
  }

  // Staff tower 21: balconies with dark railings and sliding white screens above the porch, broad-leaved plants and a strip of tall grass at the drive
  for (const [p, q] of [[[607.5, 858.6], [601.5, 850.2]], [[606.8, 868.1], [602.5, 862.1]]]) {
    const { len, a, at } = side(p, q), b = campus.buildings.find((o) => o.style === 'tower' && within(o.rings[0], 612, 855)); if (!b) break;
    for (let h = land(...at(len / 2, 2)) + 5.2; h < b.top - 3; h += 3.3) {
      kit.box('#eceeee', ...at(len / 2, 0.75), h - 0.2, len * 0.72, 1.5, 0.25, a); kit.box('#3b4347', ...at(len / 2, 0.06), h, len * 0.7, 0.12, 2.6, a); kit.box('#2f3538', ...at(len / 2, 1.42), h + 1, len * 0.72, 0.07, 0.08, a);
      for (let u = 0.15; u < 0.86; u += 0.05) kit.box('#2f3538', ...at(len * u, 1.42), h, 0.05, 0.05, 1, a);
      const s = Math.round(h) % 2 ? 0.26 : 0.7; for (let k = 0; k < 8; k++) kit.box('#f4f6f6', ...at(len * s, 1.3), h + 0.1 + k * 0.33, len * 0.2, 0.06, 0.24, a);
    }
  }
  for (let k = 0; k < 16; k++) { const x = 601.6 + k * 0.33, y = 865.6 + k * 0.6; kit.add(LEAF, k % 2 ? '#94b83e' : '#a6c74e', x, y, land(x, y) + 0.2, 0.5, 0.5, 0.45, k); }
  for (const [x, y] of [[603.4, 866.4], [606, 870.8]]) for (let i = 0; i < 7; i++) { const w = i * 0.9, g = land(x, y); kit.bar(i % 2 ? '#3f7d35' : '#558f3e', [x, y, g + 0.4], [x + Math.cos(w) * 0.9, y + Math.sin(w) * 0.9, g + 2.2 + (i % 3) * 0.35], 0.06, null, 0.42); }

  // A slim palm: thin trunk, a crown of long hanging leaves
  const palm = (x, y, h, k = 0) => {
    const g = land(x, y); kit.add(CYL, '#a79f92', x, y, g + h / 2, 0.16, h, 0.16);
    for (let i = 0; i < 11; i++) { const w = i * 0.571 + k, c = Math.cos(w), t = Math.sin(w), m = [x + c * 1.2, y + t * 1.2, g + h + 0.75 - (i % 2) * 0.35]; kit.bar(i % 2 ? '#4f8a3a' : '#5f9b43', [x, y, g + h - 0.1], m, 0.4, null, 0.05); kit.bar(i % 2 ? '#467f35' : '#568f3e', m, [x + c * 2.3, y + t * 2.3, g + h - 0.35 - (i % 2) * 0.5], 0.34, null, 0.05); }
  };

  // Medical school: the bridge over Nanyang Drive is a tall glass room with a planted ledge, then an open deck under the same high roof
  {
    const b = campus.buildings.find((o) => o.over && within(o.rings[0], -290, -75));
    if (b) {
      const base = b.top - 0.1, sill = 1.6, eave = 8, box = (c, s, u0, u1, v, z0, z1, d = 0.24) => kit.box(c, ...s.at((u0 + u1) / 2, v), z0, u1 - u0, d, z1 - z0, s.a), glassy = { transparent: true, opacity: 0.55 };
      const wall = (p, q, ledge) => {
        const s = side(p, q), n = Math.max(1, Math.round(s.len / 1.7)); box('#2a2d30', s, 0, s.len, 0.05, b.low, sill, 0.3); box('#7f97a3', s, 0, s.len, 0, sill, eave, 0.08, glassy); box('#24272a', s, 0, s.len, 0.1, eave, eave + 0.8, 0.5);
        for (let k = 0; k <= n; k++) box('#22262a', s, s.len * k / n - 0.06, s.len * k / n + 0.06, 0.06, sill, eave); box('#22262a', s, 0, s.len, 0.06, 4.7, 4.85);
        if (ledge) { box('#33373a', s, 0, s.len, 0.5, sill - 0.35, sill, 0.8); for (let u = 0.4; u < s.len; u += 0.6) kit.add(LEAF, u % 1.2 < 0.6 ? '#5f8f45' : '#7aa655', ...s.at(u, 0.55), sill + 0.15, 0.4, 0.5, 0.35, u); }
      };
      wall([-296, -88.2], [-289.9, -86.7], true); wall([-289.9, -86.7], [-282.9, -82.9], true); wall([-282.9, -82.9], [-282.2, -70.9]); wall([-284, -62.4], [-305.2, -62.2]);
      const roof = new THREE.Shape([[-305.2, -62.2], [-296, -88.2], [-289.9, -86.7], [-282.9, -82.9], [-282.2, -71.2], [-252.6, -71.5], [-253.3, -62.7]].map(([x, y]) => new THREE.Vector2(x, y)));
      const top = new THREE.Mesh(new THREE.ExtrudeGeometry(roof, { depth: 0.35, bevelEnabled: false }).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#8d9599' })); top.position.y = eave + 0.45; top.castShadow = true; scene.add(top);
      for (const [p, q] of [[[-282.2, -71.2], [-252.6, -71.5]], [[-253.3, -62.7], [-284, -62.4]]]) {
        const s = side(p, q); box('#2a2d30', s, 0, s.len, 0.05, b.low, 1.1, 0.3); box('#4a5054', s, 0, s.len, 0.05, 6.9, eave + 0.8, 0.3);
        for (let u = 0.4; u < s.len; u += 0.7) kit.add(LEAF, '#6c9a4b', ...s.at(u, 0.25), 1.15, 0.35, 0.4, 0.3, u); for (const t of [0.22, 0.5, 0.8]) kit.add(CYL, '#e8e4d8', ...s.at(s.len * t, -1), (base + 6.9) / 2, 0.42, 6.9 - base, 0.42);
      }
      const s = side([-296, -88.2], [-282.9, -82.9]), name = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 0.75), new THREE.MeshBasicMaterial({ transparent: true, map: canvasTexture(1024, 80, (g) => { g.clearRect(0, 0, 1024, 80); g.fillStyle = '#e9ecee'; g.font = '600 52px Overpass, sans-serif'; g.textAlign = 'center'; g.fillText('EXPERIMENTAL MEDICINE BUILDING', 512, 58); }) }));
      const [x, y] = s.at(s.len / 2, 1.35); name.position.set(x, -0.6, -y); name.rotation.y = s.a; scene.add(name);
    }
  }

  // Humanities, end at the road: a plain white wall with one tall slot of windows, young red-leaved trees in front, blue ticket machines and cameras
  {
    const { len, a, at } = side([188.9, -211.6], [196.9, -219.7]), b = campus.buildings.find((o) => /Humanities/.test(o.name ?? ''));
    if (b) {
      const z = land(...at(len / 2, 1)); kit.box('#eef0f1', ...at(len / 2, 0.12), z - 3, len + 0.1, 0.24, b.top - z + 3, a);
      for (let h = z + 3; h < b.top - 2; h += 3.6) { kit.box('#c5cbcf', ...at(len * 0.56, 0.2), h, 1.5, 0.12, 2.9, a); kit.box('#2b343a', ...at(len * 0.56 + 0.25, 0.24), h + 0.1, 0.9, 0.12, 2.4, a); kit.box('#dadedf', ...at(len / 2, 0.2), h + 3.2, len, 0.1, 0.06, a); }
      for (let k = 0; k < 7; k++) { const [x, y] = at(-2.6 + k * 2.2, 3.4 + (k % 2) * 0.7), g = land(x, y), t = 2.6 + (k * 7 % 4) * 0.25; kit.add(CYL, '#6b5644', x, y, g + 0.7, 0.05, 1.4, 0.05); for (const [o, c, r] of [[0.45, '#4d7a33', 0.8], [0.68, '#5f7f35', 0.72], [0.9, '#a65a35', 0.42]]) kit.add(LEAF, c, x, y, g + t * o + 0.3, r, r * 0.9, r, k); }
      for (const [u, v] of [[-3.2, 4.8], [2, 5.6]]) { const [x, y] = at(u, v), g = land(x, y); kit.box('#7e868a', x, y, g, 0.12, 0.12, 4.2, a); kit.box('#e8ebeb', x, y, g + 3.2, 0.3, 0.7, 0.24, a); kit.box('#e8ebeb', x, y, g + 2.4, 0.45, 0.3, 0.6, a); }
      for (let k = 0; k < 4; k++) { const x = 176.6 + k * 1.9, y = -220 - k * 1.95, g = land(x, y); kit.box('#2f9fb8', x, y, g, 0.42, 0.62, 1.45, a); kit.box('#dfe5e6', x, y, g + 1.45, 0.46, 0.66, 0.1, a); }
    }
  }

  // Humanities, the wing along the Hive road: two floors of dark pierced screens between white edges, a slatted roof edge, open floors on columns below
  {
    const { len, a, at } = side([200.5, -216.2], [224.7, -241]), b = campus.buildings.find((o) => /Humanities/.test(o.name ?? ''));
    if (b) {
      const T = b.top, wall = (c, u0, u1, v, z0, z1, d = 0.24) => kit.box(c, ...at((u0 + u1) / 2, v), z0, u1 - u0, d, z1 - z0, a), low = Math.min(land(...at(0, 1)), land(...at(len, 1))) - 1;
      wall('#3a4247', 0, len, 0.12, low, T - 9.4); for (const h of [0.5, 5, 9.6]) wall('#eef0f1', 0, len, 0.5, T - h - 0.1, T - h + 0.5, 1); wall('#eef0f1', 0, len, 0.35, T - 13.4, T - 12.3, 0.7);
      for (const h of [T - 4.4, T - 9]) { wall('#23282d', 0, len, 0.14, h, h + 3.9); const n = Math.round(len / 1.25); for (let k = 0; k < n; k++) for (let r = 0; r < 3; r++) wall((k + r) % 2 ? '#4a5259' : '#363d44', len * k / n + 0.06, len * (k + 1) / n - 0.06, 0.62, h + 0.35 + r * 0.95, h + 1.22 + r * 0.95, 0.1); }
      for (let u = 0.4; u < len; u += 6.6) { wall('#eef0f1', u - 0.35, u + 0.35, 0.6, low, T, 0.7); wall('#dfe3e4', u - 0.08, u + 0.08, 1.4, T + 0.9, T + 1.05, 2.8); wall('#dfe3e4', u - 0.08, u + 0.08, 0.3, T, T + 1, 0.16); } for (let v = 0; v < 2.9; v += 0.35) wall('#e3e7e8', 0, len, v, T + 1.05, T + 1.13, 0.18);
    }
  }

  // Physical and Mathematical Sciences, delivery entrance: a wide dark gate, a plain white foot with red fire boxes, a white panel yard, a slatted roof edge high above
  {
    const s = side([33.4, -325.8], [-21.7, -379.1]), { len, a, at } = s, b = campus.buildings.find((o) => /Physical and Math/.test(o.name ?? '') && within(o.rings[0], 24, -345));
    if (b) {
      const z = land(...at(11.5, 3)), box = (c, u0, u1, v, h, d, t) => kit.box(c, ...at((u0 + u1) / 2, v), z + h, u1 - u0, d, t, a);
      box('#f1f3f3', 0, 9, 0.35, -1.5, 0.7, 4.9); box('#e6e9ea', 0, 17, 0.5, 3.4, 1, 0.4); box('#23282b', 9, 14.2, 0.12, -0.5, 0.24, 3.4); for (const u of [9, 14.2]) box('#dfe3e4', u - 0.2, u + 0.2, 0.3, -0.5, 0.6, 3.9); box('#c4cacd', 15.2, 16.6, 0.15, 0, 0.3, 2.4); box('#e0b83a', 9.4, 13.8, 0.55, 2.55, 0.1, 0.3);
      for (const u of [2, 3.6, 6]) box('#b63a2e', u, u + 0.8, 0.74, 0.5, 0.1, 0.7);
      for (const [p, q] of [[[18.5, 6.2], [44, 6.2]], [[18.5, 1], [18.5, 6.2]], [[44, 6.2], [44, 1]]]) { const f = at(...p), t = at(...q), n = Math.max(1, Math.round(Math.hypot(t[0] - f[0], t[1] - f[1]) / 1.3)), w = Math.atan2(t[1] - f[1], t[0] - f[0]), l = Math.hypot(t[0] - f[0], t[1] - f[1]) / n; for (let k = 0; k < n; k++) { const x = f[0] + (t[0] - f[0]) * (k + 0.5) / n, y = f[1] + (t[1] - f[1]) * (k + 0.5) / n, g = land(x, y); kit.box('#eceeee', x, y, g - 0.3, l - 0.04, 0.16, 2.6, w); kit.box('#c9ced0', x, y, g + 1, l, 0.18, 0.05, w); } }
      for (let v = 0.2; v < 3.4; v += 0.4) box('#dfe3e4', 0.5, len - 0.5, v, b.top - z + 0.5, 0.2, 0.1); for (let u = 1; u < len; u += 5.4) box('#cfd5d7', u - 0.08, u + 0.08, 1.7, b.top - z + 0.35, 3.4, 0.16);
    }
  }

  // Nanyang Meadows, Block 100: the porch at the brick drive, a pointed red tiled roof on white posts with dark tiled feet; palms and low planting along the drive
  {
    const b = campus.buildings.find((o) => /Block 100/.test(o.name ?? ''));
    if (b) {
      const x = 891, y = 616.6, z = Math.max(land(x, y), land(x - 3, y + 3)), roof = new THREE.BufferGeometry(), w = 4.3, d = 3.6, r = 2.3;
      const T = [-w, 0, d], U = [w, 0, d], V = [w, 0, -d], W = [-w, 0, -d], X = [0, r, 0];
      roof.setAttribute('position', new THREE.Float32BufferAttribute([T, U, X, U, V, X, V, W, X, W, T, X].flat(), 3)); roof.computeVertexNormals();
      const m = new THREE.Mesh(roof, new THREE.MeshLambertMaterial({ color: '#b8433a', side: THREE.DoubleSide })); m.position.set(x, z + 3.35, -y); m.castShadow = true; scene.add(m);
      kit.box('#f3f4f3', x, y, z + 2.75, 2 * w - 0.5, 2 * d - 0.5, 0.6); kit.box('#b9b5ab', x, y, z - 0.5, 2 * w, 2 * d, 0.55);
      for (const u of [-3.4, 3.4]) for (const v of [-2.7, 2.7]) { kit.box('#f3f4f3', x + u, y + v, z, 0.6, 0.6, 2.8); kit.box('#4a5356', x + u, y + v, z, 0.68, 0.68, 0.95); }
      kit.box('#f3f4f3', x - 1.8, y - 2.6, z, 2.6, 0.2, 1.3); kit.box('#1f7a4c', x + 3.4, y + 3.02, z + 1.8, 0.62, 0.06, 0.35); kit.box('#b63a2e', x + 1, y - 2.9, z + 1, 1.1, 0.08, 0.5);
      for (const [i, c] of [['#e07a2e'], ['#e5c53a'], ['#c9ced0']].entries()) { const u = x + 4.9 + i * 0.75, g = land(u, y + 1.6); for (const v of [-0.5, 0.5]) kit.add(CYL, '#25282a', u, y + 1.6 + v, g + 0.33, 0.04, 0.62, 0.32); kit.box(c[0], u, y + 1.6, g + 0.55, 0.05, 0.9, 0.06); }
    }
    for (const [i, [x, y]] of [[893, 628.5], [886, 628], [878.5, 630], [874, 633.5], [905, 632], [880, 647], [888, 649.6], [896, 648.4]].entries()) palm(x, y, 6.2 + (i % 3) * 0.7, i);
    for (let k = 0; k < 14; k++) { const x = 881 + k * 1.05, y = 628.6 + (k % 2) * 0.6 + Math.abs(k - 7) * 0.12; kit.add(LEAF, k % 3 ? '#7fa845' : '#c9a83e', x, y, land(x, y) + 0.4, 0.8, 0.9, 0.6, k); }
  }

  // NIE Block 3, end wall above the car park: deep bays between cream piers, white slatted panels and balconies, a ramp with steel railings
  {
    const { len, a, at } = side([-408.8, 220.5], [-385.4, 226.6]), b = campus.buildings.find((o) => /BLK 3/.test(o.name ?? ''));
    if (b) {
      const g = land(...at(len / 2, 1)), T = b.top - 0.1, wall = (c, u0, u1, v, z0, z1, d = 0.24) => kit.box(c, ...at((u0 + u1) / 2, v), z0, u1 - u0, d, z1 - z0, a);
      wall('#5b5750', 0.2, len - 0.2, 0.05, g - 1, T, 0.1); wall('#efe8d8', 3.4, 8.2, 0.45, g - 4, T, 0.9); wall('#efe8d8', 0, 0.7, 0.45, g - 4, T, 0.9);
      for (const u of [11, 14.6, 18.2, 21.8]) wall('#efe8d8', u, u + 1.5, 0.5, g - 4, T, 1); wall('#efe8d8', 0, len, 0.5, T - 1, T, 1);
      for (const [n, [u0, u1]] of [[0.7, 3.4], [8.2, 11], [12.5, 14.6], [16.1, 18.2], [19.7, 21.8]].entries()) for (let f = 0; f < 7; f++) {
        const h = g + 3.4 + f * 3.3; if (h > T - 2) break; wall('#e4dcc9', u0, u1, 0.5, h - 0.35, h, 1);
        if (n < 2 || f % 3 !== 1) for (let k = 0; k < 6; k++) wall('#ddd6c6', u0 + 0.1, u1 - 0.1, 0.62, h + 1.35 + k * 0.27, h + 1.5 + k * 0.27, 0.1);
        for (let k = 0; k < 4; k++) wall('#7f878a', u0, u1, 0.92, h + 0.25 + k * 0.27, h + 0.29 + k * 0.27, 0.05);
      }
      wall('#2f62a8', 6, 7, 0.95, g + 1.7, g + 2.1, 0.06); wall('#d9b13a', 4.8, 5.4, 0.95, g + 1.7, g + 2.1, 0.06);
      const ramp = [at(10, 3), at(9.4, 9.4), at(16, 10.6)]; along(ramp, 2, (x, y, w, l) => kit.box('#b9a27c', x, y, land(x, y) - 0.3, l + 0.6, 1.8, 0.36, w));
      for (const o of [-1, 1]) railing([at(10 + o, 3), at(9.4 + o * 0.95, 9.4 + (o < 0 ? 1.1 : -0.6)), at(16, 10.6 + (o < 0 ? 1 : -0.9))]);
    }
  }

  // Learning Vision, the childcare centre: green shutters in a low white wall, cooling units and a white railing round the roof terrace with play things
  {
    const { len, a, at } = side([887.5, 826.2], [900.3, 791.1]), b = campus.buildings.find((o) => o.name === 'Learning Vision NTU' && within(o.rings[0], 899, 806));
    if (b) {
      const T = b.top, g = land(...at(len / 2, 1.5)), wall = (c, u0, u1, v, z0, z1, d = 0.24) => kit.box(c, ...at((u0 + u1) / 2, v), z0, u1 - u0, d, z1 - z0, a);
      wall('#f2f4f0', 0, len, 0.12, g - 3, T); wall('#e4e8e4', 0, len, 0.6, T - 0.45, T, 1.2);
      for (let u = 1.2; u + 2.7 < len; u += 3.5) { wall('#f8faf8', u - 0.08, u + 2.78, 0.2, g + 0.75, g + 2.35, 0.2); for (let k = 0; k < 6; k++) wall(k % 2 ? '#3f9a68' : '#358a5b', u + k * 0.45, u + k * 0.45 + 0.4, 0.28, g + 0.83, g + 2.27, 0.16); }
      for (let u = 0.1; u < len; u += 0.28) wall('#f4f6f5', u - 0.03, u + 0.03, 1.1, T, T + 1.1, 0.05); wall('#f4f6f5', 0, len, 1.1, T + 1.08, T + 1.16, 0.08);
      for (const u of [1.6, 3, 5.6, 7, 14.5, 16.4]) { wall('#e6e8e4', u, u + 0.95, 1.35, T - 0.35, T + 0.4, 0.4); kit.add(CYL, '#6d7478', ...at(u + 0.42, 1.52), T + 0.03, 0.26, 0.06, 0.26); }
      kit.box('#e0713a', ...at(12, -3), T, 3.4, 1.2, 0.8, a); kit.box('#e9c43c', ...at(9, -3.4), T, 1.8, 1, 1, a); kit.box('#3f7fc0', ...at(15.2, -3), T, 1.2, 1.2, 1.6, a); kit.box('#2f8a52', ...at(15.2, -3), T + 1.6, 1.8, 1.8, 0.35, a);
      const fence = [at(-1, 3.4), at(len, 3.4)]; along(fence, 2.6, (x, y, w, l) => { const z = land(x, y); kit.box('#4f5a56', x, y, z, 0.07, 0.07, 1.7); kit.box('#7d8783', x, y, z + 1.65, l, 0.04, 0.04, w); kit.box('#7d8783', x, y, z + 0.85, l, 0.03, 0.03, w); });
    }
  }

  // Pioneer Hall, bank at the sports field: a row of round trees, hedges, a railing along the kerb, a fenced plant room and a tall floodlight
  for (const [i, [x, y]] of [[841, 124], [845.5, 122.5], [849.5, 121], [853.5, 120.4], [857.5, 121], [862, 122.5], [867, 122.5], [872, 121]].entries()) { const g = land(x, y); kit.add(CYL, '#6b5a48', x, y, g + 1.1, 0.13, 2.4, 0.13); kit.add(LEAF, i % 2 ? '#3d6b30' : '#467838', x, y, g + 3.7, 2.1, 2, 2.1, i); }
  for (let k = 0; k < 9; k++) { const x = 838.6 + (k % 3) * 1.5, y = 117.4 + Math.floor(k / 3) * 1.3 + (k % 3) * -0.4; kit.add(LEAF, k % 2 ? '#7fae3d' : '#8fbb4a', x, y, land(x, y) + 0.35, 0.9, 0.8, 0.8, k); }
  railing([[843, 117.5], [848.5, 113], [855.5, 108.4], [863, 108.4]], '#5c6468');
  {
    const a = rad(4), [x, y] = [857.8, 112.7], z = Math.max(land(x - 5, y), land(x + 5, y)), at = (u, v) => [x + Math.cos(a) * u - Math.sin(a) * v, y + Math.sin(a) * u + Math.cos(a) * v];
    kit.box('#b4b7b5', x, y, z - 1.5, 12, 4.6, 1.9, a); for (const v of [-2.2, 2.2]) for (let u = -5.7; u < 5.8; u += 0.38) kit.box('#7d8587', ...at(u, v), z + 0.4, 0.22, 0.08, 1.5, a); for (const u of [-5.9, 5.9]) for (let v = -2; v < 2.1; v += 0.38) kit.box('#7d8587', ...at(u, v), z + 0.4, 0.08, 0.22, 1.5, a);
    const [px, py] = [861, 116.6], g = land(px, py); kit.box('#8b9397', px, py, g, 0.45, 0.45, 27); for (let r = 0; r < 5; r++) for (let k = 0; k < 4; k++) kit.box('#5d6468', px - 1.2 + k * 0.8, py - 0.3, g + 24.6 + r * 0.95, 0.6, 0.5, 0.6, a);
  }

  // Hall 10, back road: two tall palms on the lawn
  palm(549.5, 992.6, 9, 1); palm(548.8, 1000.4, 9.5, 2);

  // North Hill from Nanyang Avenue: a white garden wall with a stepped end and clipped bushes in front
  {
    const { len, a, at } = side([677.2, 995.6], [694.5, 979.4]), z = Math.max(land(...at(1, 0.4)), land(...at(len - 1, 0.4)));
    kit.box('#f1f2f0', ...at(len / 2, 0.3), z - 3, len, 0.3, 6.4, a); kit.box('#cfd3d1', ...at(len / 2, 0.3), z + 3.4, len + 0.1, 0.42, 0.12, a);
    for (let k = 0; k < 3; k++) kit.box('#b9bcb9', ...at(0.9 + k * 1.5, 1), z - 3, 1.5, 1.3, 5.4 - k * 0.9, a);
    for (let k = 0; k < 5; k++) { const [x, y] = at(7 + k * 3.4, 1.7), g = land(x, y); kit.add(LEAF, k % 2 ? '#4d7d38' : '#5b8c41', x, y, g + 1, 0.8, 1.2, 0.8, k); }
  }

  // North Hill, back drive: grey portal frames with a glass canopy, a railing and big-leaved plants at the edge of the paved court, squares of grass
  {
    const a = rad(118), c = [841.6, 922.5], z = land(...c), at = (u, v) => [c[0] + Math.cos(a) * u - Math.sin(a) * v, c[1] + Math.sin(a) * u + Math.cos(a) * v];
    for (const u of [-4.5, -1.5, 1.5, 4.5]) { for (const v of [-2.4, 2.4]) kit.box('#c3c8c9', ...at(u, v), z - 0.4, 0.45, 0.9, 4.1, a); kit.box('#c3c8c9', ...at(u, 0), z + 3.6, 0.45, 5.7, 0.7, a); }
    kit.box('#9cc4bd', ...at(0, 0), z + 4.35, 11, 6.6, 0.1, a, { transparent: true, opacity: 0.7 }); for (const v of [-3.2, 3.2]) kit.box('#dfe3e3', ...at(0, v), z + 4.3, 11.1, 0.14, 0.2, a);
    railing([[836.6, 944.6], [832.4, 939.8], [829.4, 941.6]]);
    for (const [i, [x, y]] of [[838.6, 943.6], [837.4, 945.6], [839.9, 941.7]].entries()) { const g = land(x, y); for (let k = 0; k < 11; k++) { const w = k * 0.571 + i, t = 0.45 + (k % 3) * 0.2, h = 0.9 + (k % 4) * 0.25, m = [x + Math.cos(w) * t * 0.6, y + Math.sin(w) * t * 0.6, g + h * 0.7]; kit.bar('#5f8f45', [x, y, g], m, 0.05); kit.bar(k % 2 ? '#3f8a3c' : '#56a049', m, [x + Math.cos(w) * t * 1.6, y + Math.sin(w) * t * 1.6, g + h], 0.26, null, 0.04); } kit.add(LEAF, '#4a8a3f', x, y, g + 0.35, 0.6, 0.6, 0.6, i); }
    for (const [x, y] of [[831, 933], [825.5, 930], [828, 924.5], [820, 934]]) { const g = land(x, y); kit.box('#6fa04a', x, y, g - 0.1, 4.2, 1.8, 0.2, rad(28)); }
    for (const [i, [x, y]] of [[822, 921.5], [816, 927]].entries()) { const g = land(x, y); kit.box('#d7dada', x, y, g - 0.2, 4.6, 2.2, 0.8, rad(28)); for (let k = 0; k < 5; k++) kit.add(LEAF, k % 2 ? '#7da94c' : '#93b957', x - 1.6 + k * 0.8, y - 0.8 + k * 0.42, g + 0.85, 0.6, 0.6, 0.5, k + i); }
  }

  // North gate: the two low service houses, louvres under the roof edge, blue doors under a deep canopy, a steel frame, hedges
  {
    const b = campus.buildings.find((o) => within(o.rings[0], 961, 1188)), c = campus.buildings.find((o) => within(o.rings[0], 937, 1172));
    if (b && c) {
      const w = side([948, 1196.5], [959.5, 1173]), z = land(...w.at(3, 1.5)), n = side([962.5, 1203], [948, 1196.5]);
      for (const u of [3, 5.4]) { kit.box('#e9ebe9', ...w.at(u, 0.1), z, 2.2, 0.2, 2.7, w.a); for (const s of [-0.5, 0.5]) kit.box('#3f8fc4', ...w.at(u + s, 0.18), z, 0.92, 0.16, 2.45, w.a); }
      kit.box('#c9cdcc', ...w.at(4.5, 1.5), b.top - 0.75, 10, 3.2, 0.75, w.a); kit.box('#c9cdcc', ...n.at(n.len / 2, 0.9), b.top - 0.75, n.len + 2, 2, 0.75, n.a); kit.box('#b4553f', ...w.at(4.5, 0.6), z - 0.2, 9, 1.2, 0.22, w.a);
      const h = side([941.5, 1182], [926.5, 1174.5]), e = side([948.5, 1169], [941.5, 1182]);
      for (const s of [h, e]) { kit.box('#565d5f', ...s.at(s.len / 2, 0.2), c.top - 1.7, s.len - 0.6, 0.16, 0.75, s.a); for (let u = 0.8; u < s.len - 0.4; u += 0.35) kit.box('#a9b0b0', ...s.at(u, 0.29), c.top - 1.7, 0.08, 0.12, 0.75, s.a); kit.box('#dfe2e0', ...s.at(s.len / 2, 0.25), c.top - 0.9, s.len + 0.2, 0.4, 0.95, s.a); }
      const g = land(...h.at(h.len - 2, 2)); for (const u of [h.len - 5, h.len - 2.6, h.len - 0.2]) for (const v of [0.5, 2.6]) kit.box('#aab2b5', ...h.at(u, v), g, 0.12, 0.12, c.top + 1 - g, h.a);
      for (const up of [c.top - 1.2, c.top + 1]) for (const v of [0.5, 2.6]) kit.box('#aab2b5', ...h.at(h.len - 2.6, v), up, 4.9, 0.1, 0.1, h.a); kit.box('#8d9698', ...h.at(h.len - 2.6, 1.55), c.top - 1.25, 4.9, 2.1, 0.06, h.a);
      for (let k = 0; k < 9; k++) { const [x, y] = h.at(1 + k * 1.3, 3.6), q = land(x, y); kit.add(LEAF, k % 3 ? '#5c8a3e' : '#b0465a', x, y, q + 0.35, 0.8, 0.75, 0.7, k); }
      for (let k = 0; k < 8; k++) { const [x, y] = [945.9 + k * 0.55, 1200.4 - k * 1.15], q = land(x, y); kit.add(LEAF, k % 2 ? '#6fa345' : '#83b454', x, y, q + 0.35, 0.8, 0.8, 0.75, k); }
    }
  }

  // Nanyang Auditorium from below: a plain grey wall with three small windows, a loading bay between metal panels round the corner
  {
    const { len, a, at } = side([-167.5, -205.5], [-141.9, -213]), b = campus.buildings.find((o) => o.name === 'Nanyang Auditorium');
    if (b) {
      const z = land(...at(3, 2)); kit.box('#c3c6c8', ...at(len / 2, 0.14), z - 3, len, 0.24, 8.3, a);
      for (const u of [17.5, 20.6, 23.6]) { kit.box('#d5d8d9', ...at(u, 0.2), z + 3.4, 1.7, 0.2, 1.1, a); kit.box('#2e4038', ...at(u, 0.24), z + 3.5, 1.5, 0.2, 0.9, a); for (const s of [-0.38, 0, 0.38]) kit.box('#8c9698', ...at(u + s, 0.34), z + 3.5, 0.05, 0.08, 0.9, a); }
      kit.box('#6b7276', ...at(len - 1.6, 0.24), z, 1, 0.16, 2.1, a); kit.box('#2f62a8', ...at(len - 3, 0.28), z + 1.6, 0.4, 0.06, 0.4, a);
      const s = side([-177.8, -177.5], [-163.9, -191.5]), g = land(...s.at(s.len - 6, 2)), put = (c, u0, u1, h0, h1, v, d = 0.2) => kit.box(c, ...s.at((u0 + u1) / 2, v), g + h0, u1 - u0, d, h1 - h0, s.a);
      put('#b4b9bb', 0, s.len, -3, 11, 0.1); for (let h = 0.8; h < 11; h += 0.8) put('#8f969a', 0, s.len, h, h + 0.05, 0.16); put('#24282a', s.len - 9.5, s.len - 2.5, 0.9, 4.6, 0.2); put('#9b3a34', s.len - 9.7, s.len - 2.3, 4.6, 4.85, 0.3, 0.4); put('#8b8f90', s.len - 9.7, s.len - 2.3, -0.5, 0.9, 0.6, 1);
    }
  }

  // Nanyang Green below Hall 6: slim palms between the road and the covered walk
  palm(645.8, 356.4, 7.5, 0); palm(637.5, 351.5, 6.8, 1); palm(628, 345.6, 6.4, 2);

  // Workshop yard behind 73 Nanyang Drive: a white walled store for gas bottles with a green gate and red boxes, a low wall round the parking
  {
    const a = rad(60), c = [219.6, 403.6], z = Math.max(land(...c), land(216, 402)), at = (u, v) => [c[0] + Math.cos(a) * u - Math.sin(a) * v, c[1] + Math.sin(a) * u + Math.cos(a) * v];
    const wall = (u, v, w, d) => kit.box('#e8e8e3', ...at(u, v), z - 1.5, w, d, 3.6, a); wall(0, -2.4, 9, 0.2); wall(-4.4, 0, 0.2, 5); wall(4.4, 0, 0.2, 5); wall(3.1, 2.4, 2.8, 0.2); wall(-2.6, 2.4, 3.8, 0.2);
    for (let u = -0.6; u < 1.65; u += 0.25) kit.box('#2f6b4c', ...at(u, 2.4), z, 0.07, 0.07, 2, a); for (const h of [0.1, 1, 1.95]) kit.box('#2f6b4c', ...at(0.5, 2.4), z + h, 2.3, 0.08, 0.08, a);
    for (const [u, v] of [[-1.2, 2.65], [2.1, 2.65]]) kit.box('#c03a30', ...at(u, v), z + 0.75, 0.6, 0.35, 1, a); for (const u of [-3.2, -1.7, 1, 2.6]) kit.box('#a9aeac', ...at(u, -2.2), z + 2.05, 0.9, 0.8, 0.65, a); for (const u of [-1.6, -0.9, -0.2]) kit.add(CYL, '#3f7fc0', ...at(u, -1.2), z + 0.7, 0.24, 1.4, 0.24);
    along([[217.5, 409.8], [213.5, 412.6], [208, 414.6], [203, 416.6]], 2, (x, y, w, l) => kit.box('#e6e6e1', x, y, land(x, y) - 0.5, l + 0.05, 0.22, 1.5, w));
  }

  // Nanyang View, lower entrance: the blue and red name post
  { const [x, y] = [689.6, 648.6], g = land(x, y), a = rad(-40); kit.box('#1f3f86', x, y, g, 1.15, 0.22, 2.5, a); kit.box('#c0343a', x + 0.42, y - 0.35, g, 0.16, 0.24, 2.35, a); kit.box('#f2f3f3', x - 0.12, y - 0.1, g + 1.85, 0.7, 0.24, 0.1, a); }

  // Sport Hall, the side along Nanyang Green: a low ribbed wall in front, white posts and beams, rows of louvres, dark junipers along the kerb
  {
    const { len, a, at } = side([730.7, 358.9], [756.9, 451.8]), b = campus.buildings.find((o) => o.name === 'Sport Hall');
    if (b) {
      const n = 12, step = len / n, slope = Array.from({ length: n + 1 }, (_, k) => land(...at(k * step, 1.5))), g = Math.max(...slope), box = (c, u0, u1, v, z0, z1, d = 0.2) => kit.box(c, ...at((u0 + u1) / 2, v), z0, u1 - u0, d, z1 - z0, a);
      box('#2d3a3a', 0.3, len - 0.3, 0.12, g + 2.4, g + 3.9); box('#f1f2ef', 0, len, 0.35, g + 3.9, g + 4.6, 0.7); box('#565c5b', 0.3, len - 0.3, 0.12, g + 6, g + 8.2); box('#f1f2ef', 0, len, 0.35, g + 8.2, g + 8.8, 0.7);
      for (let h = g + 6.1; h < g + 8.1; h += 0.26) box('#e4e6e2', 0.3, len - 0.3, 0.26, h, h + 0.11, 0.16);
      for (let k = 0; k <= n; k++) box('#f4f5f2', k * step - 0.3, k * step + 0.3, 0.45, Math.min(...slope) - 1, g + 8.8, 0.9);
      for (let k = 0; k < n; k++) { if (k < 4 || k === 7) continue; const h = (slope[k] + slope[k + 1]) / 2; box('#e3e6e4', k * step, (k + 1) * step, 1.6, h - 0.6, h + 2, 0.12); for (let r = 0; r < 8; r++) box('#c4c9c7', k * step, (k + 1) * step, 1.68, h + 0.12 + r * 0.24, h + 0.2 + r * 0.24, 0.06); }
      for (let k = 5; k < 13; k++) { const [x, y] = at(4 + k * 7.3, 2.9), h = land(x, y), t = 5.2 + (k * 5 % 4) * 0.7; kit.add(CYL, '#6b5a4a', x, y, h + 0.8, 0.16, 1.7, 0.16); for (const [f, r] of [[0.3, 1], [0.52, 1.15], [0.74, 0.9], [0.94, 0.5]]) kit.add(LEAF, k % 2 ? '#3a5c36' : '#44683c', x + Math.sin(k * 3 + f * 9) * 0.25, y + Math.cos(k * 2 + f * 7) * 0.25, h + t * f, r, t * 0.19, r, k); }
    }
  }

  // Hall 15, Block 71 at the inner drive: cream walls with fields of dark red on the upper floors, small windows in brown frames
  {
    const red = '#6d2a3f', cream = '#f1eadc', b = campus.buildings.find((o) => o.name === 'Blk 71');
    const wall = (p, q, fields, cols) => {
      const { len, a, at } = side(p, q), g = b.top - 10.2, box = (c, u, z, w, t, v = 0.06, d = 0.12) => kit.box(c, ...at(u, v), z, w, d, t, a);
      box(cream, len / 2, b.low, len, b.top - b.low - 0.1); for (const [u0, u1, z0, z1] of fields) box(red, (u0 + u1) / 2, g + z0, u1 - u0, z1 - z0, 0.09); box('#d5ccba', len / 2, g + 3.9, len, 0.07, 0.1);
      for (const [u, w] of cols) for (const z of [1.7, 5, 8.3]) { box('#5a2f2c', u, g + z - 0.08, w + 0.16, 1.16, 0.11); box('#2b2c2e', u, g + z, w, 1, 0.14); box('#5a2f2c', u, g + z, 0.06, 1, 0.17); }
    };
    if (b) {
      wall([235.9, 946.7], [231.8, 952.8], [[0, 7.35, 4.3, 9.4]], [[1.4, 0.8], [3.8, 0.8], [6.1, 0.8]]);
      wall([247.5, 932.8], [237.3, 947.6], [[14.6, 17.97, 4.3, 7.8], [5.6, 10.4, 4.3, 7.4]], [[1.6, 0.9], [4, 0.9], [6.6, 0.9], [9.2, 0.9], [12.2, 0.9], [16.3, 1.5]]);
      const { a, at } = side([235.9, 946.7], [231.8, 952.8]), [x, y] = at(3.6, 1.3), g = land(x, y); kit.box('#8d9396', x, y, g, 0.08, 0.08, 2.4, a); kit.box('#2f62b5', x, y, g + 1.5, 0.7, 0.08, 0.95, a);
    }
  }

  // Nanyang Meadows, curved block: long windows in green frames on the violet floor, white bays above, a tiled awning over a green door at the end
  {
    const b = campus.buildings.find((o) => within(o.rings[0], 885, 752)), ring = b?.rings[0] ?? [];
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length]; if (Math.min(p[0], q[0]) < 868 || q[1] < p[1] || Math.min(p[1], q[1]) < 715) return;
      const { len, a, at } = side(p, q), g = Math.max(land(...at(0.5, 1)), land(...at(len - 0.5, 1))); if (len < 7) return;
      const frame = (u, z, w, t, v) => { kit.box('#1f5a4a', ...at(u, v), z, w, 0.14, t, a); for (let k = 0; k < Math.round(w / 0.95); k++) kit.box('#35474a', ...at(u - w / 2 + (k + 0.5) * w / Math.round(w / 0.95), v + 0.05), z + 0.1, w / Math.round(w / 0.95) - 0.1, 0.12, t - 0.2, a); };
      kit.box('#eceae6', ...at(len / 2, 0.2), g + 2.55, len, 0.3, 0.45, a); kit.box('#7d76b4', ...at(len / 2, 0.42), g + 2.72, len, 0.14, 0.14, a);      // the beam over the open parking, with a violet pipe
      for (const [t, c] of [[0.3, '#23282d'], [0.7, i % 2 ? '#b9bdc0' : '#5a2a2a']]) { kit.box(c, ...at(len * t, 0.14), g + 0.35, 1.8, 0.1, 0.6, a); kit.box('#46525a', ...at(len * t, 0.14), g + 0.95, 1.45, 0.1, 0.45, a); for (const u of [-0.7, 0.7]) { kit.box('#101214', ...at(len * t + u, 0.16), g, 0.3, 0.1, 0.4, a); kit.box('#d9d4c4', ...at(len * t + u * 0.95, 0.2), g + 0.62, 0.28, 0.06, 0.14, a); } }
      frame(len * 0.42, g + 3.9, Math.min(4.4, len * 0.45), 1.3, 0.12); frame(len * 0.86, g + 3.9, 0.7, 1.3, 0.12);
      if (b.top - g > 11) { const w = Math.min(4, len * 0.42); kit.box('#f6f5f3', ...at(len * 0.45, 0.45), g + 6.2, w, 0.9, b.top - g - 7, a); for (let h = g + 7.3; h < b.top - 1.6; h += 3.3) frame(len * 0.45, h, w - 0.7, 1.3, 0.92); }
    });
    if (b) {
      const { a, at } = side([860.2, 826], [850.9, 814.6]), g = land(...at(3, 1)); kit.box('#8b83b4', ...at(3, 0.12), g - 0.4, 4.4, 0.2, 3.2, a); kit.box('#1f5a4a', ...at(3.4, 0.24), g, 1.3, 0.12, 2.2, a); kit.box('#b8433a', ...at(3, 0.8), g + 2.85, 5, 1.7, 0.16, a); kit.box('#c95a48', ...at(3, 0.45), g + 3.01, 5, 1, 0.22, a);
    }
  }

  // Nanyang Crescent below NIE Block 3: a low wall with a hedge on it between the lawn and the parking, lamp posts on the bank
  along([[-473.5, 245], [-470.6, 230], [-461.5, 219.6], [-453.5, 214.8]], 1.3, (x, y, a, l, k) => { const g = land(x, y); kit.box('#c9c8bd', x, y, g - 0.4, l + 0.03, 0.3, 1, a); kit.add(LEAF, k % 3 ? '#8fa84a' : '#6f9440', x, y, g + 0.72, 0.75, 0.35, 0.35, k); if (k % 7 === 3) { kit.box('#2f3436', x, y, g, 0.1, 0.1, 3.6); kit.box('#2f3436', x, y, g + 3.6, 0.5, 0.2, 0.1, a); } });

  // Nanyang Avenue at the health centre: the blue direction board and a strip of flowers
  { const [x, y] = [154.3, 18.4], g = land(x, y), a = rad(-19); for (const u of [-0.95, 0.95]) kit.box('#8a9094', x + Math.cos(a) * u, y + Math.sin(a) * u, g, 0.09, 0.09, 1.75, a); kit.box('#1f5fa8', x, y, g + 0.85, 2, 0.08, 0.8, a); for (const h of [1.08, 1.32]) kit.box('#f2d24a', x - 0.15, y - 0.05, g + h, 1.1, 0.08, 0.12, a); }
  along([[170, 12.3], [181, 18.6]], 0.8, (x, y, a, l, k) => { const g = land(x, y); kit.add(LEAF, k % 2 ? '#5f8f3f' : '#76a54a', x, y, g + 0.2, 0.5, 0.45, 0.45, k); kit.box(k % 3 ? '#e08a2e' : '#e5c53a', x, y, g + 0.6, 0.35, 0.3, 0.1, k); });
  palm(174, 9.4, 4.2, 1); palm(178.4, 12.4, 5, 2); palm(184, 15.4, 4.4, 3);

  // Nanyang Circle: a steel railing on the outer side of the covered walk; a low front room under red tiles and a green gate at the house by the bend
  along([[624.6, 47.4], [629.8, 40.2], [636.8, 24.7], [643.6, 9], [659, -38.5]], 2.4, (x, y, a, l) => {
    const h = land(x, y); kit.box('#6d7478', x, y, h - 0.2, 0.08, 0.08, 1.35, a); for (const z of [0.3, 0.55, 0.8, 1.1]) kit.box('#8b9296', x, y, h + z, l + 0.04, 0.05, 0.05, a);
  });
  {
    const a = rad(76), at = (u, v) => [577.6 + Math.cos(a) * u - Math.sin(a) * v, -23.2 + Math.sin(a) * u + Math.cos(a) * v], g = Math.max(land(...at(-4, 1.6)), land(...at(4, 1.6))), low = Math.min(land(...at(-4, -1.6)), land(...at(4, -1.6)), g) - 0.5;
    kit.box('#f1f0ec', ...at(0, 0), low, 8, 3.2, g + 2.7 - low, a);
    for (let k = 0; k < 4; k++) kit.box('#94483c', ...at(0, 0.35 - k * 0.42), g + 2.65 + k * 0.22, 8.7, 4.2 - k * 0.84, 0.24, a);
    kit.box('#4a4038', ...at(-2.9, 1.66), g, 0.95, 0.1, 2.1, a);
    along([[575.2, -29.4], [571.9, -40.5]], 1.6, (x, y, b, l) => { const h = land(x, y); kit.box('#2f6b52', x, y, h - 0.1, 0.09, 0.09, 1.3, b); for (const z of [0.2, 1.1]) kit.box('#2f6b52', x, y, h + z, l, 0.06, 0.07, b); for (let u = -0.6; u < 0.7; u += 0.24) kit.box('#2f6b52', x + Math.cos(b) * u, y + Math.sin(b) * u, h + 0.2, 0.04, 0.04, 0.9, b); });
  }

  // Hall 4 from the lower road: a concrete portico over the way in, low decks with railings, round white balconies in the gap, red pipes along the wall
  {
    const { a, at } = side([536, -177], [556, -179.4]), g = land(...at(10, 1)), box = (c, u, v, z, w, d, t) => kit.box(c, ...at(u, v), g + z, w, d, t, a);
    box('#c9cac7', 10.4, -2.6, 2.55, 15.2, 5, 1.35); for (const u of [3.4, 7.6, 13, 17.6]) box('#dcdddb', u, -0.5, -0.6, 0.5, 0.5, 3.2);
    const right = side([545.4, -173.2], [594.6, -179.8]), deck = -26.9;
    kit.box('#eeefed', ...right.at(right.len / 2, 0.05), g - 1, right.len, 0.1, deck - g + 1, right.a); kit.box('#2a2e31', ...right.at(4.4, 0.12), g, 8.2, 0.1, 2.6, right.a);
    for (let u = 11.5; u < right.len - 1; u += 3) { kit.box('#2f3b3d', ...right.at(u, 0.12), g + 1.2, 2.2, 0.1, 1.3, right.a); kit.box('#dfe1df', ...right.at(u, 0.16), g + 1.2, 0.08, 0.1, 1.3, right.a); }
    const left = side([502, -173.1], [536, -177]);
    for (const [s, top] of [[right, deck], [left, -28.7]]) for (let u = 0.9; u < s.len; u += 1.8) { kit.box('#9aa3a6', ...s.at(u, -0.25), top, 0.06, 0.06, 1.05, s.a); for (const z of [0.5, 1]) kit.box('#9aa3a6', ...s.at(u, -0.25), top + z, 1.8, 0.05, 0.05, s.a); }
    for (const z of [0.5, 0.85]) kit.box('#b23a2e', ...left.at(left.len / 2 + 6, 0.25), -28.7 - z, left.len - 12, 0.16, 0.16, left.a);
    for (const z of [-26.4, -23.2, -20]) { kit.add(CYL, '#f3f4f2', 543.4, -160.2, z + 0.5, 2.1, 1.3, 2.1); kit.add(CYL, '#3a4043', 543.4, -160.2, z + 1.9, 1.7, 1.5, 1.7); }
    kit.box('#e6e8e8', 543.4, -157.6, -31, 4.6, 3.4, 14.2, a);
  }

  // Hall 4 seen from Nanyang Circle: a low blue-green roof on the back block, a clipped hedge on the slope below the road
  kit.box('#84b0ae', 566.5, -121.5, -13.5, 36, 9, 1.5, rad(-6.2)); for (let u = -16; u <= 16; u += 4) kit.box('#5f8a89', 566.5 + Math.cos(rad(-6.2)) * u, -121.5 + Math.sin(rad(-6.2)) * u, -13.4, 0.16, 9.1, 1.52, rad(-6.2));
  along([[573, -101.6], [590, -99.6], [605, -94.6]], 1.1, (x, y, a, l, k) => { bush(kit, x, y, land(x, y) + 0.25, 0.8, k); bush(kit, x + 0.6, y - 1.5, land(x, y - 1.5) + 0.2, 0.75, k + 3); });

  // Nanyang Heights by the junction: flower pots along the foot of the block and a small tiled awning
  {
    const { a, at } = side([667.7, 751.2], [661.9, 757]); for (let k = 0; k < 9; k++) { const [x, y] = at(0.6 + k * 0.85, 0.8), h = land(x, y); kit.add(CYL, k % 3 ? '#9a5a40' : '#d8d5cc', x, y, h + 0.2, 0.2, 0.4, 0.2); kit.add(LEAF, k % 2 ? '#4f7d3a' : '#76993f', x, y, h + 0.4 + (k * 7 % 4) * 0.12, 0.34, 0.3 + (k * 5 % 3) * 0.12, 0.34, k); }
    kit.box('#a8503c', ...at(2.8, 0.5), land(...at(2.8, 0.5)) + 7.6, 4.6, 1, 0.22, a);
  }

  // NIE's Green House: brown slats all round on a concrete foot; exercise bars on the lawn beside it
  {
    const b = campus.buildings.find((o) => o.name === 'Green House');
    if (b) for (const [p, q] of [[[-169.6, 549.7], [-198.2, 549.7]], [[-198.2, 549.7], [-198.2, 521.7]]]) {
      const { len, a, at } = side(p, q), g = land(...at(len / 2, 1)); kit.box('#5b4c40', ...at(len / 2, 0.05), g + 1.6, len, 0.12, b.top - g - 1.9, a);
      for (let u = 0.4; u < len; u += 0.8) kit.box(Math.round(u * 5) % 3 ? '#8a7460' : '#a08a72', ...at(u, 0.16), g + 1.6, 0.34, 0.16, b.top - g - 1.9, a);
    }
    for (const [x, y, k] of [[-206, 579, 0], [-203.5, 577, 1], [-208, 575.5, 2]]) { const h = land(x, y), a = k * 0.9; for (const u of [-0.9, 0.9]) kit.box(k === 1 ? '#e0b23a' : '#c9ccca', x + Math.cos(a) * u, y + Math.sin(a) * u, h - 0.1, 0.12, 0.12, 1.9, a); kit.box('#5a6166', x, y, h + 1.6, 1.8, 0.08, 0.08, a); }
  }

  // Hall 16 on Nanyang Walk: a thick hedge with shrubs between the footpath and the blocks
  along([[-125.4, 595.6], [-116.5, 591.4], [-101, 584]], 1.2, (x, y, a, l, k) => { bush(kit, x, y, land(x, y) + 0.4, 1.05, k); if (k % 2) bush(kit, x + 0.8, y + 1.4, land(x + 0.8, y + 1.4) + 0.9, 1.25, k + 2); });
  palm(-120.5, 594.6, 4.6, 2);

  // Nanyang Drive at the chemical engineering block: the drive goes in under the building between hedges
  {
    const g = land(-294, -19); kit.box('#22282c', -292.95, -18.8, g - 0.2, 0.14, 6, 3); kit.box('#c9ced1', -293, -18.8, g + 2.8, 0.2, 6.6, 0.4);
    for (const line of [[[-297.6, -27.6], [-293.6, -24.2]], [[-299, -16], [-294, -14.6]]]) along(line, 0.9, (x, y, a, l, k) => bush(kit, x, y, land(x, y) + 0.35, 0.95, k));
  }

  // Crescent Hall entrance: the name over a dark canopy, a red wall at the corner, a planter, and a planted island with a slatted box
  {
    const { len, a, at } = side([798.5, 95.6], [780.5, 100.9]), g = land(...at(len / 2, 1.2)), box = (c, u, v, z, w, d, t) => kit.box(c, ...at(u, v), g + z, w, d, t, a);
    box('#c9a9a0', len / 2, 1, -0.2, len, 1.9, 0.26);
    box('#2d3033', len - 5.4, 1, 3.05, 8.4, 2, 0.3); box('#15181a', len - 5.8, 0.72, 0, 6.6, 0.1, 3); for (const u of [len - 9, len - 7.4, len - 5.8, len - 4.2, len - 2.6]) box('#7d848a', u, 0.8, 0, 0.1, 0.1, 3);
    box('#a3342f', len - 0.9, 0.75, 0, 2.2, 0.3, 3.05); box('#f4f1ea', len - 0.9, 0.92, 1.7, 1.1, 0.06, 0.5); box('#f4f1ea', len - 0.9, 0.92, 1.35, 0.4, 0.06, 0.35);
    const map = canvasTexture(560, 72, (c) => { c.clearRect(0, 0, 560, 72); c.fillStyle = '#f7f7f4'; c.font = '700 62px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('CRESCENT HALL', 280, 38); });
    const name = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 0.85), new THREE.MeshLambertMaterial({ map, transparent: true, alphaTest: 0.3 })), q = at(len - 5.4, 2.05);
    name.position.set(q[0], g + 3.75, -q[1]); name.rotation.y = a; scene.add(name); box('#2d3033', len - 5.4, 1.95, 3.35, 6.8, 0.08, 0.85);
    box('#e4e2db', 3.7, 0.9, 0, 6.6, 0.9, 0.7); for (let k = 0; k < 8; k++) bush(kit, ...at(0.9 + k * 0.8, 0.9), g + 0.85, 0.55, k);
    // the island
    const wall = [[777.3, 115.8], [776.5, 112.2], [788.5, 109.6], [789.3, 113.3]], low = Math.min(...wall.map((p) => land(...p)));
    wall.forEach((p, i) => { const s = side(wall[(i + 1) % 4], p); for (const v of [-0.12, 0.12]) { kit.box('#4a4d50', ...s.at(s.len / 2, v), low - 0.3, s.len + 0.2, 0.08, -35.3 - low + 0.3, s.a); for (let z = 0.3; z < -35.6 - low; z += 0.42) kit.box('#777b7e', ...s.at(s.len / 2, v * 1.6), low + z, s.len + 0.3, 0.08, 0.16, s.a); } });
    kit.box('#55595c', 782.9, 112.7, -35.35, 12.6, 4.1, 0.12, rad(-12.3));
    for (let k = 0; k < 34; k++) { const t = k * 2.4, r = Math.sqrt((k + 0.5) / 34), x = 793.6 + Math.cos(t) * r * 4, y = 105.6 + Math.sin(t) * r * 3.6; bush(kit, x, y, land(x, y) + 0.45 + (1 - r) * 0.6, 0.7 + (1 - r) * 0.5, k); }
    const [x, y] = [799.4, 105.6], z = land(x, y), pink = canvasTexture(256, 128, (c) => { c.fillStyle = '#d8908c'; c.fillRect(0, 0, 256, 128); c.fillStyle = '#7d2622'; c.font = '700 30px Arial, sans-serif'; c.textAlign = 'center'; c.fillText('FIRE ENGINE', 128, 38); c.fillText('ACCESSWAY', 128, 74); c.fillText('KEEP CLEAR', 128, 110); });
    kit.box('#d8908c', x, y, z + 0.5, 0.06, 1.7, 0.85, 0.35); for (const v of [-0.6, 0.6]) kit.box('#8b9094', x - Math.sin(0.35) * v, y + Math.cos(0.35) * v, z - 0.1, 0.07, 0.07, 0.7, 0.35);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.85), new THREE.MeshLambertMaterial({ map: pink })); sign.position.set(x + 0.05 * Math.cos(0.35), z + 0.925, -(y + 0.05 * Math.sin(0.35))); sign.rotation.y = 0.35 + Math.PI / 2; scene.add(sign);
  }

  // Crescent Hall, the wing beside the entrance: grey letter boxes and a timber door behind the pillars, low posts and bicycles in front
  {
    const { len, a, at } = side([778.5, 101.1], [763.6, 109.5]), g = land(...at(len / 2, 1.4));
    kit.box('#74787d', ...at(4.6, 0.3), g, 3.4, 0.5, 1.7, a); for (let u = 3.2; u < 6.2; u += 0.5) for (let z = 0.2; z < 1.5; z += 0.32) kit.box('#a9adb0', ...at(u, 0.58), g + z, 0.4, 0.04, 0.24, a);
    kit.box('#c79a6a', ...at(13.6, 0.12), g, 1.3, 0.12, 2.3, a); for (let u = 6.6; u < 15; u += 1.4) kit.add(CYL, '#c9ccca', ...at(u, 1.5), g + 0.35, 0.07, 0.8, 0.07);
    [8, 9.8, 12].forEach((u, i) => { const c = i % 2 ? '#c9782c' : '#e0b92f', w = [at(u - 0.5, 1), at(u + 0.5, 1)]; for (const p of w) kit.box('#23272a', ...p, g + 0.05, 0.6, 0.05, 0.6, a); kit.bar(c, [...w[0], g + 0.4], [...at(u + 0.1, 1), g + 0.85], 0.06); kit.bar(c, [...w[1], g + 0.4], [...at(u + 0.35, 1), g + 1], 0.06); kit.bar(c, [...at(u - 0.25, 1), g + 0.8], [...at(u + 0.35, 1), g + 0.9], 0.06); });
  }

  // Hall 11, back road: red and white posts at the path up the hill, red walls on Block 52
  {
    for (const [x, y] of [[467.6, 976.2], [469.4, 974.6], [471, 973.4], [466.2, 978]]) { const g = land(x, y); for (let k = 0; k < 5; k++) kit.add(CYL, k % 2 ? '#f3f3f0' : '#cf2f2b', x, y, g + 0.12 + k * 0.23, 0.07, 0.23, 0.07); }
    for (const [p, q] of [[[466.9, 990.3], [468, 1000.1]], [[428.3, 994.6], [466.9, 990.3]], [[503.9, 1006.7], [505.1, 1017.8]], [[468, 1000.1], [503.9, 1006.7]]]) {
      if (p[0] === 468) continue;
      const s = side(p, q), g = land(...s.at(s.len / 2, 1)), n = Math.max(2, Math.round(s.len / 4)), w = s.len / n, box = (c, u, v, z, l, d, t) => kit.box(c, ...s.at(u, v), g + z, l, d, t, s.a);
      box('#b8432f', s.len / 2, 0.08, 1.1, s.len, 0.14, 4.4); box('#4d4b4a', s.len / 2, 0.12, -1.5, s.len + 0.1, 0.2, 2.6); box('#efe7dc', s.len / 2, 0.16, 4.1, s.len + 0.1, 0.24, 0.35);
      for (let k = 0; k < n; k++) { const u = (k + 0.5) * w; box('#2f5a4a', u, 0.18, 1.5, 2.6, 0.12, 2); box('#39474d', u - 0.6, 0.25, 1.65, 1.1, 0.06, 1.7); box('#39474d', u + 0.6, 0.25, 1.65, 1.1, 0.06, 1.7); box('#efe7dc', u, 0.22, 1.15, 2.7, 0.2, 0.35); }
    }
    along([[469.6, 991], [478, 994.2]], 0.9, (x, y, w, l, k) => bush(kit, x, y, land(x, y) + 0.3, 0.7, k));
  }

  // Nanyang View by the staff towers: a railing beside the covered walk, bushes and thin trees below the block
  along([[640.8, 601], [608, 582.6]], 2, (x, y, a, l) => { const h = land(x, y); kit.box('#aeb4b6', x, y, h - 0.1, 0.07, 0.07, 1.2, a); for (const z of [0.35, 0.65, 1.05]) kit.box('#aeb4b6', x, y, h + z, l, 0.05, 0.05, a); });
  along([[649.5, 593.2], [656, 591.6]], 1.1, (x, y, a, l, k) => bush(kit, x, y, land(x, y) + 0.35, 0.95, k));
  for (let k = 0; k < 11; k++) { const x = 628 + k * 1.15, y = 578.4 + k * 0.75 + (k % 3) * 0.8, h = land(x, y); kit.add(CYL, '#7d6f5e', x, y, h + 1.6, 0.06, 3.4, 0.06); for (let i = 0; i < 4; i++) kit.add(LEAF, i % 2 ? '#4f8038' : '#6b9a45', x + Math.cos(i * 1.9 + k) * 0.5, y + Math.sin(i * 1.9 + k) * 0.5, h + 1.9 + i * 0.6, 0.75, 0.6, 0.75, i + k); }

  // Sport Hall, the end at Nanyang Green: a dark green band of glass under the roof edge, palms and shrubs on the lawn
  for (const [p, q] of [[[692, 369.7], [730.7, 358.9]], [[718.3, 462.5], [692, 369.7]]]) { const { len, a, at } = side(p, q), b = campus.buildings.find((o) => o.name === 'Sport Hall'); if (b) { kit.box('#3f5f58', ...at(len / 2, 0.75), b.top - 2.6, len + 0.6, 0.2, 2.1, a); for (let u = 1; u < len; u += 2.2) kit.box('#2c4641', ...at(u, 0.88), b.top - 2.6, 0.12, 0.1, 2.1, a); } }
  for (const [x, y, k] of [[684.5, 375], [686, 381], [687.6, 387], [681, 372.6]].map((p, k) => [...p, k])) palm(x, y, 3.6 + (k % 2), k);
  for (const [x, y] of [[680, 371.8], [681.4, 371.4], [688.5, 369.8]]) bush(kit, x, y, land(x, y) + 0.3, 0.85, Math.floor(x));

  // Nanyang Avenue, covered walk: a dark net fence behind it with fan palms and bushes leaning over
  along([[281, 290.4], [282.8, 301.8], [286, 314.4], [289.6, 322.8]], 1.5, (x, y, a, l, k) => {
    const h = land(x, y), n = [Math.sin(a), -Math.cos(a)]; kit.box('#2b322c', x, y, h - 0.2, l + 0.05, 0.08, 2.3, a); if (k % 2) kit.box('#4d5a50', x, y, h - 0.1, 0.09, 0.14, 2.4, a);
    for (const [v, z, r] of [[0.7, 1.8, 0.95], [1.6, 2.4, 1.1]]) bush(kit, x + n[0] * v, y + n[1] * v, h + z, r, k + Math.ceil(v));
  });

  // Food hall at 3 Students Walk (Canteen 1): one long floor under a steep red roof, with a red tiled awning all round, dark timber doors and the name in gold
  {
    const RED = '#b0523f', cols = [[], []], tiles = canvasTexture(64, 64, (c) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, 64, 64); c.fillStyle = 'rgba(70,15,10,.28)'; for (let y = 0; y < 64; y += 16) c.fillRect(0, y, 64, 3); c.fillStyle = 'rgba(70,15,10,.12)'; for (let x = 0; x < 64; x += 16) c.fillRect(x, 0, 2, 64); }, true);
    const quad = (k, a, b, c, d) => { const w = Math.hypot(b[0] - a[0], b[1] - a[1]) / 3, h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]) / 3; for (const [p, u, v] of [[a, 0, 0], [b, w, 0], [c, w, h], [a, 0, 0], [c, w, h], [d, 0, h]]) cols[k].push([p[0], p[2], -p[1], u, v]); };
    // a pitched roof with white gable ends: the ridge runs along u from u0 to u1, halfway between v0 and v1
    const gable = (at, u0, u1, v0, v1, eave, ridge) => {
      const m = (v0 + v1) / 2, P = (u, v, z) => [...at(u, v), z], o = 0.5, drop = (ridge - eave) / Math.abs(v1 - m) * o, s = Math.sign(v1 - v0);
      quad(0, P(u0 - 0.3, v0 - s * o, eave - drop), P(u1 + 0.3, v0 - s * o, eave - drop), P(u1 + 0.3, m, ridge), P(u0 - 0.3, m, ridge)); quad(0, P(u0 - 0.3, v1 + s * o, eave - drop), P(u1 + 0.3, v1 + s * o, eave - drop), P(u1 + 0.3, m, ridge), P(u0 - 0.3, m, ridge));
      for (const u of [u0, u1]) quad(1, P(u, v0, eave - 0.1), P(u, v1, eave - 0.1), P(u, m, ridge - 0.08), P(u, m, ridge - 0.08));
    };
    const eave = -14.6, front = side([519.6, 128.7], [528.2, 96.3]), gab = side([514.7, 138.3], [517.4, 128.1]), north = side([538.5, 144.5], [514.7, 138.3]), south = side([525.9, 95.7], [529.2, 83]), low = side([529.2, 83], [551.8, 88.9]);
    gable(front.at, 0, front.len, 0, -19, eave, -11); gable(north.at, 0, north.len, 0, -10.6, eave, -11.6); gable(low.at, 0, low.len + 7, 0, -13, eave, -12.2);
    cols.forEach((list, k) => {
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap((p) => p.slice(0, 3)), 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(list.flatMap((p) => p.slice(3)), 2)); geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: k ? '#e9e4da' : RED, map: k ? null : tiles, side: THREE.DoubleSide })); m.castShadow = true; m.receiveShadow = true; scene.add(m);
    });
    for (const [s, from] of [[front, 0], [gab, 0], [north, 0], [south, 0], [low, 0]]) {
      const g = land(...s.at(s.len / 2, 1.5)); kit.box('#ece7dc', ...s.at(s.len / 2, 0.05), g - 1.2, s.len + 0.1, 0.12, eave - g + 1.2, s.a);
      if (s === south || s === low) continue;
      for (let u = 0; u < s.len; u += 3.35) { const l = Math.min(3.35, s.len - u); kit.bar(RED, [...s.at(u + l / 2, 0), g + 3.35], [...s.at(u + l / 2, 1.9), g + 2.75], l + 0.02, null, 0.1); }
      kit.box('#8f3f30', ...s.at(s.len / 2, 1.88), g + 2.6, s.len, 0.08, 0.2, s.a);
    }
    {
      const { len, a, at } = front, g = land(...at(len / 2, 1.5)), n = 11, w = len / n, box = (c, u, v, z, l, d, t) => kit.box(c, ...at(u, v), g + z, l, d, t, a);
      for (let k = 0; k < n; k++) { box(k === 6 ? '#20282b' : '#4c2a24', (k + 0.5) * w, 0.14, 0, w - 0.3, 0.1, 2.7); for (let i = 1; i < 6; i++) box(k === 6 ? '#c9ccca' : '#3a1f1b', (k + i / 6) * w, 0.21, 0, 0.07, 0.06, 2.7); }
      for (let k = 0; k <= n; k++) box('#f1eee6', k * w, 1.55, -0.3, 0.32, 0.32, 3.1); box('#6b4a33', 6.5 * w, 0.5, 3.35, 6.4, 0.16, 0.75);
      const map = canvasTexture(700, 80, (c) => { c.clearRect(0, 0, 700, 80); c.fillStyle = '#e9d9a0'; c.font = '700 72px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('FOOD PARADISE', 350, 43); });
      const name = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 0.64), new THREE.MeshLambertMaterial({ map, transparent: true, alphaTest: 0.3 })), q = at(6.5 * w, 0.62); name.position.set(q[0], g + 3.75, -q[1]); name.rotation.y = a; scene.add(name);
      for (const u of [6 * w, 7 * w]) { const [x, y] = at(u, 2.3), h = land(x, y); kit.add(CYL, '#b3382c', x, y, h + 0.25, 0.3, 0.5, 0.3); bush(kit, x, y, h + 0.9, 0.5, 3); }
      const hedge = (u0, u1, v) => along([at(u0, v), at(u1, v)], 0.95, (x, y, b, l, k) => bush(kit, x, y, land(x, y) + 0.25, 0.65, k));
      hedge(4, 6 * w - 1.6, 3.6); hedge(7 * w + 1.4, len - 3, 3.2); hedge(7 * w + 1.6, len - 4, 2.4);
      for (const [u, v] of [[13.4, 2.4], [24.2, 2.4], [26, 2.7]]) for (let i = 0; i < 3; i++) { const [x, y] = at(u + i * 0.35, v + (i % 2) * 0.3); palm(x, y, 4.8 + i * 0.7, i + u); kit.add(CYL, '#b0482f', x, y, land(x, y) + 4.4 + i * 0.7, 0.13, 0.9, 0.13); }
    }
    for (const [s, list] of [[gab, [[2.6, 3.6], [7.4, 4]]], [north, [[2.8, 4.6], [8.6, 4.6], [14.6, 4.6], [20.6, 4.6]]]]) { const g = land(...s.at(s.len / 2, 1.5)); for (const [u, l] of list) { kit.box('#2c3a30', ...s.at(u, 0.14), g + 1.05, l, 0.08, 1.35, s.a); for (let i = 1; i < l / 0.6; i++) kit.box('#8c9a80', ...s.at(u - l / 2 + i * 0.6, 0.2), g + 1.05, 0.05, 0.05, 1.35, s.a); } }
    { const g = land(...gab.at(8, 1)); kit.box('#e4e6e4', ...gab.at(4.9, 0.6), g + 0.1, 0.9, 0.4, 0.7, gab.a); const h = land(...north.at(6, 1.2)); for (let u = 2; u < 14; u += 1.5) kit.box('#dfe1de', ...north.at(u, 0.6), h + 0.05, 1, 0.4, 0.75, north.a); }
    { // the black name board on the north side, and the blue sign on the lawn
      const { a, at } = north, g = land(...at(20, 1.5)), board = canvasTexture(512, 128, (c) => { c.fillStyle = '#17181c'; c.fillRect(0, 0, 512, 128); c.fillStyle = '#e8c06a'; c.font = '600 58px Georgia, serif'; c.textAlign = 'center'; c.fillText('CANTEEN One', 256, 78); });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.15), new THREE.MeshLambertMaterial({ map: board })), q = at(20, 1.7); m.position.set(q[0], g + 3.9, -q[1]); m.rotation.y = a; scene.add(m); kit.box('#17181c', ...at(20, 1.6), g + 3.3, 6.5, 0.12, 1.2, a);
      const [x, y] = [517.4, 148.2], z = land(x, y), r = rad(130), blue = canvasTexture(256, 64, (c) => { c.fillStyle = '#1f6fb5'; c.fillRect(0, 0, 256, 64); c.fillStyle = '#ffffff'; c.font = '600 34px Arial, sans-serif'; c.textAlign = 'center'; c.fillText('Canteen 1', 128, 44); });
      kit.box('#1f6fb5', x, y, z + 1.2, 2, 0.06, 0.5, r); for (const u of [-0.95, 0.95]) kit.box('#4a5055', x + Math.cos(r) * u, y + Math.sin(r) * u, z - 0.1, 0.09, 0.09, 1.85, r);
      const b = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 0.48), new THREE.MeshLambertMaterial({ map: blue })); b.position.set(x + Math.sin(r) * 0.05, z + 1.45, -(y - Math.cos(r) * 0.05)); b.rotation.y = r; scene.add(b); const c = b.clone(); c.position.set(x - Math.sin(r) * 0.05, z + 1.45, -(y + Math.cos(r) * 0.05)); c.rotation.y = r + Math.PI; scene.add(c);
    }
    { const { a, at } = south, g = land(...at(6, 1.5)); kit.box('#3b2a26', ...at(6.5, 0.14), g, 11, 0.1, 2.6, a); for (let u = 1.5; u < 12; u += 2.2) kit.box('#cfc9bd', ...at(u, 0.2), g, 0.12, 0.08, 2.6, a); kit.bar('#7b3a2e', [...at(6.5, 0), g + 3.1], [...at(6.5, 1.5), g + 2.75], 12, null, 0.12); }
  }

  // Students Walk: low plants on the bank beside the covered walk
  for (const v of [2.6, 3.7, 4.8]) along([[508.4, 283], [510.1, 305.6], [510.3, 318]], 1.15, (x, y, a, l, k) => { const p = [x - Math.sin(a) * v, y + Math.cos(a) * v]; bush(kit, ...p, land(...p) + 0.1, 0.7, k); });

  // Nanyang House: yellow sun shades above and below the bands of glass, the name board and shrubs at the turning
  for (const [p, q] of [[[603.7, 450.6], [637.5, 468.3]], [[641.4, 470.3], [661.9, 481.1]]]) {
    const { len, a, at } = side(p, q), b = campus.buildings.find((o) => o.name === 'Nanyang House' && within(o.rings[0], ...at(len / 2, -2)));
    if (b) for (let z = b.top - 3.4; z > b.ground + 2; z -= 3.7) { for (const h of [0, 1.9]) kit.box('#d9b23c', ...at(len / 2, 0.35), z + h, len, 0.5, 0.16, a); for (let u = 1.6; u < len - 3; u += 3.2) { kit.box('#d9b23c', ...at(u, 0.3), z, 0.14, 0.3, 1.9, a); kit.bar('#c9a233', [...at(u + 1.6, 0.1), z + 2], [...at(u + 1.6, 1), z + 1.35], 2.6, null, 0.06); } }
  }
  {
    const [x, y] = [666.3, 481.9], g = land(x, y), a = rad(65), map = canvasTexture(256, 80, (c) => { c.fillStyle = '#24365e'; c.fillRect(0, 0, 256, 80); c.fillStyle = '#ffffff'; c.font = '600 28px Arial, sans-serif'; c.textAlign = 'center'; c.fillText('Nanyang House', 128, 34); c.font = '20px Arial, sans-serif'; c.fillText('12 Nanyang Hill', 128, 62); });
    kit.box('#24365e', x, y, g + 1.1, 2, 0.06, 0.65, a); for (const u of [-0.9, 0.9]) kit.box('#c08a4a', x + Math.cos(a) * u, y + Math.sin(a) * u, g - 0.1, 0.1, 0.1, 1.9, a);
    for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 0.62), new THREE.MeshLambertMaterial({ map })); m.position.set(x + Math.sin(a) * 0.05 * s, g + 1.42, -(y - Math.cos(a) * 0.05 * s)); m.rotation.y = a + (s < 0 ? Math.PI : 0); scene.add(m); }
    for (let k = 0; k < 8; k++) { const px = 664 + (k % 4) * 0.9, py = 484 + Math.floor(k / 4) * 1.2; bush(kit, px, py, land(px, py) + 0.4, 0.9, k); }
  }

  // Nanyang View by numbers 77 to 97: palms behind the covered walk, palms and flowering shrubs along the footpath
  for (let k = 0; k < 7; k++) { palm(678.6 + (k % 2) * 0.5, 690 + k * 5.6, 3.4 + (k % 3) * 0.6, k); if (k % 2) palm(696.6, 692 + k * 6, 4.2 + (k % 3) * 0.5, k + 3); }
  along([[678.9, 688], [678.9, 727]], 1.05, (x, y, a, l, k) => bush(kit, x, y, land(x, y) + 0.2, 0.6, k)); along([[694.6, 690], [694.6, 728]], 1.05, (x, y, a, l, k) => { bush(kit, x, y, land(x, y) + 0.25, 0.75, k); if (k % 4 === 1) { bush(kit, x + 1.3, y, land(x + 1.3, y) + 1, 1.1, k + 1); kit.add(LEAF, '#c4527a', x + 1.2, y + 0.3, land(x + 1.3, y) + 1.6, 0.45, 0.35, 0.45, k); } });

  // Nanyang Meadows, Block 102: broad-leaved palms and a dark lamp on the lawn at the foot of the tower
  for (const [k, [x, y]] of [[915.5, 694.4], [912.6, 695.6], [909.8, 697]].entries()) palm(x, y, 2.4 + (k % 2) * 0.4, k);
  kit.box('#2b2f33', 917.4, 693.4, land(917.4, 693.4) - 0.1, 0.12, 0.12, 3.6); kit.box('#2b2f33', 917.4, 693.4, land(917.4, 693.4) + 3.45, 0.4, 0.4, 0.12);

  // North Hill: a dark red hedge between the brick drive and Nanyang Crescent
  along([[849.3, 944.4], [844, 952], [830, 972], [825.1, 979]], 0.95, (x, y, a, l, k) => { const h = land(x, y); kit.add(LEAF, k % 3 ? '#6e2f33' : '#8a3f3a', x, y, h + 0.4, 0.62, 0.55, 0.62, k); if (k % 3 === 0) kit.add(LEAF, '#4f7a34', x, y, h + 0.25, 0.7, 0.4, 0.7, k); });

  // Nanyang Meadows, Block 102: tall strips of dark glass with a violet ledge at every floor, dark balconies in the gap, a low hedge at the grass paving
  {
    const b = campus.buildings.find((o) => o.name === 'Block 102 (Nanyang Meadows)');
    if (b) for (const [p, q, balcony] of [[[846.9, 607.5], [842.7, 607.5], false], [[852.8, 607.4], [847.6, 602.2], true]]) {
      const { len, a, at } = side(q, p), out = within(b.rings[0], ...at(len / 2, 0.5)) ? -1 : 1, put = (c, v, z, w, d, t) => kit.box(c, ...at(len / 2, v * out), z, w, d, t, a);
      for (let h = b.ground + 1; h < b.top - 2.4; h += 3.3) { if (balcony) { put('#2f3438', 0.1, h, len, 0.2, 2.5); put('#c9ccce', 0.5, h - 0.2, len, 1, 0.24); for (const z of [0.45, 0.8]) put('#6d7478', 0.95, h + z, len, 0.06, 0.06); } else { put('#1f3f3c', 0.12, h, len - 0.2, 0.16, 2.4); put('#7f7cb8', 0.3, h - 0.75, len, 0.5, 0.7); } }
    }
    along([[838.9, 598.6], [846.2, 591.8]], 0.95, (x, y, a, l, k) => { const h = land(x, y); bush(kit, x, y, h + 0.25, 0.7, k); if (k % 3 === 0) kit.add(LEAF, '#a34a4a', x, y, h + 0.65, 0.4, 0.35, 0.4, k); });
  }

  // Administration Building at the bus stop: a flat white roof on thin posts beside the kerb, wooden benches under it, a hedge and yellow and black posts
  {
    const y = -63, z = land(-4, y); kit.box('#e6e5e0', -2, y, z + 2.85, 25, 2.7, 0.18); kit.box('#8b8f91', -2, y - 1.3, z + 2.72, 25, 0.12, 0.2);
    for (let x = -13.6; x < 10.6; x += 3.4) for (const v of [-1, 1]) kit.box('#d9dad7', x, y + v, z - 0.1, 0.13, 0.13, 3);
    for (const x of [3.2, 6.4]) { kit.box('#6e4a34', x, y + 0.45, z + 0.42, 2.5, 0.5, 0.08); kit.box('#6e4a34', x, y + 0.75, z + 0.6, 2.5, 0.08, 0.4); for (const u of [-1, 1]) kit.box('#2f3336', x + u, y + 0.5, z, 0.09, 0.5, 0.45); }
    along([[1.4, y + 2.6], [9.8, y + 2.6]], 0.95, (x, w, a, l, k) => bush(kit, x, w, land(x, w) + 0.3, 0.7, k));
  }

  // The road at Pioneer Hall: a retaining wall, first concrete and then stone blocks, with a railing and a planted bank behind; posts in the middle, the yellow height bar at the car park
  {
    const line = [[879.3, 125], [881.4, 146], [885, 156.5], [891, 165], [903, 167.3], [918, 167.8]];
    along(line, 1.5, (x, y, a, l) => {
      const h = land(x, y), stone = x > 888, n = [-Math.sin(a), Math.cos(a)]; kit.box(stone ? '#8f8672' : '#b9b6ab', x, y, h - 0.6, l + 0.06, 0.3, 1.7, a); if (stone) for (const z of [0.2, 0.5, 0.8]) kit.box('#6f6858', x, y, h + z, l + 0.06, 0.33, 0.04, a);
      kit.box('#3b4146', x, y, h + 2, l, 0.06, 0.06, a); kit.box('#3b4146', x, y, h + 1.2, l, 0.05, 0.05, a); for (let u = -0.6; u < 0.7; u += 0.3) kit.box('#3b4146', x + Math.cos(a) * u, y + Math.sin(a) * u, h + 1.1, 0.035, 0.035, 0.95, a);
      const s = within(line.concat([[918, 150], [900, 140], [890, 125]]), x + n[0], y + n[1]) ? -1 : 1; kit.add(LEAF, '#6f8f45', x + n[0] * 1.1 * s, y + n[1] * 1.1 * s, h + 0.75, 1.1, 0.65, 1.1, x);
    });
    for (let k = 0; k < 4; k++) { const x = 889.6 - k * 0.55, y = 148.5 - k * 3.2, h = land(x, y); for (let i = 0; i < 5; i++) kit.add(CYL, i % 2 ? '#e8a22c' : '#26282a', x, y, h + 0.12 + i * 0.22, 0.06, 0.22, 0.06); }
    const h = land(905.3, 136.5); kit.box('#20262a', 905.3, 134.98, h - 0.6, 8.4, 0.16, 3.4); kit.box('#e9b92e', 905.3, 135.7, h + 2.6, 8.4, 0.1, 0.32); for (const u of [-2.6, 0, 2.6]) kit.box('#3a3a2c', 905.3 + u, 135.76, h + 2.68, 1.7, 0.06, 0.14);
  }

  // SIMTech Valley Block at the car park: round red vents along the wall, a grey awning, a small white store at the end of the island
  for (const [p, q] of [[[150.9, 347.5], [162.4, 368.2]], [[164.9, 372.6], [175.7, 391]]]) {
    const { len, a, at } = side(p, q), v = Math.hypot(at(1, 1)[0] - 140, at(1, 1)[1] - 372) < Math.hypot(at(1, -1)[0] - 140, at(1, -1)[1] - 372) ? 1 : -1, b = campus.buildings.find((o) => o.name === 'SIMTECH Valley Block'), g = land(...at(len / 2, 1.5 * v));
    if (b) for (let u = 2; u < len; u += 4) { kit.bar('#a2322d', [...at(u, 0), b.top - 4.6], [...at(u, 0.75 * v), b.top - 4.6], 0.85, null, 0.85); kit.bar('#5e1c1a', [...at(u, 0.7 * v), b.top - 4.6], [...at(u, 0.8 * v), b.top - 4.6], 0.55, null, 0.55); }
    kit.box('#9ba1a4', ...at(len / 2, 1.1 * v), g + 2.9, len - 1, 2, 0.14, a); for (let u = 1.2; u < len; u += 4) kit.box('#8d9396', ...at(u, 1.9 * v), g - 0.3, 0.1, 0.1, 3.2, a);
  }
  { const x = 153.6, y = 377.6, h = land(x, y), a = rad(60); kit.box('#e9e9e5', x, y, h - 0.4, 2.2, 3.4, 2.6, a); for (const v of [-0.9, 0.1, 1.1]) kit.box('#8f979b', x - Math.cos(a) * 1.12 - Math.sin(a) * v, y - Math.sin(a) * 1.12 + Math.cos(a) * v, h, 0.06, 0.8, 1.9, a); }

  // The workshop: a tall tiled tower with a red disc at the corner, a glass way in between the big doors, the sign of the research agency
  {
    const { len, a, at } = side([210.7, 386.1], [182.1, 402.2]), g = land(...at(len / 2, 2)), top = -1.6, c = at(len - 1.6, -1.2);
    kit.box('#dfe2e3', ...c, g - 1, 4.8, 4.8, top - g + 1, a); for (let z = g + 1.4; z < top; z += 1.5) kit.box('#b9bec1', ...c, z, 4.84, 4.84, 0.05, a); for (const z of [3.4, 6.8, 10.2]) kit.box('#38464e', ...at(len - 1.6, 1.24), g + z, 0.8, 0.06, 1.8, a);
    kit.bar('#a2322d', [...at(len - 1.6, 1.2), top - 2], [...at(len - 1.6, 1.55), top - 2], 1.7, null, 1.7);
    kit.box('#cfd3d4', ...at(15.5, 0.35), g - 0.2, 4, 0.7, 4.4, a); kit.box('#1f2b30', ...at(15.5, 0.75), g, 2.9, 0.1, 2.5, a); for (const u of [14.1, 15.5, 16.9]) kit.box('#3f8f92', ...at(u, 0.82), g, 0.1, 0.06, 2.5, a);
    const map = canvasTexture(256, 96, (c2) => { c2.fillStyle = '#d5d8d8'; c2.fillRect(0, 0, 256, 96); c2.fillStyle = '#1d2226'; c2.font = '700 50px Arial, sans-serif'; c2.fillText('IF', 24, 66); c2.font = '600 26px Arial, sans-serif'; c2.fillText('Innovation', 92, 44); c2.fillText('Factory', 92, 76); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.2), new THREE.MeshLambertMaterial({ map })), q = at(15.5, 0.74); m.position.set(q[0], g + 3.35, -q[1]); m.rotation.y = a; scene.add(m);
  }

  // Nanyang Avenue at Block 10: a grey concrete wall holds the bank behind the covered walk
  along([[296.3, 333.4], [343, 372.5]], 2, (x, y, a, l, k) => { const h = land(x, y); kit.box(k % 3 ? '#8f8d85' : '#86847c', x, y, h - 1, l + 0.08, 0.25, 2.7, a); if (k % 2) { const p = [x + Math.sin(a) * 1.1, y - Math.cos(a) * 1.1]; bush(kit, ...p, land(...p) + 1.5, 1, k); } });

  // Nanyang Executive Centre from Nanyang View: a low white block beside the tiled wing, a dark glass door set back between them, a railing down the slope
  {
    const g = land(699.5, 640), T = -13.4; kit.box('#f3efe6', 706, 643.7, -28, 9, 6, T + 28); kit.box('#d9d4c8', 706, 643.7, T, 9.3, 6.3, 0.18); kit.box('#e9e4d8', 705.6, 638.8, -28, 7, 4.4, g + 4.6 + 28);
    kit.box('#22302f', 702.04, 639.2, g, 0.14, 2.8, 3.2); for (let k = 0; k < 4; k++) kit.box('#dfe3e0', 701.95, 637.9 + k * 0.87, g, 0.08, 0.08, 3.2); kit.box('#cdd1ce', 701.3, 639, g + 3.5, 1.8, 3.6, 0.18); kit.box('#b9b7af', 699.6, 639.6, g - 1.5, 4.6, 3.8, 1.52);
    kit.box('#6f97a8', 701.45, 641.7, g, 0.1, 0.9, 2.2); kit.box('#2c3a40', 701.45, 641.9, g + 5, 0.1, 0.9, 1); kit.box('#d0ccc0', 701.44, 643.7, g + 3.3, 0.08, 6, 0.08);
    railing([[701, 651], [697.6, 646], [696.6, 641.8]], '#b9bfbd'); railing([[691.6, 641.6], [687, 636], [682.6, 629]], '#b9bfbd');
  }

  // The yard at the north gate: brown brick on the tiled house, a grey mesh fence with a gate and warning signs, the open white store
  {
    for (const [p, q] of [[[950.9, 1137], [929.7, 1150.5]], [[929.7, 1150.5], [896.6, 1099.2]]]) { const s = side(p, q), g = land(...s.at(s.len / 2, 1.5)); kit.box('#6f5446', ...s.at(s.len / 2, 0.05), g - 1.5, s.len + 0.1, 0.14, 1.5 + -30 - g, s.a); for (let u = 2.4; u < s.len - 1; u += 4.4) { kit.box('#2b2f31', ...s.at(u, 0.14), g + 1, 2.2, 0.08, 1.5, s.a); kit.box('#a79c8a', ...s.at(u, 0.2), g + 0.85, 2.5, 0.14, 0.14, s.a); } }
    along([[936.5, 1153.6], [927.5, 1156.5], [922.5, 1163.5]], 2.2, (x, y, a, l, k) => { const h = land(x, y); kit.box('#7d8486', x, y, h - 0.2, 0.1, 0.1, 2.9, a); kit.box('#a9afb0', x, y, h + 0.05, l, 0.04, 2.3, a, { transparent: true, opacity: 0.55 }); for (const z of [0.1, 1.2, 2.3]) kit.box('#8b9294', x, y, h + z, l, 0.07, 0.07, a); if (k < 3) for (const v of [-0.06, 0.06]) { const c = [x - Math.sin(a) * v, y + Math.cos(a) * v]; kit.box('#f3f3f0', ...c, h + 1.1, 1.1, 0.03, 0.75, a); kit.box('#c4322c', ...c, h + 1.3, 0.8, 0.05, 0.12, a); } });
    const s = side([948.4, 1169.3], [933.3, 1161.4]), v = within([[926.4, 1174.4], [933.3, 1161.4], [948.4, 1169.3], [941.4, 1182.4]], ...s.at(8, 1)) ? -1 : 1, g = land(...s.at(8, 2 * v));
    kit.box('#2a2d2f', ...s.at(s.len / 2 - 1, 0.08 * v), g - 0.3, s.len - 4, 0.14, 3.2, s.a); kit.box('#d9dad6', ...s.at(s.len / 2, 1.6 * v), g + 3.1, s.len + 0.6, 3.3, 0.9, s.a); for (const u of [0.4, s.len - 0.4]) kit.box('#e6e6e2', ...s.at(u, 1.5 * v), g - 0.4, 0.5, 3, 3.6, s.a); kit.box('#b9aea0', ...s.at(6, 1.2 * v), g - 0.1, 3.4, 1.5, 1.5, s.a);
    for (let k = 0; k < 5; k++) { const x = 938.6 + k * 0.85, y = 1150.4 - k * 0.5, h = land(x, y); bush(kit, x, y, h + 0.5, 0.95, k); kit.add(LEAF, '#c0392f', x, y + 0.5, h + 0.9, 0.4, 0.35, 0.4, k); }
  }

  // Hall 15 at number 69: the number on the wall, louvred door and air conditioners, a lamp post, a pale path along the foot
  {
    const { len, a, at } = side([172.6, 828.9], [180.6, 818.4]), v = within(campus.buildings.find((o) => o.name === 'Blk 69')?.rings[0] ?? [], ...at(len / 2, 1)) ? -1 : 1, g = land(...at(len / 2, 1.2 * v));
    const map = canvasTexture(96, 64, (c) => { c.clearRect(0, 0, 96, 64); c.fillStyle = '#4a4f8f'; c.font = '700 58px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('69', 48, 34); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8), new THREE.MeshLambertMaterial({ map, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide })), q = at(1.7, 0.14 * v); m.position.set(q[0], g + 3.7, -q[1]); m.rotation.y = v > 0 ? a : a + Math.PI; scene.add(m);
    kit.box('#7f868a', ...at(5.6, 0.1 * v), g, 1.3, 0.12, 2.2, a); for (let z = 0.2; z < 2.1; z += 0.22) kit.box('#a9afb2', ...at(5.6, 0.18 * v), g + z, 1.2, 0.05, 0.06, a); for (const z of [0.1, 1]) kit.box('#dfe1de', ...at(2.6, 0.45 * v), g + z, 1, 0.45, 0.8, a);
    const [x, y] = [177.6, 819.4], h = land(x, y); kit.add(CYL, '#7f888c', x, y, h + 3.6, 0.09, 7.4, 0.09); kit.bar('#7f888c', [x, y, h + 7.2], [x - 1.7, y + 0.6, h + 7.6], 0.09); kit.box('#d5d9da', x - 1.9, y + 0.7, h + 7.5, 0.7, 0.3, 0.12, rad(160));
  }

  // Sport Hall, way in from Nanyang Green: blue frames round dark glass, more junipers, steel bicycle racks on the soil bed
  {
    const { len, a, at } = side([730.7, 358.9], [756.9, 451.8]);
    if (len > 60) {
      const g = land(...at(32.5, 1.5)); kit.box('#1d2a33', ...at(32.5, 0.95), g - 0.2, 10, 0.12, 3.5, a); for (let u = 27.5; u <= 37.6; u += 1.66) kit.box('#2f6fb0', ...at(u, 1.05), g - 0.2, 0.14, 0.12, 3.5, a); for (const z of [0.1, 1.1, 2.3, 3.3]) kit.box('#2f6fb0', ...at(32.5, 1.05), g + z, 10, 0.12, 0.12, a);
      for (let u = 42; u < 86; u += 1.5) { const [x, y] = at(u, 2.15), h = land(x, y); kit.box('#a9afb1', x, y, h - 0.1, 0.06, 0.06, 0.75, a); if (Math.round(u) % 3) kit.box('#a9afb1', x, y, h + 0.62, 0.9, 0.06, 0.06, a); }
      for (const u of [44, 51.5, 58.6, 66, 73.4]) { const [x, y] = at(u, 3), h = land(x, y); for (const w of [-0.3, 0.35]) kit.add(CYL, '#6b5a4a', x + w, y, h + 1, 0.11, 2.2, 0.11); for (const [f, r] of [[2.2, 1.1], [3.5, 1.3], [4.8, 1.1], [6, 0.7]]) kit.add(LEAF, '#3f6239', x + Math.sin(u + f) * 0.35, y + Math.cos(u * 2 + f) * 0.35, h + f, r, 1, r, u); }
    }
  }

  // Crescent Hall, Block 18: the ends towards the road. A wide flat roof, a parapet of upright slats, an open terrace with plants, then white slats over dark windows
  for (const [name, p, q] of [['Blk 18D', [887.6, 46.5], [899.5, 41.5]], ['Blk 18D', [928.2, 65.3], [927.1, 78.6]], ['Blk 18A', [930.2, 89.9], [936.3, 102]]]) {
    const b = campus.buildings.find((o) => o.name === name); if (!b) continue;
    const { len, a, at } = side(p, q), o = within(b.rings[0], ...at(len / 2, 1)) ? -1 : 1, put = (c, u, v, z, w, d, h) => kit.box(c, ...at(u, v * o), z, w, d, h, a), white = '#eceeec';
    put('#d5d7d4', len / 2, 0.5, b.top - 0.1, len + 2.4, 3.6, 0.45);
    put('#7f8890', len * 0.36, 0.12, b.top - 3.3, len * 0.66, 0.2, 3.2); put('#5b646b', len * 0.84, 0.1, b.top - 2.2, len * 0.3, 0.16, 2.1);
    put('#4a4d4c', len / 2, 0.14, b.top - 6.5, len - 0.3, 0.2, 2.9); put('#c9cbc7', len / 2, 0.7, b.top - 6.75, len + 0.4, 1.5, 0.3);
    for (const u of [0.25, len - 0.25]) put(white, u, 1.15, b.top - 16.6, 0.55, 0.55, 16.6);
    for (const [z, h, back] of [[b.top - 4.1, 1.7, 0], [b.top - 9.9, 3.1, 1], [b.top - 13.2, 3.1, 1], [b.top - 16.5, 3.1, 1]]) {
      if (back) put('#4d5457', len / 2, 0.2, z, len - 0.6, 0.3, h); put(white, len / 2, 1, z + h - 0.4, len, 0.3, 0.4); put(white, len / 2, 1, z - 0.1, len, 0.3, 0.35);
      for (let u = 0.8; u < len - 0.5; u += 0.78) put(white, u, 1.1, z, 0.4, 0.22, h);
    }
    for (let k = 0; k < 5; k++) bush(kit, ...at(1.8 + k * (len - 3.6) / 4, 0.9 * o), b.top - 5.9, 0.6, k);
  }

  // Hall 6, Block 34 at the bus stop: open corridors with sloping tiled edges, one above the other, and the curved stair landings beside the tower
  {
    const b = campus.buildings.find((o) => o.name === 'Blk 34'), front = [[612.6, 209.4], [612.8, 200.4], [615.1, 193.2], [618.2, 187.4], [623.2, 181.2]];
    if (b) {
      for (let h = b.top - 3.3; h > b.ground - 1; h -= 3.3) along(front, 2.4, (x, y, a, l, k) => {
        const n = [Math.sin(a), -Math.cos(a)], o = (d) => [x + n[0] * d, y + n[1] * d];
        kit.box('#a39c8b', ...o(0.1), h + 0.1, l + 0.1, 0.24, 2.9, a); kit.box('#d9c27a', ...o(0.24), h + 0.1, 0.95, 0.08, 2.1, a); kit.box('#e9e4d2', ...o(0.7), h - 0.12, l + 0.12, 1.5, 0.22, a);
        kit.box('#e9e4d2', ...o(1.4), h - 0.1, l + 0.12, 0.14, 1.15, a); for (let i = 0; i < 4; i++) kit.box(i % 2 ? '#74473b' : '#7f5043', ...o(1.62 - i * 0.05), h - 0.05 + i * 0.25, l + 0.12, 0.34 - i * 0.05, 0.25, a);
      });
      for (let h = b.top - 4.4; h > land(612, 212) + 1; h -= 1.65) { const k = Math.round((b.top - h) / 1.65) % 2, y = k ? 210.8 : 213.2; kit.add(CYL, '#e6dfc4', 611.2, y, h, 1.55, 1.05, 1.55); kit.add(CYL, '#8f8a80', 611.2, y, h + 0.54, 1.4, 0.04, 1.4); }
      kit.box('#efe9d2', 611.6, 212, land(612, 212) - 0.5, 0.35, 3.4, b.top - land(612, 212) - 2);
    }
  }

  // Sheds in the north: two metal doors in the green fence, low concrete panels beside it, bricks and a blue sheet over a heap of sand
  {
    const { len, a, at } = side([717.2, 1181], [722.6, 1161.3]), v = at(5, 1)[0] < at(5, -1)[0] ? 1 : -1, g = land(...at(4, v)), put = (c, u, w, z, l, d, h) => kit.box(c, ...at(u, w * v), z, l, d, h, a);
    for (let u = 0.4; u < 5.4; u += 0.32) put(Math.round(u / 0.32) % 3 ? '#7d9179' : '#6e8069', u, 0.4, g, 0.3, 0.1, 2.5); for (const u of [0.3, 2.9, 5.5]) put('#6b4b36', u, 0.46, g - 0.2, 0.12, 0.12, 2.9); put('#3f6db0', 2.9, 0.55, g + 1, 0.1, 0.06, 0.8);
    put('#8b9a84', len / 2 + 2.6, 0.3, g + 3.3, len - 5.4, 0.3, 0.12); put('#6b4b36', len / 2, -0.6, g + 3.45, len, 1.6, 0.1);
    for (let k = 0; k < 9; k++) put(k % 2 ? '#a9a6a0' : '#b8a99a', 5 + (k % 3) * 0.85, 2 + (k % 2) * 0.5, g + Math.floor(k / 3) * 0.32, 0.8, 0.5, 0.32);
    for (const [u, w, r, h] of [[9.4, 2.2, 1.7, 1], [11.2, 2.5, 1.8, 1.15], [13, 2.4, 1.6, 0.85]]) kit.add(LEAF, u > 12 ? '#3f86c9' : '#3478be', ...at(u, w * v), g + 0.2, r, h, r * 0.8, u); kit.add(LEAF, '#b3aa97', ...at(8, 1.5 * v), g + 0.2, 1.2, 1, 1, 3);
    along([[706.6, 1191.6], [711.8, 1194.8]], 1.5, (x, y, r, l, k) => { const h = land(x, y); kit.box(k % 2 ? '#a5a6a0' : '#989a94', x, y, h - 0.3, l + 0.02, 0.14, 2.2, r); kit.box('#7f827d', x, y, h + 1.85, l, 0.2, 0.1, r); });
    for (let k = 0; k < 4; k++) bush(kit, 707.4 + k * 1.1, 1190.3 + k * 0.7, land(708, 1191) + 0.35, 0.7, k);
  }

  // Food hall, back towards the road: a silver kitchen duct in a frame of steel posts, a no parking sign, a black and white kerb
  {
    const { len, a, at } = side([529.2, 83], [551.8, 88.9]), v = at(5, 1)[1] < at(5, -1)[1] ? 1 : -1, g = land(...at(9, 1.4 * v)), put = (c, u, w, z, l, d, h) => kit.box(c, ...at(u, w * v), z, l, d, h, a), steel = '#6b6f70';
    for (const u of [6.6, 8.6, 10.6, 12.6]) for (const w of [0.7, 2.1]) put(steel, u, w, g - 0.4, 0.13, 0.13, u === 8.6 || u === 12.6 ? 7.2 : 6.5);
    for (const z of [0.5, 1.5, 4, 5.8]) { for (const w of [0.7, 2.1]) put(steel, 9.6, w, g + z, 6.1, 0.09, 0.09); for (const u of [6.6, 8.6, 10.6, 12.6]) put(steel, u, 1.4, g + z, 0.09, 1.4, 0.09); }
    for (const [u, l] of [[3.2, 3.4], [6.9, 2.6], [15.2, 2.8], [18.6, 2.8], [21.6, 2]]) { put('#26302f', u, 0.06, g + 0.95, l, 0.14, 1.5); for (let i = -1; i < 2; i++) put('#6a5a44', u + i * l / 3.2, 0.14, g + 0.95, 0.08, 0.08, 1.5); put('#e9dfbf', u, 0.1, g + 0.75, l + 0.2, 0.24, 0.14); }
    put('#b5babb', 9.7, 1.3, g + 1.9, 1.5, 1.1, 1.1); put('#c3c8c9', 9.7, 1.3, g + 3, 1.25, 1, 1.6); kit.bar('#b9bebf', [...at(9.05, 1.3 * v), g + 4.7], [...at(10.35, 1.3 * v), g + 4.7], 1.1, null, 1.1); put('#aab0b1', 9.7, 0.2, g + 3.6, 1, 1.6, 0.9);
    kit.add(CYL, '#8a8f90', ...at(13.8, 2.6 * v), g + 1.4, 0.05, 2.9, 0.05); kit.bar('#c4322c', [...at(13.8, 2.62 * v), g + 2.75], [...at(13.8, 2.68 * v), g + 2.75], 0.6, null, 0.6); kit.bar('#2b5fa8', [...at(13.8, 2.66 * v), g + 2.75], [...at(13.8, 2.72 * v), g + 2.75], 0.42, null, 0.42);
  }

  // Nanyang Circle: a clipped hedge on a wire fence in front of the white houses, a covered drain along the kerb, bamboo
  along([[519.6, 19.5], [517.6, 13], [516.6, 4], [515.8, -6], [513, -20]], 1.1, (x, y, a, l, k) => { const h = land(x, y); kit.box(k % 3 ? '#6f8f3c' : '#7c9b44', x, y, h + 0.35, l + 0.06, 0.8, 1.15, a); kit.box('#8c8a80', x, y, h - 0.4, l + 0.04, 0.3, 0.6, a); kit.box('#4b5b43', x, y, h, 0.05, 0.9, 1.4, a); });
  for (const [x, y] of [[518.9, -0.6], [518.4, -2.6], [519.3, 1.2]]) for (let k = 0; k < 6; k++) { const w = k * 1.05, h = land(x, y); kit.bar('#8a9a4a', [x, y, h], [x + Math.cos(w) * 0.9, y + Math.sin(w) * 0.9, h + 5.4 + (k % 3) * 0.6], 0.07); kit.add(LEAF, k % 2 ? '#86a550' : '#769745', x + Math.cos(w) * 0.9, y + Math.sin(w) * 0.9, h + 5 + (k % 3) * 0.5, 0.75, 1.5, 0.75, k); }

  // Nanyang Auditorium from the road below: the grey stone column at the corner, a railing on the service road, a hedge with red leaves on its outer side
  {
    const [x, y] = [-141.4, -214], g = land(x, y); kit.box('#b9bcbd', x, y, g - 1, 1.9, 1.9, 9.6, rad(42)); for (let z = 1; z < 8.4; z += 1.05) kit.box('#8f9394', x, y, g + z, 1.94, 1.94, 0.06, rad(42));
    along([[-134.6, -219.6], [-116, -201.4]], 1.05, (p, q, a, l, k) => { const h = land(p, q); bush(kit, p, q, h + 0.4, 0.8, k); if (k % 4 === 1) kit.add(LEAF, '#a3354a', p + 0.4, q - 0.4, h + 0.95, 0.5, 0.6, 0.5, k); });
  }

  // Courts beside the Sport Hall: low blue walls round the red court, a hedge at the parking spaces
  {
    const t = rad(75.6), c = Math.cos(t), n = Math.sin(t), at = (u, v) => [761 + u * c - v * n, 313 + u * n + v * c], U = 12.6, V = 7.6, g = land(761, 313);
    for (const [p, q] of [[[-U, -V], [U, -V]], [[U, -V], [U, V]], [[-U, -V], [-U, -2]], [[-U, 2], [-U, V]], [[-U, V], [U, V]]]) { const [x0, y0] = at(...p), [x1, y1] = at(...q), l = Math.hypot(x1 - x0, y1 - y0); kit.box('#2f5aa8', (x0 + x1) / 2, (y0 + y1) / 2, g - 0.6, l + 0.16, 0.16, 1.7, Math.atan2(y1 - y0, x1 - x0)); }
    along([[749.6, 323.5], [747.4, 315], [745, 306]], 1.15, (x, y, a, l, k) => bush(kit, x + 2.2, y, land(x + 2.2, y) + 0.4, 0.8, k));
  }

  // Nanyang Drive at 62: slim palms at the wall (the yellow hatching is with the crossings in src/world.js)
  for (const [x, y, h] of [[-297.6, -9.5, 5.5], [-297, -13.6, 6], [-298.2, -4.2, 5], [-296.8, -17, 5.6]]) { const g = land(x, y); for (let k = 0; k < 5; k++) { const w = k * 1.26, u = x + Math.cos(w) * 0.8, v = y + Math.sin(w) * 0.8, t = g + h - 1.6 - (k % 3) * 0.9; kit.bar('#9a7a5a', [x + Math.cos(w) * 0.3, y + Math.sin(w) * 0.3, g], [u, v, t], 0.1); for (let i = 0; i < 7; i++) { const e = i * 0.9 + k; kit.bar(i % 2 ? '#4f8a3a' : '#3f7631', [u, v, t], [u + Math.cos(e) * 1.1, v + Math.sin(e) * 1.1, t + 0.75], 0.2, null, 0.05); kit.bar('#477f35', [u + Math.cos(e) * 1.1, v + Math.sin(e) * 1.1, t + 0.75], [u + Math.cos(e) * 1.8, v + Math.sin(e) * 1.8, t + 0.2], 0.26, null, 0.05); } } }

  // Hall 11, Block 53 at the drive: the plain pink end wall with small windows and a red foot
  {
    const { len, a, at } = side([567.1, 975.5], [567, 967.9]), b = campus.buildings.find((o) => o.name === 'Block 53'), v = at(3, 1)[0] < at(3, -1)[0] ? 1 : -1, g = land(...at(3, 2 * v));
    if (b) { kit.box('#d9b3a4', ...at(len / 2, 0.1 * v), g - 0.5, len + 0.1, 0.3, b.top - g + 0.9, a); kit.box('#b8432f', ...at(len / 2, 0.16 * v), g - 0.6, len + 0.14, 0.3, 4, a); kit.box('#efe0d6', ...at(len / 2, 0.2 * v), g + 3.4, len + 0.16, 0.3, 0.16, a);
      for (let h = g + 1.6; h < b.top - 1; h += 3.3) for (const u of [2, 3.4, 5.6]) kit.box('#2b3034', ...at(u, 0.32 * v), h, 0.75, 0.08, 0.75, a); }
  }

  // Faculty Avenue: cream sails on grey posts over the walk at N4, concrete planters on both sides of the way to N3
  {
    const pos = [], z = (x, y) => land(x, y);
    for (let k = 0; k < 4; k++) {
      const y0 = 112 + k * 9.6, y1 = y0 + 9.6, x0 = 209.8, x1 = 215.4, b = Math.max(z(213, y0), z(213, y1)) + 3.4, m = [212.6, (y0 + y1) / 2, b + 2.6], n = 6;
      const C = [[x0, y0, b], [x1, y0, b], [x1, y1, b], [x0, y1, b]];
      for (let e = 0; e < 4; e++) { const p = C[e], q = C[(e + 1) % 4], at = (i, j) => { const u = j / n, t = i / n, x = p[0] + (q[0] - p[0]) * u, y = p[1] + (q[1] - p[1]) * u, dip = Math.sin(Math.PI * u) * 0.5; return [x + (m[0] - x) * t, y + (m[1] - y) * t, (b + dip) * (1 - t * t) + m[2] * t * t]; };
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (const [a, c] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) { const v = at(i + a, j + c); pos.push(v[0], v[2], -v[1]); } }
      for (const c of C) { kit.bar('#8b9092', [c[0], c[1], z(c[0], c[1]) - 0.2], c, 0.14); kit.bar('#8b9092', c, m, 0.08); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    const s = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: '#efe6d2', side: THREE.DoubleSide })); s.castShadow = true; scene.add(s);
    railing([[207.6, 110], [207.6, 150]]);
    for (const [y, c] of [[176.4, '#b9b6ab'], [170, '#c6c3b8']]) for (let x = 201.4; x < 211; x += 2.4) { const h = z(x, y); kit.box(c, x, y, h - 0.6, 2.42, 1, 1.35); for (const o of [-0.6, 0.6]) kit.add(LEAF, '#5f7f3a', x + o, y, h + 0.95, 0.65, 0.45, 0.5, x); kit.add(LEAF, '#c0533a', x + 0.2, y + 0.15, h + 1.15, 0.6, 0.35, 0.4, x); }
    for (let y = 179; y < 190; y += 2) { const h = z(207.4, y); kit.box('#e9e8e2', 207.4, y, h - 1, 0.3, 2.02, 2.1); }
  }

  // S2 from Nanyang Link: the block stands on columns above its parking, palms on the lawn
  {
    const { a, at } = side([-45.8, -353.1], [25.5, -281.9]), b = campus.buildings.find((o) => /S2\)$/.test(o.name ?? '') && within(o.rings[0], -30, -330));
    const v = b && within(b.rings[0], ...at(20, 1.5)) ? -1 : 1, top = -13.6;
    if (b) {
      for (let u = 1; u < 28; u += 3) { const g = land(...at(u + 1.5, 0.6 * v)); kit.box('#3b3f40', ...at(u + 1.5, 0.1 * v), g - 1, 3.02, 0.2, top - g + 1, a); kit.box('#6a6e6c', ...at(u + 1.5, 0.24 * v), g - 0.4, 3.02, 0.12, 0.9, a); }
      for (let u = 1; u < 29; u += 4.5) { const g = land(...at(u, 0.6 * v)); kit.box('#d3d2cb', ...at(u, 0.5 * v), g - 1, 0.95, 0.95, top - g + 1, a); }
      kit.box('#e6e5df', ...at(14.6, 0.7 * v), top - 0.3, 29, 1.5, 1.2, a); kit.box('#dcdbd4', ...at(31, 0.3 * v), land(...at(31, v)) - 0.5, 4.4, 0.5, top - land(...at(31, v)), a);
    }
    for (const [x, y, h] of [[-30.4, -357.6, 9], [-21.4, -345.6, 9.5], [-12, -335.6, 9]]) palm(x, y, h, 1);
  }

  // Car park behind S4: thin white sunshades, a railing on the roof, a planted strip with palms, young trees
  {
    const { len, a, at } = side([149, -99], [193, -143]), b = campus.buildings.find((o) => within(o.rings[0], 170, -110) && o.top < -9), v = b && within(b.rings[0], ...at(20, 1.5)) ? -1 : 1;
    if (b) {
      for (const z of [b.top - 2.5, b.top - 5.8]) { kit.box('#f2f3f1', ...at(len / 2, 1 * v), z, len - 2, 0.35, 0.14, a); kit.box('#f2f3f1', ...at(len / 2, 1.5 * v), z - 0.25, len - 2, 0.12, 0.14, a); for (let u = 2; u < len; u += 5) kit.bar('#d9dbd9', [...at(u, 0), z + 0.5], [...at(u, 1.5 * v), z - 0.15], 0.07); }
      kit.box('#9ba0a2', ...at(len / 2, -0.3 * v), b.top + 1.4, len, 0.06, 0.06, a); kit.box('#9ba0a2', ...at(len / 2, -0.3 * v), b.top + 0.8, len, 0.05, 0.05, a); for (let u = 0; u < len; u += 2) kit.box('#9ba0a2', ...at(u, -0.3 * v), b.top, 0.06, 0.06, 1.4, a);
      for (let u = 3, k = 0; u < len - 2; u += 1.2, k++) { const p = at(u, 1.9 * v), g = land(...p); bush(kit, ...p, g + 0.4, 0.85, k); if (k % 5 === 2) kit.add(LEAF, '#a34a5a', ...at(u, 1.4 * v), g + 1.1, 0.5, 0.6, 0.5, k); }
      for (const u of [16, 19, 22]) palm(...at(u, 1.8 * v), 4.6, 1);
    }
  }

  // Hall 10 at the drop-off: steps with railings up to the open lobby, a bed of pebbles with slim red-stemmed palms
  {
    const { a, at } = side([518.9, 975.3], [515.6, 983.3]), v = at(4, 1)[0] > at(4, -1)[0] ? 1 : -1, g = land(...at(4.3, 3.6 * v)), top = -27.9, n = 9;
    for (let k = 0; k < n; k++) kit.box(k % 2 ? '#a08a80' : '#94786c', ...at(4.3, (3.3 - k * 0.36) * v), g - 0.4, 2.8, 0.38, 0.4 + (top - g) * (k + 1) / n, a);
    for (const u of [2.85, 5.75]) { kit.bar('#8d7a68', [...at(u, 3.4 * v), g + 1], [...at(u, 0.2 * v), top + 1], 0.08); for (let k = 0; k < 9; k++) kit.box('#8d7a68', ...at(u, (3.35 - k * 0.38) * v), g + (top - g) * k / 8.4, 0.04, 0.04, 1, a); }
    kit.box('#4a3b34', ...at(4.3, 0.1 * v), top, 3.2, 0.2, 2.6, a); kit.box('#d9a45c', ...at(4.9, 0.22 * v), top, 1, 0.08, 1.2, a);
    for (let k = 0; k < 26; k++) { const x = 520.2 + (k % 6) * 0.5 - (k % 4) * 0.12, y = 973.2 + Math.floor(k / 6) * 0.7; kit.add(LEAF, k % 2 ? '#8d8d88' : '#73746f', x, y, land(x, y) + 0.06, 0.3, 0.16, 0.26, k); }
    for (let k = 0; k < 7; k++) { const w = k * 0.9, x = 520.8 + Math.cos(w) * 0.5, y = 974.6 + Math.sin(w) * 0.5, h = land(x, y), t = h + 5 + (k % 3) * 0.7; kit.bar(k % 2 ? '#b0503a' : '#8aa04a', [x, y, h], [x + Math.cos(w) * 0.4, y + Math.sin(w) * 0.4, t], 0.09); for (let i = 0; i < 5; i++) { const e = i * 1.26 + k; kit.bar('#5a8f3c', [x + Math.cos(w) * 0.4, y + Math.sin(w) * 0.4, t], [x + Math.cos(e) * 1.5, y + Math.sin(e) * 1.5, t + 0.5], 0.22, null, 0.05); } }
  }

  // Nanyang Terrace, Block 16: a bicycle shelter with a tiled roof on a brick yard, a hedge in front of the block, climbing plants on the end wall
  {
    const x = 647, y = 88.6, a = rad(117), h = Math.max(land(x, y), land(648.6, 85.4)), c = Math.cos(a), n = Math.sin(a), at = (u, w) => [x + u * c - w * n, y + u * n + w * c];
    for (const u of [-3.7, 0, 3.7]) for (const w of [-1.2, 1.2]) { const p = at(u, w); kit.box('#5a4036', ...p, land(...p) - 0.2, 0.18, 0.18, h + 2.5 - land(...p), a); }
    for (const w of [-1, 1]) for (let i = 0; i < 4; i++) kit.box(i % 2 ? '#b5533c' : '#a84a36', ...at(0, w * (0.25 + i * 0.47)), h + 3.15 - i * 0.22, 8.6, 0.5, 0.16, a);
    for (let k = 0; k < 9; k++) { const u = -3.2 + k * 0.8, p = at(u, 0), g = land(...p); for (const w of [-0.5, 0.5]) { const q = at(u, w), r = 0.33; for (let i = 0; i < 8; i++) { const t0 = i * Math.PI / 4, t1 = t0 + Math.PI / 4; kit.bar('#26282a', [...at(u, w + Math.cos(t0) * r), g + 0.36 + Math.sin(t0) * r], [...at(u, w + Math.cos(t1) * r), g + 0.36 + Math.sin(t1) * r], 0.04); } } kit.bar(['#c4463a', '#3a6fa8', '#d9a92e', '#4a4d50'][k % 4], [...at(u, -0.5), g + 0.4], [...at(u, 0.35), g + 0.85], 0.05); kit.bar('#3a3d40', [...at(u, 0.5), g + 0.36], [...at(u, 0.38), g + 1], 0.05); }
    along([[643.6, 88.2], [612, 110]], 1.1, (p, q, r, l, k) => { const g = land(p, q); kit.box(k % 3 ? '#55793a' : '#628642', p, q, g - 0.2, l + 0.05, 0.9, 1.5, r); });
    const e = side([644.6, 82.5], [591.6, 119.3]), b = campus.buildings.find((o) => o.name === 'Block 16'), s = b && within(b.rings[0], ...e.at(3, 1)) ? -1 : 1;
    if (b) for (let k = 0; k < 40; k++) { const p = e.at(1.6 + (k % 4) * 0.85, 0.15 * s), g = land(...p); kit.add(LEAF, k % 2 ? '#4f7d38' : '#5f8f42', ...p, g + 0.6 + Math.floor(k / 4) * (b.top - g - 1.4) / 10, 0.62, 0.62, 0.2, k); }
  }

  // Nanyang Meadows, south end of the curved block: a violet stair shaft, its green door under a small tiled roof, green windows and open parking bays
  {
    const { len, a, at } = side([858.3, 696.5], [871.4, 707.3]), b = campus.buildings.find((o) => within(o.rings[0], 866, 708)), v = b && within(b.rings[0], ...at(len / 2, 1.5)) ? -1 : 1, u = 10, g = land(...at(u, 1.5 * v));
    if (b) {
      kit.box('#8d84ba', ...at(u, 0.2 * v), g - 0.5, 2.3, 0.4, b.top - g, a); for (let h = g + 4.4; h < b.top - 1.5; h += 1.65) kit.box('#5b5648', ...at(u - 0.6, 0.42 * v), h, 0.8, 0.06, 0.75, a);
      kit.box('#8d84ba', ...at(u, 0.8 * v), g - 0.3, 2.2, 1.2, 2.8, a); kit.box('#2f6b52', ...at(u, 1.42 * v), g, 1.1, 0.06, 2.1, a); for (let i = 0; i < 4; i++) kit.box(i % 2 ? '#b8583f' : '#a94d38', ...at(u, (0.55 + i * 0.42) * v), g + 3.25 - i * 0.22, 2.9, 0.46, 0.16, a);
      for (const w of [u - 2.1, u + 2.1]) { kit.box('#f3f2f0', ...at(w, 0.5 * v), g - 0.5, 0.75, 0.9, b.top - g, a); kit.box('#e0a02e', ...at(w + 0.4, 0.96 * v), g, 0.08, 0.06, 1.2, a); }
      for (let h = g + 4.6; h < b.top - 1.4; h += 3.3) for (const w of [4.6, 14]) { kit.box('#27403c', ...at(w, 0.12 * v), h, 2.8, 0.16, 1.4, a); for (const i of [-1.4, -0.47, 0.47, 1.4]) kit.box('#3f7f6a', ...at(w + i, 0.22 * v), h, 0.08, 0.06, 1.4, a); }
      kit.box('#dcdad4', ...at(4.4, 0.3 * v), g - 0.2, 2.6, 0.5, 2.9, a); kit.box('#3f7f6a', ...at(4.4, 0.58 * v), g + 1.2, 1.6, 0.06, 1.1, a); kit.box('#e8e6da', ...at(4.4, 0.62 * v), g + 1.3, 1.4, 0.04, 0.9, a);
    }
  }

  // Nanyang Meadows, the tower by the crescent: plain white walls with white window grids or dark green pairs, violet ledges in the corner
  {
    const b = campus.buildings.find((o) => o.top > -5 && within(o.rings[0], 905, 690));
    if (b) b.rings[0].forEach((p, i, r) => {
      const { len, a, at } = side(p, r[(i + 1) % r.length]); if (len < 5.6 || p[1] < 676) return;
      const v = within(b.rings[0], ...at(len / 2, 0.6)) ? -1 : 1, g = land(...at(len / 2, 1.5 * v)), grid = !(i % 2), n = len > 9 ? 2 : 1;
      kit.box('#eceeee', ...at(len / 2, 0.06 * v), g - 1, len, 0.16, b.top - g + 0.9, a);
      for (let h = g + 1.6; h < b.top - 1.6; h += 3.3) for (let k = 0; k < n; k++) {
        const u = len * (k + 0.5) / n; kit.box(grid ? '#8d9a98' : '#1f3f3c', ...at(u, 0.16 * v), h, grid ? 1.7 : 3, 0.1, 1.7, a);
        if (grid) { for (const t of [-0.85, -0.28, 0.28, 0.85]) kit.box('#f6f7f6', ...at(u + t, 0.23 * v), h, 0.08, 0.06, 1.7, a); for (const t of [0, 0.55, 1.1, 1.65]) kit.box('#f6f7f6', ...at(u, 0.23 * v), h + t, 1.78, 0.06, 0.08, a); }
        else { for (const t of [-1.5, -0.1, 0.1, 1.5]) kit.box('#eceeee', ...at(u + t, 0.23 * v), h, 0.16, 0.08, 1.7, a); kit.box('#2f6b60', ...at(u, 0.23 * v), h + 0.65, 3, 0.05, 0.06, a); if (n === 1) kit.box('#7f7cb8', ...at(u, 0.4 * v), h - 0.35, 3.2, 0.6, 0.3, a); }
      }
    });
  }

  // Between S2.1 and S2: small windows under white ledges, louvred doors, a silver duct, a red water pipe, a blue container
  {
    const w = side([-59.6, -315.2], [-53.7, -321.1]), v = w.at(4, 1)[1] < w.at(4, -1)[1] ? 1 : -1, g = land(...w.at(4, 1.2 * v));
    for (const z of [3, 7.2, 11.2]) { for (const u of [3, 5.2]) { kit.box('#23292c', ...w.at(u, 0.08 * v), g + z, 1.5, 0.12, 0.7, w.a); kit.box('#d7dad9', ...w.at(u, 0.12 * v), g + z - 0.06, 1.6, 0.14, 0.06, w.a); kit.box('#d7dad9', ...w.at(u, 0.15 * v), g + z, 0.06, 0.06, 0.7, w.a); } kit.box('#eceeec', ...w.at(4.1, 0.55 * v), g + z + 0.85, 5, 1.1, 0.14, w.a); }
    for (let u = 0.4; u < w.len; u += 0.75) kit.box('#5a5f60', ...w.at(u, 1.3 * v), g + 0.02, 0.68, 0.7, 0.06, w.a);
    const d = side([-90.2, -281], [-57.6, -313.3]), s = d.at(40, 1)[0] < d.at(40, -1)[0] ? 1 : -1, h = land(...d.at(41, 1.2 * s));
    for (const u of [36.4, 42.4]) { kit.box('#f1f2f0', ...d.at(u, 0.1 * s), h, 1.9, 0.16, 2.3, d.a); for (let z = 0.3; z < 2.2; z += 0.24) kit.box('#c9ccca', ...d.at(u, 0.2 * s), h + z, 1.7, 0.05, 0.07, d.a); kit.box('#b9bcba', ...d.at(u, 0.22 * s), h, 0.05, 0.05, 2.3, d.a); }
    kit.box('#c4322c', ...d.at(39.6, 0.35 * s), h + 0.3, 1.2, 0.5, 1, d.a); kit.bar('#b52d28', [...d.at(40.4, 0.4 * s), h], [...d.at(40.4, 0.4 * s), h + 3], 0.1); kit.bar('#b52d28', [...d.at(40.4, 0.4 * s), h + 3], [...d.at(44.4, 0.4 * s), h + 3], 0.1); kit.bar('#b4babb', [...d.at(34, 0.6 * s), h + 4], [...d.at(43.6, 0.6 * s), h + 4], 0.45); kit.bar('#b4babb', [...d.at(43.6, 0.6 * s), h + 4], [...d.at(45, 0.6 * s), h + 2.9], 0.42);
    kit.box('#2f6fa3', -50.4, -321.8, land(-50.4, -321.8) - 0.1, 2.6, 1.5, 2.4, rad(45));
  }

  // Nanyang Heights at the junction: a hedge along the road, tall palms, a lamp, air conditioners on orange ledges in the corner
  {
    along([[589.4, 599.2], [596, 595.4], [604.4, 590.6]], 1, (x, y, a, l, k) => bush(kit, x, y, land(x, y) + 0.35, 0.75, k));
    palm(591.2, 600.6, 9, 1); palm(598.6, 596.4, 9.5, 2); palm(604.6, 593.2, 9, 1);
    const b = campus.buildings.find((o) => o.top > 5 && within(o.rings[0], 612, 597)), lx = 595.2, ly = 597.4, lg = land(lx, ly); kit.box('#8f979c', lx, ly, lg, 0.12, 0.12, 4.2); kit.box('#77858f', lx, ly, lg + 4.2, 0.6, 0.6, 0.4);
    if (b) for (const [p, q] of [[[598.8, 603.1], [600.5, 606.3]], [[604.4, 605.2], [606.6, 608.3]], [[609, 602.5], [607.2, 599.3]]]) { const { len, a, at } = side(p, q), v = within(b.rings[0], ...at(len / 2, 0.5)) ? -1 : 1; for (let h = land(...at(len / 2, v)) + 1; h < b.top - 2; h += 3.3) { kit.box('#e0995f', ...at(len * 0.62, 0.35 * v), h, 1.3, 0.7, 0.45, a); kit.box('#e9ebe9', ...at(len * 0.62, 0.35 * v), h + 0.45, 0.9, 0.4, 0.65, a); kit.box('#6d7376', ...at(len * 0.62, 0.57 * v), h + 0.55, 0.5, 0.04, 0.45, a); } }
  }

  // Parking at Hall 6: an orange box on the ground is left out; the containers get doors and pale roofs
  for (const [p, q] of [[[723, 300.5], [719.5, 290]], [[707, 305.5], [723, 301]]]) { const { len, a, at } = side(p, q), b = campus.buildings.find((o) => within(o.rings[0], 714, 298)), v = b && within(b.rings[0], ...at(len / 2, 1)) ? -1 : 1; if (b) for (let u = 1.6; u < len; u += 3) { kit.box('#d5d9da', ...at(u, 0.12 * v), b.ground - 0.6, 0.12, 0.2, b.top - b.ground + 0.5, a); kit.box('#2f5f94', ...at(u + 1.4, 0.1 * v), b.ground - 0.5, 1, 0.12, 2.6, a); } }

  // One face of a building, with everything measured from it: `u` along the wall, `v` outwards, heights as they are.
  const front = (find, p, q) => {
    const b = campus.buildings.find((o) => (typeof find === 'string' ? o.name === find : within(o.rings[0], ...find))); if (!b) return null;
    const { len, a, at } = side(p, q), o = within(b.rings[0], ...at(len / 2, 0.8)) ? -1 : 1, out = (u, v) => at(u, v * o);
    return { b, len, a, at: out, foot: (u) => land(...out(u, 1.2)), wall: (c, u0, u1, z0, z1, v = 0, d = 0.2) => kit.box(c, ...out((u0 + u1) / 2, v), z0, u1 - u0, d, z1 - z0, a) };
  };
  // A low hipped roof of red tiles over four corners
  const hip = (c, z, high, over, color) => {
    const mx = (c[0][0] + c[1][0] + c[2][0] + c[3][0]) / 4, my = (c[0][1] + c[1][1] + c[2][1] + c[3][1]) / 4, e = c.map(([x, y]) => { const l = Math.hypot(x - mx, y - my); return [x + (x - mx) / l * over, y + (y - my) / l * over]; });
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], long = Math.hypot(e[0][0] - e[1][0], e[0][1] - e[1][1]) > Math.hypot(e[1][0] - e[2][0], e[1][1] - e[2][1]), [i, j] = long ? [mid(e[1], e[2]), mid(e[3], e[0])] : [mid(e[0], e[1]), mid(e[2], e[3])];
    const r1 = [mx + (i[0] - mx) * 0.4, my + (i[1] - my) * 0.4], r2 = [mx + (j[0] - mx) * 0.4, my + (j[1] - my) * 0.4], P = (p, h) => [p[0], h, -p[1]], T = [], tri = (...t) => T.push(...t.flat());
    const near = (p) => (Math.hypot(p[0] - r1[0], p[1] - r1[1]) < Math.hypot(p[0] - r2[0], p[1] - r2[1]) ? r1 : r2);
    for (let k = 0; k < 4; k++) { const p = e[k], q = e[(k + 1) % 4], s = near(p), t = near(q); tri(P(p, z), P(q, z), P(t, z + high)); if (s !== t) tri(P(p, z), P(t, z + high), P(s, z + high)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(T, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide })); m.castShadow = true; scene.add(m);
    for (let k = 0; k < 4; k++) { const p = e[k], q = e[(k + 1) % 4]; kit.bar('#e6ddcf', [p[0], p[1], z - 0.05], [q[0], q[1], z - 0.05], 0.12, null, 0.22); }
  };

  // Car Park N2.1: two open decks behind long grey parapets, creepers hanging over them, white posts, a low wall at the foot
  {
    const b = campus.buildings.find((o) => o.name === 'Car Park N2.1');
    b?.rings[0].forEach((p, i, r) => {
      const f = front('Car Park N2.1', p, r[(i + 1) % r.length]), n = Math.max(1, Math.round(f.len / 6.5)); if (f.len < 3) return;
      const T = b.top, z = Math.max(b.low, Math.min(f.foot(0.5), f.foot(f.len / 2), f.foot(f.len - 0.5)) - 0.4), g = f.foot(f.len / 2);
      f.wall('#2a2f31', 0, f.len, z, T, 0.05); f.wall('#cfd1cd', -0.2, f.len + 0.2, T - 0.9, T + 0.4, 0.45, 0.9); f.wall('#cfd1cd', -0.2, f.len + 0.2, T - 4.2, T - 2.9, 0.45, 0.9); f.wall('#dcdedb', 0, f.len, z, Math.min(g + 0.9, T - 4.6), 0.3, 0.25);
      for (let k = 0; k <= n; k++) f.wall('#d6d8d5', f.len * k / n - 0.25, f.len * k / n + 0.25, z, T - 0.9, 0.2, 0.5);
      for (let u = 0.3, k = i; u < f.len; u += 0.62, k++) for (const h of [T + 0.4, T - 2.9]) { const s = 0.3 + ((k * 7 + (h > T ? 0 : 3)) % 6) * 0.13; kit.add(LEAF, ['#6f9a45', '#8bb356', '#5f8a3c'][k % 3], ...f.at(u, 0.88), h - s * 0.8, 0.5, s, 0.32, k); if (k % 2) kit.add(LEAF, '#7ba64c', ...f.at(u, 0.5), h + 0.12, 0.65, 0.28, 0.5, k); }
    });
    for (const [x, y, h] of [[-202.6, 151, 9.5], [-202.4, 156.4, 11], [-202.6, 161.5, 10.5], [-202.4, 167.5, 9]]) {      // thin trees on the verge
      const g = land(x, y); kit.add(CYL, '#9a8a76', x, y, g + h / 2, 0.13, h, 0.13);
      for (let k = 0; k < 14; k++) { const w = k * 2.4 + x, t = 0.4 + k * 0.047, l = 1.5 - k * 0.07, q = [x + Math.cos(w) * l, y + Math.sin(w) * l, g + h * t + 0.7]; kit.bar('#9a8a76', [x, y, g + h * t], q, 0.05); kit.add(LEAF, k % 2 ? '#6f9a45' : '#86ae55', ...q, 0.95 - k * 0.03, 0.4, 0.95 - k * 0.03, k); }
    }
  }

  // Block N2 at its west corner: a white plant room with a dark door and louvres, coolers on the wall, broad steps up to the parking under the block
  {
    const f = front('Asian School of the Environment', [-226, 135.5], [-110, 135.5]);
    if (f) {
      const X = (x) => (f.at(1, 0)[0] > f.at(0, 0)[0] ? x + 226 : f.len - (x + 226)), w = (c, x0, x1, ...r) => f.wall(c, Math.min(X(x0), X(x1)), Math.max(X(x0), X(x1)), ...r), g = f.foot(X(-191)), low = f.foot(X(-186.5));
      w('#e9ebea', -197.5, -188.6, g - 0.4, g + 5.2, 0.5, 0.5); w('#2c3133', -194.6, -191.4, g, g + 2.7, 0.8, 0.12); w('#e3e6e6', -193, -191.9, g, g + 2.3, 0.9, 0.08);
      for (let z = 0; z < 7; z++) w(z % 2 ? '#c9cecf' : '#8f979a', -194.8, -191.2, g + 3 + z * 0.28, g + 3.26 + z * 0.28, 0.82, 0.14);
      for (const z of [2.3, 3.2]) { w('#eef0ef', -190.4, -189.5, g + z, g + z + 0.7, 1, 0.45); kit.add(CYL, '#5d6467', ...f.at(X(-189.95), 1.24), g + z + 0.35, 0.24, 0.05, 0.24); }
      for (let k = 0; k < 6; k++) w('#b9b9b3', -188.4, -184.6, low - 0.3, low + 0.17 * (6 - k), 0.35 + k * 0.32, 0.34);
    }
  }

  // Crescent Hall and Nanyang View, the ends towards the crescent: a tall concrete foot under the white slats
  for (const [name, p, q, up] of [['Blk 18A', [912.5, 134.7], [898.2, 134.9], 0], ['Blk 18C', [869.5, 7.5], [876.7, 19.4], 9]]) {
    const f = front(name, p, q); if (!f) continue;
    const { b, len, wall } = f, white = '#eceeec', g = f.foot(len / 2), T = b.top;
    wall('#d5d7d4', -1.2, len + 1.2, T - 0.1, T + 0.35, 0.5, 3.6); wall('#7f8890', 0.2, len - 0.2, T - 3.3, T - 0.1, 0.1); wall('#4a4d4c', 0.1, len - 0.1, T - 6.5, T - 3.6, 0.1); wall('#c9cbc7', -0.2, len + 0.2, T - 6.75, T - 6.45, 0.7, 1.5);
    const low = up ? g + up : Math.max(g + 6.5, T - 16.6);
    for (let z = T - 9.9; z > low - 1.5; z -= 3.3) { const z0 = Math.max(z, low); wall('#4d5457', 0.3, len - 0.3, z0, z + 3.1, 0.18); wall(white, 0, len, z + 2.7, z + 3.1, 1, 0.3); wall(white, 0, len, z0 - 0.1, z0 + 0.25, 1, 0.3); for (let u = 0.8; u < len - 0.4; u += 0.78) wall(white, u - 0.2, u + 0.2, z0, z + 3.1, 1.05, 0.22); }
    if (up) { wall('#b9bab5', 0, len, g - 1, low, 0.6, 1.2); for (let z = g + 3; z < low; z += 3) wall('#a5a6a1', 0, len, z, z + 0.05, 1.21, 0.04); }
    else { wall('#b9bab5', 0, len, g + 4, low, 0.6, 1.2); wall('#d9a92f', len * 0.25, len * 0.98, g + 3.7, g + 4, 1.22, 0.06); }
    for (let k = 0; k < 5; k++) bush(kit, ...f.at(1.4 + k * (len - 2.8) / 4, 0.9), T - 5.9, 0.6, k);
  }

  // Block N1, the corner at the ramp: a white plant room with two pairs of louvred doors
  {
    const x0 = 1.9, x1 = 5.4, y = 58.6, g = land(4, 56.5); kit.box('#eceeed', (x0 + x1) / 2, y, g - 0.4, x1 - x0, 2.6, 3.2, 0); kit.box('#d3d6d4', (x0 + x1) / 2, y, g + 2.8, x1 - x0 + 0.2, 2.8, 0.14, 0);
    for (const x of [2.65, 4.05]) { kit.box('#c2c7c8', x, y - 1.33, g + 0.05, 1.25, 0.06, 1.9, 0); for (let z = 0.15; z < 1.9; z += 0.16) kit.box('#dfe3e3', x, y - 1.38, g + z, 1.15, 0.05, 0.07, 0); kit.box('#8f9698', x, y - 1.4, g + 0.05, 0.05, 0.04, 1.9, 0); }
    kit.box('#4a4f52', 5, y - 1.33, g + 0.3, 0.45, 0.06, 0.45, 0); kit.add(CYL, '#c4322c', 5, y - 1.33, g + 2.1, 0.12, 0.06, 0.12);
    for (let k = 0; k < 9; k++) kit.add(LEAF, k % 2 ? '#3f7a35' : '#558f42', 3.2 + Math.cos(k * 2.3) * 0.8, y + 2.6 + Math.sin(k * 2.3) * 0.7, g + 1.6 + k * 0.45, 1.1, 0.8, 1, k);
  }

  // Nanyang Executive Centre: the low wing has a hipped red roof, the round hall a ring of blue-green glass leaning outwards
  {
    const w = campus.buildings.find((o) => o.name === 'Nanyang Executive Center, west wing'), r = campus.buildings.find((o) => o.name === 'Nanyang Executive Center, round hall');
    if (w) hip([[685.9, 628.9], [693.5, 639.6], [705.4, 636.2], [698.8, 624.6]], w.top + 1.05, 3.4, 0.9, '#a65546');
    if (r) {
      const geo = new THREE.CylinderGeometry(17.6, 15.6, 1.9, 40, 1, true, Math.PI * 0.72, Math.PI * 1.02), m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: '#9cc9c6', transparent: true, opacity: 0.6, side: THREE.DoubleSide })); m.position.set(725.2, r.top + 1.6, -644); scene.add(m);
      for (let k = 0; k <= 20; k++) { const t = Math.PI * (0.72 + 1.02 * k / 20), p = (R) => [725.2 + Math.sin(t) * R, 644 - Math.cos(t) * R]; kit.bar('#e9eceb', [...p(15.6), r.top + 0.65], [...p(17.6), r.top + 2.55], 0.1); }
    }
  }

  // Nanyang Meadows, number 96: wide dark windows in the violet wall, orange corners on the posts, white lockers, drain grates along the bricks
  {
    const f = front([880, 796], [886, 793.3], [875.6, 810.7]);
    if (f) {
      const g = f.foot(f.len / 2), at = (u) => u;
      for (const [u0, u1] of [[at(3.2), at(6.6)], [at(12), at(16)]]) { const z = f.b.ground + 4.1; f.wall('#6d5f9c', u0 - 0.15, u1 + 0.15, z - 0.15, z + 1.75, 0.22, 0.2); f.wall('#20292b', u0, u1, z, z + 1.6, 0.28, 0.2); for (let u = u0; u <= u1 + 0.01; u += (u1 - u0) / 4) f.wall('#2f6b57', u - 0.05, u + 0.05, z, z + 1.6, 0.36, 0.1); }
      for (let u = 0.8; u < f.len; u += 3.4) f.wall('#4c4d4b', u, u + 1.3, g + 0.01, g + 0.06, 1.5, 0.45);
      for (let u = 12.1; u < 14; u += 0.62) f.wall('#eef0ee', u, u + 0.56, g, g + 1.9, 0.3, 0.3);
      const map = canvasTexture(128, 96, (c) => { c.fillStyle = '#d99a2b'; c.fillRect(0, 0, 128, 96); c.fillStyle = '#fff'; c.font = '700 74px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('96', 64, 52); });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.1), new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide })), q = f.at(10.8, 1.2); m.position.set(q[0], g + 3.4, -q[1]); m.rotation.y = Math.atan2(885 - q[0], -(814 - q[1])); scene.add(m);
    }
  }

  // NIE Block 5, along its drive: an open concrete frame stands in front of the tall wall, tied to it on every floor
  {
    const f = front('BLK 5 (Physical Education)', [-483.8, 517.4], [-458.6, 422.8]);
    if (f) {
      const c = '#e9e2d2', T = f.b.top, n = 15, s = (f.len - 1) / n;
      for (let k = 0; k <= n; k++) { const u = 0.5 + k * s, g = f.foot(u); f.wall(c, u - 0.3, u + 0.3, g - 0.4, T - 0.5, 2.6, 0.6); for (let z = T - 1.2; z > g + 6; z -= 4.6) f.wall(c, u - 0.2, u + 0.2, z, z + 0.6, 1.3, 2.4); }
      for (let z = T - 1.2; z > f.foot(f.len / 2) + 6; z -= 4.6) f.wall(c, 0.2, f.len - 0.2, z, z + 0.6, 2.6, 0.45);
      const [x, y] = [-500.4, 520.6], h = land(x, y); kit.box('#f1f3f3', x, y, h, 1.3, 0.16, 2.3, rad(-40)); kit.box('#2f6fb8', x, y, h + 1.75, 1.32, 0.18, 0.4, rad(-40)); kit.box('#e07b39', x, y, h + 0.9, 1.32, 0.18, 0.25, rad(-40));      // parking sign
    }
  }

  // Hall 6 at Nanyang Green: a low white wall with a dark green face, roller shutters on the tiled house behind it, fan palms
  {
    const wall = [[627, 272.4], [626.6, 263.6]], { len, a, at } = side(...wall), v = at(1, 1)[0] < at(1, -1)[0] ? 1 : -1, g = Math.min(land(626.6, 264), land(626.8, 268), land(627, 272));
    kit.box('#f0f1ee', ...at(len / 2, 0), g - 0.4, len, 0.3, 1.9, a); kit.box('#1d3b31', ...at(len / 2, 0.17 * v), g + 0.12, len - 0.6, 0.04, 1.2, a);
    const f = front([645, 255], [632, 272], [622, 244]);
    if (f) { const z = f.foot(f.len / 2); f.wall('#eceae2', 0.1, f.len - 0.1, z - 1, f.b.top - 0.2, 0.12); for (let u = 1.2; u + 3.6 < f.len; u += 4.1) { f.wall('#c9c3b4', u, u + 3.6, z, z + 2.2, 0.24, 0.12); for (let h = 0.2; h < 2.2; h += 0.24) f.wall('#b3ad9e', u, u + 3.6, z + h, z + h + 0.04, 0.31, 0.03); } }
    for (const [x, y, k] of [[628.8, 269.2, 0], [627.4, 261.6, 1], [625.4, 256.4, 2]]) {
      const h = land(x, y), H = 6.4 + (k % 2); kit.add(CYL, '#8d7a62', x, y, h + H / 2, 0.17, H, 0.17);
      for (let i = 0; i < 15; i++) { const w = -1.35 + i * 0.193, t = 0.3 + k * 0.5, u = Math.sin(w) * 2.4, z = Math.cos(w) * 2.6; kit.bar(i % 2 ? '#5f8f42' : '#739f4d', [x, y, h + H - 0.1], [x + Math.cos(t) * u, y + Math.sin(t) * u, h + H + z], 0.32, null, 0.05); }
    }
  }

  // Hall 15: the blocks at the parking are plain cream with small brown windows; open corridors on three floors join them, a covered bridge below
  {
    const brown = (f, us, v = 0.04) => { for (let z = f.b.top - 2.5; z > f.foot(f.len / 2) + 2.6; z -= 3.3) for (const u of us) if (u < f.len - 0.8) { f.wall('#7b5a45', u - 0.75, u + 0.75, z, z + 1.35, v + 0.1, 0.1); f.wall('#33383b', u - 0.65, u + 0.65, z + 0.1, z + 1.25, v + 0.14, 0.1); f.wall('#7b5a45', u - 0.04, u + 0.04, z, z + 1.35, v + 0.18, 0.08); } };
    for (const [p, q, us] of [[[155.9, 839.4], [163.5, 829.7], [2.4, 9.6]], [[163.5, 829.7], [171.6, 835.8], [2.2]], [[172.6, 828.9], [180.6, 818.4], [3.4, 7.2, 10.8]]]) {
      const f = front('Blk 69', p, q); if (!f) continue; f.wall('#f1ebdf', 0, f.len, f.b.low, f.b.top - 0.1, -0.01, 0.2); brown(f, us);
    }
    const c = front('Blk 69', [166.9, 857.5], [185, 854.8]);
    if (c) { c.wall('#a49c8d', 0, c.len, c.b.low, c.b.top - 0.1, 0.02); for (let z = c.b.top - 3.3; z > c.b.low; z -= 3.3) { c.wall('#3d3f3f', 0, c.len, z + 2, z + 3.1, 0.06); c.wall('#f1ebdf', 0, c.len, z - 0.2, z + 1.05, 1, 0.16); } }
    const b = campus.buildings.find((o) => o.name === 'Blk 69'), p = [171.6, 835.8], q = [176.1, 835.8], a = 0, x = (p[0] + q[0]) / 2, g = land(173.8, 834);
    if (b) for (let z = b.top - 3.3; z > g + 3; z -= 3.3) { kit.box('#e7dfce', x, 836.6, z - 0.2, 4.6, 1.8, 0.2, a); kit.box('#f1ebdf', x, 835.8, z - 0.2, 4.6, 0.16, 1.25, a); }
  }

  // Hall 14, Block 66: a second, higher roof steps up behind the first
  {
    const f = front('Blk 66', [61.5, 745], [84.6, 713.4]);
    if (f) { const T = f.b.top; kit.box('#cf8a63', ...f.at(20, -4.6), T + 0.4, 27, 5.6, 4.2, f.a); hip([f.at(6.5, -1.8), f.at(33.5, -1.8), f.at(33.5, -7.4), f.at(6.5, -7.4)], T + 4.6, 1.5, 1, '#9a5240'); }
  }

  // Hall 11, Block 53 along the drive: deep green frames with a ledge over every dark window, a red lower floor, a clipped border
  {
    const f = front('Block 53', [568.6, 975.5], [569.2, 1006.1]);
    if (f) {
      const g = f.foot(f.len / 2), T = f.b.top, n = 8, s = f.len / n, red = T - 9.1;
      f.wall('#dccdc0', 0, f.len, f.b.low, T - 0.1, 0.04, 0.2); f.wall('#b9452f', 0, f.len, f.b.low, red, 0.06, 0.2); f.wall('#2f2f2e', 0, f.len, f.b.low, Math.min(g + 0.5, red - 3), 0.09, 0.2);
      for (let z = T - 2.6; z > g + 0.4; z -= 3.3) for (let k = 0; k < n; k++) {
        const u = (k + 0.5) * s; f.wall('#1f4f42', u - 1.4, u + 1.4, z - 0.25, z + 1.85, 0.2, 0.2); f.wall('#262b2d', u - 1.2, u + 1.2, z, z + 1.45, 0.27, 0.12); f.wall('#d9cfc4', u - 1.2, u + 1.2, z - 0.05, z + 0.25, 0.3, 0.1); f.wall('#235a4b', u - 1.5, u + 1.5, z + 1.6, z + 1.85, 0.5, 0.7);
        for (const t of [-0.6, 0, 0.6]) f.wall('#4a5552', u + t - 0.03, u + t + 0.03, z, z + 1.45, 0.34, 0.05);
      }
      along([f.at(1, 1.3), f.at(f.len - 1, 1.3)], 1, (x, y, a, l, k) => { bush(kit, x, y, land(x, y) + 0.3, 0.6, k); if (k % 4 === 1) kit.add(LEAF, '#c8443a', x, y, land(x, y) + 0.8, 0.35, 0.25, 0.35, k); });
    }
  }

  // Gaia from Nanyang Avenue: white stair cores stand between the timber frames, with small grey windows; clipped hedges round the big tree at the road
  for (const [p, q, y0, y1, deep] of [[[251.4, -369.2], [247.2, -344.1], -359, -351, 0.7], [[245.5, -322.5], [244.9, -303.3], -310.4, -303.6, 0.9]]) {
    const f = front('Nanyang Business School at Wee Cho Yaw Plaza', p, q); if (!f) continue;
    const U = (y) => (y - p[1]) / (q[1] - p[1]) * f.len, u0 = Math.min(U(y0), U(y1)), u1 = Math.max(U(y0), U(y1)), T = f.b.top, g = f.foot((u0 + u1) / 2);
    f.wall('#efeeea', u0, u1, g - 1, T + 1.3, deep / 2, deep);
    for (let z = T - 1.6, k = 0; z > g + 1; z -= 2.05, k++) { const u = k % 2 ? u0 + 1.9 : u1 - 2.1; f.wall('#aeb3b4', u - 0.75, u + 0.75, z, z + 1.05, deep + 0.03, 0.06); f.wall('#c9cdcd', u - 0.7, u + 0.7, z + 0.3, z + 0.35, deep + 0.07, 0.04); }
  }
  for (const [x, w] of [[270.4, 0], [268.9, 1], [267.4, 2], [265.9, 3]]) along([[x + 1.6, -363], [x + 0.6, -352], [x, -342]], 1, (u, v, a, l, k) => { const g = land(u, v); if (Math.hypot(u - 268, v + 353) > 1.3) bush(kit, u, v, g + 0.35, 0.78, k + w); });

  // Nanyang Avenue on the hill: a steel guard rail along the drop, orange flowers in the bed on the other side
  const guard = (pts) => {
    along(pts, 2, (x, y, a, l) => { const h = land(x, y); kit.box('#8a9195', x, y, h - 0.2, 0.12, 0.14, 0.95, a); });
    along(pts, 2, (x, y, a, l) => { const c = Math.cos(a) * l / 2, d = Math.sin(a) * l / 2, p = [x - c, y - d], q = [x + c, y + d], h = land(...p), e = land(...q); for (const [z, col, t, w] of [[0.48, '#aeb5b8', 0.14, 0.1], [0.59, '#8f979b', 0.1, 0.05], [0.7, '#b9c0c3', 0.14, 0.1]]) kit.bar(col, [...p, h + z], [...q, e + z], w, null, t); });
  };
  guard([[20.3, -145.4], [25.1, -140.1], [35.2, -129.1], [43.1, -120.1]]);
  along([[8.5, -141.2], [12.6, -137], [18.6, -130.4]], 0.9, (x, y, a, l, k) => { const g = land(x, y); bush(kit, x, y, g + 0.3, 0.7, k); if (k % 2) kit.add(LEAF, k % 4 === 1 ? '#e2762f' : '#d9532f', x + 0.2, y - 0.2, g + 0.85, 0.35, 0.22, 0.35, k); });

  // 62 Nanyang Drive: pale blue metal panels over a long dark slot, a glass floor, and an open ground floor behind round columns
  {
    const f = front([-288, 0], [-292.8, 12.5], [-292.8, -22.2]);
    if (f) {
      const g = f.foot(f.len / 2 - 5), T = f.b.top, L = f.len, U = (y) => (f.at(1, 0)[1] < f.at(0, 0)[1] ? 12.5 - y : y + 22.2), panel = '#c3cedb', lines = '#9facbb';
      f.wall(panel, -0.1, L + 0.1, g + 9.1, T + 0.5, 0.3, 0.6); f.wall('#23292e', 5.4, L - 2, g + 9.6, g + 11.3, 0.62, 0.1); for (let u = 9; u < L - 3; u += 6.4) f.wall('#b4c0cd', u, u + 0.7, g + 9.6, g + 11.3, 0.66, 0.1); f.wall('#6d7a84', 5.4, L - 2, g + 10.1, g + 10.18, 0.7, 0.06);
      f.wall(panel, -0.1, L + 0.1, g + 6.5, g + 9.3, 0.4, 0.8); for (let u = 1.5; u < L; u += 1.5) f.wall(lines, u, u + 0.04, g + 6.5, g + 9.6, 0.82, 0.03); for (const z of [7.9, 9.3]) f.wall(lines, 0, L, g + z, g + z + 0.04, 0.82, 0.03);
      f.wall('#34454d', 0, L, g + 4.3, g + 6.5, 0.15, 0.2); for (let u = 0.4; u < L; u += 2.4) f.wall('#cdd5da', u, u + 0.08, g + 4.3, g + 6.5, 0.28, 0.08); for (const z of [4.85, 5.4, 5.95]) f.wall('#8fa0a8', 0, L, g + z, g + z + 0.05, 0.28, 0.06);
      f.wall('#dfe3e5', -0.1, L + 0.1, g + 3.5, g + 4.35, 0.35, 0.7); f.wall('#7f8488', 0, L, f.b.low, g + 3.5, 0.08, 0.16); f.wall('#2a3135', U(4.2), U(1.4), g, g + 2.5, 0.18, 0.1); f.wall('#2a3135', U(-0.6), U(-8.6), g + 0.4, g + 2.9, 0.18, 0.1); f.wall('#d9dcdd', U(9.4), U(5.2), g + 1.5, g + 1.8, 0.18, 0.06);
      for (const y of [10.2, 2.9, -4.3, -11.5, -18.7]) { const [x, w] = f.at(U(y), 1.1), h = land(x, w) - 0.3; kit.add(CYL, '#c7d0d9', x, w, (h + g + 6.6) / 2, 0.36, g + 6.6 - h, 0.36); }
      for (let u = 1; u < L; u += 4.2) for (const v of [-0.4, -3]) kit.bar('#eef1f2', [...f.at(u, v), T + 0.4], [...f.at(u, v), T + 2.6], 0.12); for (const v of [-0.4, -3]) kit.bar('#eef1f2', [...f.at(1, v), T + 2.6], [...f.at(L - 0.6, v), T + 2.6], 0.12);
      const s = [-299.8, 9.6], h = land(...s); kit.box('#2c3f74', ...s, h + 0.7, 2.6, 0.1, 0.6, rad(80)); for (const k of [-1.2, 1.2]) kit.box('#7d8488', s[0] + Math.cos(rad(80)) * k, s[1] + Math.sin(rad(80)) * k, h, 0.08, 0.08, 1.3, rad(80));
    }
  }

  // Research Support Building, medical school: black panels above a grey foot, a silver end, fence and shrubs along Nanyang Drive
  {
    const f = front('Research Support Building', [-333.2, -8.1], [-321.7, -50.1]), e = front('Research Support Building', [-333.2, -8.1], [-347.9, -11.9]);
    if (f) { const g = f.foot(f.len / 2), T = f.b.top; f.wall('#24282d', 0, f.len, g + 5, T + 0.4, 0.3, 0.6); for (let u = 3; u < f.len; u += 3) f.wall('#3a4047', u, u + 0.05, g + 5, T + 0.4, 0.61, 0.03); f.wall('#3a4047', 0, f.len, g + 9.6, g + 9.65, 0.61, 0.03); f.wall('#9a9d9d', 0, f.len, f.b.low, g + 5, 0.08, 0.16); for (let u = 2; u + 3 < f.len; u += 5) f.wall('#2b3033', u, u + 3, g + 0.6, g + 3.2, 0.18, 0.08); }
    if (e) { const T = e.b.top; e.wall('#aab1b6', 0, e.len, e.b.low, T + 0.4, 0.15, 0.3); for (let u = 1.6; u < e.len; u += 1.6) e.wall('#8d959b', u, u + 0.05, e.b.low, T + 0.4, 0.31, 0.03); }
    const line = [[-318.6, -10], [-315.6, -28], [-313.8, -46]];
    along(line, 2, (x, y, a, l) => { const h = land(x, y); kit.box('#c5cacb', x, y, h + 1.75, l, 0.05, 0.06, a); for (let i = 0; i < 8; i++) { const u = (i / 8 - 0.5) * l; kit.box('#c5cacb', x + Math.cos(a) * u, y + Math.sin(a) * u, h, 0.05, 0.05, 1.8, a); } });
    along(line, 1.3, (x, y, a, l, k) => { const X = x + 1.1, h = land(X, y); bush(kit, X, y, h + 0.4, 0.85, k); if (k % 4 === 0) for (let i = 0; i < 6; i++) { const w = i * 1.05 + k; kit.bar(i % 2 ? '#6f9a3f' : '#5d8a36', [X, y, h + 1.6], [X + Math.cos(w) * 1.3, y + Math.sin(w) * 1.3, h + 2.2 + (i % 3) * 0.3], 0.7, null, 0.05); } });
  }

  // Hall 4 from the lower road: asphalt up to the deck, bicycles in a row under it, a clipped island with round shrubs
  {
    const wheel = (x, y, a, z) => { for (let i = 0; i < 8; i++) { const t = i * Math.PI / 4, s = t + Math.PI / 4, P = (w) => [x + Math.cos(a) * Math.cos(w) * 0.33, y + Math.sin(a) * Math.cos(w) * 0.33, z + 0.36 + Math.sin(w) * 0.33]; kit.bar('#26282a', P(t), P(s), 0.04); } };
    for (let k = 0; k < 8; k++) { const x = 551 + k * 1.15, y = -176.2 - k * 0.15, a = rad(80), z = land(x, y); wheel(x - Math.cos(a) * 0.5, y - Math.sin(a) * 0.5, a, z); wheel(x + Math.cos(a) * 0.5, y + Math.sin(a) * 0.5, a, z); kit.bar(['#4a4d50', '#7a3fa0', '#c4463a', '#3a6fa8'][k % 4], [x - Math.cos(a) * 0.5, y - Math.sin(a) * 0.5, z + 0.4], [x + Math.cos(a) * 0.35, y + Math.sin(a) * 0.35, z + 0.85], 0.06); kit.bar('#33363a', [x + Math.cos(a) * 0.5, y + Math.sin(a) * 0.5, z + 0.4], [x + Math.cos(a) * 0.35, y + Math.sin(a) * 0.35, z + 1], 0.05); }
    for (const [x, y, r] of [[533.4, -179.6, 1.1], [530.8, -179.2, 1.2], [528.4, -178.9, 1]]) for (let i = 0; i < 5; i++) kit.add(LEAF, i % 2 ? '#4d7f35' : '#5f9240', x + Math.cos(i * 1.3) * 0.45, y + Math.sin(i * 1.3) * 0.45, land(x, y) + 0.7 + (i % 2) * 0.35, r * 0.8, 0.8, r * 0.8, i);
  }

  // Nanyang View, Block 18A at the drive: a concrete wall, an open ground floor between columns with letter boxes, a green mural; white slats in front of every floor above
  {
    const f = front('Blk 18A', [896.7, 110.9], [880.1, 100.4]), c = front('Blk 18A', [898.2, 134.9], [898.2, 114.8]);
    for (const w of [f, c]) {
      if (!w) continue; const g = w.foot(w.len / 2), T = w.b.top;
      for (let z = g + 5.2; z < T - 3; z += 3.3) { w.wall('#2f363b', 0.1, w.len - 0.1, z + 0.9, z + 2.3, 0.14, 0.2); for (let u = 1.1; u < w.len; u += 2.2) w.wall('#d6d8d5', u, u + 0.16, z + 0.8, z + 2.4, 0.26, 0.1); for (let i = 0; i < 5; i++) w.wall(i % 2 ? '#dfe0dc' : '#eceeec', 0, w.len, z - 0.9 + i * 0.36, z - 0.72 + i * 0.36, 0.75, 0.12); for (let u = 0.2; u < w.len; u += 4.6) w.wall('#c9cbc7', u, u + 0.2, z - 1, z + 2.4, 0.6, 0.35); }
    }
    if (f) {
      const g = f.foot(9), X = (u) => (f.at(1, 0)[0] < f.at(0, 0)[0] ? u : f.len - u), w = (col, u0, u1, ...r) => f.wall(col, Math.min(X(u0), X(u1)), Math.max(X(u0), X(u1)), ...r);
      w('#c4c5c0', 0, 4.4, g - 1.5, g + 4.7, 0.45, 0.9); w('#c4c5c0', 0, f.len, g + 4.1, g + 4.8, 0.35, 0.7); w('#1f2426', 4.4, 13.7, g - 1.5, g + 4.1, 0.12, 0.2); w('#c4c5c0', 9, 9.6, g - 1.5, g + 4.1, 0.4, 0.6); w('#3f8a5c', 13.7, 17.2, g - 1.5, g + 4.1, 0.4, 0.7); w('#eef2ee', 14.9, 15.9, g + 1.6, g + 1.8, 0.77, 0.04); w('#eef2ee', 14.9, 15.1, g + 1.2, g + 2.3, 0.77, 0.04); w('#eef2ee', 15.7, 15.9, g + 1.2, g + 2.3, 0.77, 0.04); w('#c4c5c0', 17.2, f.len, g - 1.5, g + 4.1, 0.35, 0.7);
      for (const u of [6, 7.9]) { w('#a3a7a8', u, u + 1.3, g, g + 1.9, 0.5, 0.5); for (let i = 1; i < 5; i++) w('#6f7577', u, u + 1.3, g + i * 0.38, g + i * 0.38 + 0.03, 0.77, 0.03); }
      for (const u of [10.5, 11.2]) w('#4a5256', u, u + 0.08, g, g + 2.8, 0.26, 0.08);
    }
    if (c) { const g = c.foot(c.len / 2); c.wall('#c4c5c0', 0.2, c.len, g - 2, g + 4.6, 0.35, 0.7); }
  }

  // Hall 1, the end of Block 1 at the parking: a plain cream gable with the number on a plate
  {
    const f = front('Blk 1', [551, 312.3], [542.1, 312.8]);
    if (f) {
      const g = f.foot(f.len / 2), T = f.b.top; f.wall('#f1ebda', -0.1, f.len + 0.1, f.b.low, T, 0.1, 0.2);
      for (let k = 0; k < 8; k++) f.wall('#f1ebda', f.len / 2 - (f.len / 2 + 0.1) * (1 - k / 8), f.len / 2 + (f.len / 2 + 0.1) * (1 - k / 8), T + k * 0.27, T + k * 0.27 + 0.28, 0.1, 0.2);
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) kit.bar('#a4513f', [...f.at(f.len / 2 + s * (f.len / 2 + 0.9), 0.4 - k * 0.5), T - 0.3], [...f.at(f.len / 2, 0.4 - k * 0.5), T + 2.3], 0.5, null, 0.16);
      const map = canvasTexture(64, 64, (c) => { c.fillStyle = '#fbfaf4'; c.fillRect(0, 0, 64, 64); c.strokeStyle = '#b9b4a4'; c.lineWidth = 3; c.strokeRect(2, 2, 60, 60); c.fillStyle = '#2b2d30'; c.font = '700 46px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('1', 32, 35); });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide })), q = f.at(f.len / 2, 0.24); m.position.set(q[0], g + 4.7, -q[1]); m.rotation.y = Math.PI; scene.add(m);
    }
  }

  // Terrace house at 9 Tan Lark Sye Walk: a white box leaning out over the ground floor under dark glass, taupe walls set back beside it
  {
    const f = front([344, -20], [346.9, -33.7], [343.1, -7.2]);
    if (f) {
      const U = (y) => (y - -33.7) / 26.5 * f.len, g = f.foot(U(-18)), T = f.b.top, w = (c, y0, y1, ...r) => f.wall(c, Math.min(U(y0), U(y1)), Math.max(U(y0), U(y1)), ...r);
      w('#a29a8d', -25.2, -10.2, g + 3.2, T - 0.2, 0.08, 0.16); w('#b3aa9b', -25.2, -10.2, g - 1, g + 3.2, 0.06, 0.12);
      w('#f0f1f0', -21.4, -14.6, g - 1, g + 3.6, 0.75, 1.5); w('#f4f5f4', -22.6, -13.4, g + 3.4, g + 5, 1.05, 2.1); w('#262c33', -22.5, -13.5, g + 5, T - 0.2, 0.95, 1.8);
      for (let y = -22.5; y < -13.4; y += 1.125) w('#4a525a', y - 0.04, y + 0.04, g + 5, T - 0.2, 1.88, 0.08); w('#4a525a', -22.5, -13.5, g + 5.8, g + 5.87, 1.88, 0.08); w('#7d4334', -23, -13, T - 0.25, T - 0.02, 1.2, 2.7); w('#f4f5f4', -18.15, -17.85, g + 5, T - 0.2, 1.9, 0.14);
      for (const [y0, y1] of [[-21, -18.3], [-17.7, -15]]) { w('#2c3237', y0, y1, g + 2.6, g + 3.35, 1.5, 0.08); for (let k = 1; k < 4; k++) w('#565e64', y0 + (y1 - y0) * k / 4 - 0.03, y0 + (y1 - y0) * k / 4 + 0.03, g + 2.6, g + 3.35, 1.56, 0.06); }
      for (const s of [[-14.4, -11.4], [-24.8, -21.7]]) { w('#a5523f', s[0], s[1], g - 0.4, g + 1.7, 0.2, 0.2); w('#a5523f', s[0] + 0.2, s[1] - 0.6, g - 0.4, g + 0.6, 0.85, 1); for (let k = 0; k < 4; k++) bush(kit, ...f.at(U(s[0] + 0.5 + k * 0.6), 0.85), g + 0.75, 0.38, k); w('#5a2f28', s[1] - 0.1, s[1] + 0.9, g - 0.2, g + 2.2, 0.2, 0.1); }
      w('#f0f1f0', -10.2, -7.1, g - 1, g + 4.2, 0.4, 0.8); w('#8a4a38', -10.6, -6.7, g + 4.2, g + 4.42, 0.7, 1.8); w('#2c3237', -9.6, -7.6, g + 1.7, g + 2.9, 0.82, 0.08);
      railing([f.at(U(-10.4), 3.2), f.at(U(-6), 3.4)], '#e6e9e9');
    }
  }

  // Nanyang Hill: a guard rail beside the pavement, with a dense thicket and a lamp behind it
  {
    const rail = [[588.4, 503.4], [596.6, 509.6], [609.6, 515], [625, 521.3]]; guard(rail);
    along(rail, 1.2, (x, y, a, l, k) => { for (let r = 0; r < 4; r++) { const o = 1.7 + r * 1.5, X = x - Math.sin(a) * o + ((k * 3 + r) % 3) * 0.3, Y = y + Math.cos(a) * o, g = land(X, Y), s = 0.9 + ((k * 5 + r * 3) % 5) * 0.16; kit.add(LEAF, ['#4c7634', '#5b883e', '#3f6a30', '#6c9447'][(k + r) % 4], X, Y, g + 0.4 + r * 0.35 + ((k + r) % 3) * 0.3, s, s * 0.9, s, k + r); } });
    const x = 594.2, y = 509.4, h = land(x, y); kit.add(CYL, '#8f9896', x, y, h + 2.4, 0.07, 4.8, 0.07); kit.add(CYL, '#9ea7a5', x, y, h + 4.9, 0.45, 0.18, 0.45); kit.add(CYL, '#e9ebe6', x, y, h + 4.78, 0.36, 0.08, 0.36);
  }

  // Nanyang Playhouse: a tall plain wall resting on broad piers, dark windows high up between them, grey-green tiles at the foot of each pier; red flowers, palms and a weather box beside the walk
  {
    const c = '#efe0c4', ring = [[-295.6, 259.4], [-286.7, 225.5], [-257, 233.3], [-265.9, 267.2]];
    ring.forEach((p, i) => {
      const f = front('Nanyang Playhouse', p, ring[(i + 1) % 4]); if (!f) return; const T = f.b.top, n = Math.round(f.len / 3.9), s = (f.len - 1.3) / n, g = f.foot(f.len / 2);
      f.wall(c, -1.1, f.len + 1.1, T - 3.9, T + 0.3, 0.55, 1.1); f.wall('#cbbd9f', 2, f.len - 2, T - 1.3, T - 1.22, 1.12, 0.05);
      for (let k = 0; k <= n; k++) { const u = 0.65 + k * s, h = f.foot(u); f.wall(c, k ? u - 0.65 : -1.1, k < n ? u + 0.65 : f.len + 1.1, h - 0.6, T - 3.8, 0.55, 1.1); f.wall('#5f7470', u - 0.68, u - 0.2, h - 0.2, h + 2.4, 0.85, 0.56); if (k < n) { f.wall('#262b2e', u + 1.15, u + s - 1.15, T - 5.9, T - 3.9, 0.06, 0.12); f.wall('#4c5356', u + s / 2 - 0.04, u + s / 2 + 0.04, T - 5.9, T - 3.9, 0.14, 0.06); f.wall('#4c5356', u + 1.15, u + s - 1.15, T - 4.95, T - 4.88, 0.14, 0.06); f.wall('#5f7470', u + 0.65, u + s - 0.65, h - 0.3, h + 0.25, 0.1, 0.2); } }
    });
    for (let k = 0; k < 90; k++) { const t = ((k * 37) % 90) / 90, w = ((k * 53) % 17) / 17 * 5, x = -293.6 - t * 9 - w - 1.2, y = 226 + t * 30, h = land(x, y); bush(kit, x, y, h + 0.35, 0.75, k); if (k % 2) kit.add(LEAF, '#c8402f', x + 0.3, y - 0.3, h + 0.95, 0.16, 0.14, 0.16, k); }
    for (const [x, y, z, k] of [[-294.6, 236.5, 5, 0], [-298, 246, 4.4, 1], [-300, 252, 4.8, 2]]) palm(x, y, z, k);
    { const x = -291.6, y = 228.6, h = land(x, y); for (const u of [-0.35, 0.35]) for (const v of [-0.3, 0.3]) kit.box('#c9cdce', x + u, y + v, h, 0.06, 0.06, 1.5); kit.box('#d9dcdc', x, y, h + 0.7, 0.55, 0.5, 0.7); kit.box('#3b444b', x, y, h + 1.5, 0.95, 0.8, 0.06); }
  }

  // Nanyang Meadows, number 96: a green door under a small tiled roof below the sign, white bays above, open parking posts with orange corners
  {
    const f = front([880, 796], [886, 793.3], [875.6, 810.7]);
    if (f) {
      const u = 9.6, g = f.foot(u); f.wall('#8d84ba', u - 1.1, u + 1.1, g - 0.3, g + 2.5, 0.6, 1.2); f.wall('#2f6b52', u - 0.85, u + 0.1, g, g + 2, 1.22, 0.06); f.wall('#3d7d63', u + 0.2, u + 0.95, g, g + 2, 1.22, 0.06); for (let i = 0; i < 4; i++) f.wall(i % 2 ? '#b8583f' : '#a94d38', u - 1.45, u + 1.45, g + 2.95 - i * 0.2, g + 3.11 - i * 0.2, 0.4 + i * 0.4, 0.46);
      kit.add(CYL, '#2f5f9f', ...f.at(u + 1.8, 1.1), g + 0.45, 0.28, 0.9, 0.28); for (const k of [-1.4, -1.8]) kit.add(CYL, '#d8b52c', ...f.at(u + k, 1.2), g + 0.55, 0.13, 1.1, 0.13);
    }
  }

  // The walk between Canteen 2 and the shops: a white ceiling with a dark edge on red brick columns, tall leafy plants in the garden beside it
  {
    const { len, a, at } = side([468.1, 296.2], [468.7, 306.6]), g = land(468.4, 301), z = g + 3.1;
    kit.box('#f0ece6', ...at(len / 2, 0), z, len + 0.6, 6.9, 0.16, a); for (const v of [-3.45, 3.45]) kit.box('#3b3a3a', ...at(len / 2, v), z - 0.12, len + 0.6, 0.14, 0.4, a); kit.box('#7b4a3c', ...at(len / 2, 0), z + 0.16, len + 0.6, 7.2, 0.14, a);
    for (const v of [-3, 3]) for (let u = 1.2; u < len; u += 2.7) { kit.box('#a4533f', ...at(u, v), g - 0.6, 0.45, 0.45, z - g + 0.6, a); for (let h = 0.3; h < 2.9; h += 0.42) kit.box('#c98a74', ...at(u, v), g + h, 0.47, 0.47, 0.03, a); }
    kit.box('#fbfbf6', ...at(len / 2, 0), z - 0.07, 1.5, 0.14, 0.07, a);
    for (let k = 0; k < 16; k++) { const x = 473.4 + (k * 7 % 16) * 0.36, y = 297.4 + (k * 5 % 16) * 0.46, h = land(x, y), t = 1.5 + (k % 4) * 0.4; kit.bar('#8c8a5e', [x, y, h], [x + 0.1, y, h + t], 0.05); for (let i = 0; i < 7; i++) { const w = i * 0.9 + k, c = ['#c9a23a', '#7f9a3c', '#c0583a', '#5f8f3f', '#8fae45'][(k + i) % 5]; kit.bar(c, [x + 0.1, y, h + t - 0.1], [x + 0.1 + Math.cos(w) * 0.42, y + Math.sin(w) * 0.42, h + t + 0.38 - (i % 3) * 0.16], 0.13, null, 0.04); } } for (let k = 0; k < 9; k++) bush(kit, 473 + (k % 3) * 0.9, 297.6 + k * 0.8, land(473, 298 + k) + 0.25, 0.5, k);
  }

  // NIE Block 7A at the courts: open corridors with cream parapets and steel rails between tall piers, a band of dark glass on top
  {
    const f = front('BLK 7A (Lab Block)', [-253.8, 451.1], [-253.8, 494.8]);
    if (f) {
      const c = '#eee3cf', g = f.b.low + 0.4, T = f.b.top, u0 = 20.4, n = 4, s = (f.len - u0) / n, L = [g + 3.3, g + 8.2, g + 13.1];
      f.wall('#cbb9a6', u0, f.len, g - 0.5, g + 17.6, 0.05, 0.1); f.wall('#2b3438', u0, f.len, g + 14.9, g + 18.8, 0.12, 0.14); f.wall(c, u0, f.len, g + 18.8, T + 0.2, 0.9, 1.8);
      for (const z of L) { f.wall(c, u0, f.len, z - 0.5, z + 0.75, 1.5, 0.2); f.wall(c, u0, f.len, z - 0.5, z - 0.3, 0.8, 1.5); for (const h of [0.95, 1.15]) f.wall('#a9adad', u0, f.len, z + h, z + h + 0.05, 1.5, 0.06); }
      for (let k = 0; k <= n; k++) f.wall(c, u0 + k * s - 0.7, u0 + k * s + 0.7, g - 1, T, 1.1, 1.9);
      for (let k = 0; k < n; k++) { const m = u0 + (k + 0.5) * s; for (const z of [g - 0.3, ...L.slice(0, 2)]) { f.wall('#8b7391', m - 1.8, m - 0.8, z, z + 2.2, 0.14, 0.08); f.wall('#30383c', m - 0.2, m + 1.9, z + 1, z + 2.2, 0.14, 0.08); } for (const w of [-1.4, 0, 1.4]) f.wall('#59646a', m + w - 0.05, m + w + 0.05, g + 14.9, g + 18.8, 0.24, 0.1); }
    }
  }
  // and the ramp up to Block 7: a white side wall, steel rails, red flowers against the building
  {
    const r = [[-275.5, 474.6], [-270, 474.6], [-263, 474.6], [-258.5, 474.6]], top = (t) => land(-276, 475) + 0.5 + t * 1.5;
    along([r[0], r[3]], 1.4, (x, y, a, l) => { const h = top((x + 275.5) / 17); kit.box('#f0e9e2', x, y + 0.9, h - 2.4, l + 0.05, 0.22, 2.55); kit.box('#77787a', x, y - 0.3, h - 0.5, l + 0.05, 2.2, 0.5); kit.box('#a9adad', x, y + 0.9, h + 0.1, 0.06, 0.06, 1); for (const z of [0.45, 0.75, 1.1]) kit.bar('#b4b8b8', [x - l / 2, y + 0.9, h + z - 0.06], [x + l / 2, y + 0.9, h + z + 0.06], 0.06); });
    for (let k = 0; k < 14; k++) { const x = -274.6 + k * 0.85, h = top((x + 275.5) / 17); bush(kit, x, 472.4, h + 0.3, 0.55, k); kit.add(LEAF, '#c4392f', x + 0.2, 472.7, h + 0.75, 0.14, 0.12, 0.14, k); }
    const h = land(-261, 473.4); kit.box('#eee3cf', -260.6, 472.4, h - 1, 1.7, 1.7, 14); kit.box('#30363c', -261.6, 473.3, h + 3.3, 1.5, 0.08, 0.8);
  }

  // Block N2, the corner by the car park: a small sign and an orange arrow on a pole at the kerb
  { const x = -178.2, y = 143.6, h = land(x, y), a = rad(-32); kit.box('#8f9596', x, y, h, 0.09, 0.09, 3, a); kit.box('#f1f3f2', x, y - 0.06, h + 2.35, 0.55, 0.05, 0.6, a); kit.box('#d9652b', x, y - 0.06, h + 2.05, 0.62, 0.06, 0.2, a); kit.box('#b9bebe', x, y - 0.06, h + 0.6, 0.75, 0.05, 0.85, a); }

  // Nanyang Crescent by the ball courts: the forest edge is one dense wall of leaves behind the path
  along([[941.6, 520], [943, 545], [943.6, 566]], 1.7, (x, y, a, l, k) => { for (let r = 0; r < 7; r++) { const X = x - r * 0.75 - ((k * 3 + r) % 3) * 0.4, Y = y + ((k * 5 + r) % 4) * 0.35, g = land(X, Y), s = 1.15 + ((k * 7 + r * 3) % 5) * 0.22; kit.add(LEAF, ['#3f6a30', '#4c7634', '#35592b', '#5b883e', '#2f5228'][(k * 2 + r) % 5], X, Y, g + 0.5 + r * 1.05 + ((k + r) % 3) * 0.4, s, s * 0.95, s, k + r); } });

  // Yunnan Garden along the expressway: a steel guard rail in the grass, low shrubs, clipped hedges and a thicket behind it
  {
    const P = (t, v) => [419.4 + t * 0.8 - v * 0.6, -388.4 + t * 0.6 + v * 0.8]; guard([P(-34, -1.9), P(-12, -1.9), P(12, -1.9), P(34, -1.9)]);
    for (let k = 0; k < 46; k++) { const p = P(-34 + k * 1.5, 0.9 + (k % 3) * 0.3), h = land(...p); bush(kit, ...p, h + 0.3, 0.6 + (k % 4) * 0.08, k); if (k % 4 === 1) { const q = P(-34 + k * 1.5, -0.8); bush(kit, ...q, land(...q) + 0.2, 0.55, k); } }
    along([P(-34, 6.5), P(34, 6.5)], 1.6, (x, y, a, l, k) => { const h = land(x, y); kit.box(k % 2 ? '#7f9f45' : '#89a84c', x, y, h - 0.3, l + 0.05, 1, 1.25, a); });
    for (let k = 0; k < 30; k++) { const t = -33 + (k * 17 % 30) * 2.2; if (Math.abs(t + 6) < 6) continue; const p = P(t, 3 + (k * 7 % 5) * 0.55), h = land(...p), r = 0.8 + (k % 4) * 0.25; kit.add(LEAF, ['#4c7634', '#3f6a30', '#5b883e'][k % 3], ...p, h + 0.6 + (k % 3) * 0.6, r, r, r, k); }
    { const p = P(-7, 3.4), h = land(...p); kit.add(CYL, '#5d5047', ...p, h + 2, 0.16, 4, 0.16); for (let k = 0; k < 9; k++) kit.add(LEAF, k % 3 ? '#4a2a3c' : '#2f5228', p[0] + Math.cos(k * 2.4) * 1.3, p[1] + Math.sin(k * 2.4) * 1.3, h + 3.4 + k * 0.6, 1.9 - k * 0.1, 1.2, 1.9 - k * 0.1, k); }
  }

  // Yunnan Garden, inside: beds of big leaves close beside the paths
  {
    const paths = campus.ground.path.map((r) => (Array.isArray(r[0][0]) ? r : [r])), on = (x, y) => paths.some((r) => within(r[0], x, y) && !r.slice(1).some((q) => within(q, x, y)));
    const near = (x, y, d) => [0, 1, 2, 3, 4, 5, 6, 7].some((k) => on(x + Math.cos(k * 0.785) * d, y + Math.sin(k * 0.785) * d)); let n = 0;
    for (let x = 332; x < 364; x += 1.15) for (let y = -412; y < -384; y += 1.15) {
      const X = x + Math.sin(x * 7 + y * 3) * 0.35, Y = y + Math.sin(x * 5 - y * 4) * 0.35; { const d = (361.2 - X) * 0.866 + (Y + 408.4) * 0.5, e = (Y + 408.4) * 0.866 - (361.2 - X) * 0.5; if (d > -1 && d < 9 && Math.abs(e) < 1.5) continue; } if (on(X, Y) || near(X, Y, 0.85) || !near(X, Y, 2.3) || campus.buildings.some((b) => Math.hypot(b.rings[0][0][0] - X, b.rings[0][0][1] - Y) < 12 && within(b.rings[0], X, Y))) continue;
      const h = land(X, Y), k = n++; if (k % 3) { bush(kit, X, Y, h + 0.3, 0.65, k); if (k % 7 === 1) kit.add(LEAF, '#c8483a', X, Y, h + 0.85, 0.2, 0.16, 0.2, k); } else for (let i = 0; i < 5; i++) { const w = i * 1.26 + k, t = 0.9 + ((k + i) % 3) * 0.3; kit.bar(['#6f9f3a', '#5c8d34', '#84ad4a'][(k + i) % 3], [X, Y, h + 0.1], [X + Math.cos(w) * 0.6, Y + Math.sin(w) * 0.6, h + t], 0.34, null, 0.05); }
    }
  }

  // North Hill at the crescent: a planted strip hides the foot of the towers
  along([[814.6, 996.6], [818.4, 987.6], [822, 979.4], [826.6, 970]], 0.95, (x, y, a, l, k) => { const h = land(x, y); bush(kit, x + ((k * 5) % 3 - 1) * 0.35, y, h + 0.35, 0.7 + (k % 3) * 0.14, k); if (k % 3 === 0) kit.add(LEAF, k % 2 ? '#4c7634' : '#5f9240', x, y, h + 1.1, 0.7, 0.8, 0.7, k); });

  for (const [i, x, y] of [[0, 814.8, 996], [1, 816.8, 991.4], [2, 818.8, 986.6], [3, 820.8, 982], [4, 823, 977.4], [5, 825.4, 972.4], [6, 809.4, 1008.6], [7, 805.4, 1005.2]]) { const h = land(x, y), H = 7 + (i % 3) * 1.6; kit.add(CYL, '#6f6254', x, y, h + H / 2, 0.11, H, 0.11); for (let k = 0; k < 8; k++) { const r = 1.35 - Math.abs(k - 3) * 0.16; kit.add(LEAF, ['#3f6a30', '#4c7634', '#35592b'][(k + i) % 3], x + Math.cos(k * 2.3 + i) * 0.55, y + Math.sin(k * 2.3 + i) * 0.55, h + 2 + k * (H - 1.4) / 7, r, 0.95, r, k + i); } }

  // Graduate Hall 1: a long bed of shrubs between the crescent and the drive, fan palms at the corner
  along([[671, 1127.4], [662, 1129.2], [652, 1133.2], [643, 1137.4]], 0.95, (x, y, a, l, k) => { for (const v of [-0.6, 0.6]) { const X = x - Math.sin(a) * v, Y = y + Math.cos(a) * v, h = land(X, Y); bush(kit, X, Y, h + 0.35, 0.72 + ((k + (v > 0)) % 3) * 0.12, k); if ((k + (v > 0)) % 5 === 0) kit.add(LEAF, '#c65a4a', X, Y, h + 0.98, 0.16, 0.14, 0.16, k); } });
  for (const [x, y] of [[673.4, 1124.6], [671, 1125.4]]) palm(x, y, 3.4, 1);

  // Hall 15: concrete steps climb the bank beside Block 68, with a low wall and a rail
  {
    const { len, a, at } = side([172.8, 814.4], [184.6, 807]), n = Math.round(len / 0.55), top = [];
    for (let k = 0; k <= n; k++) top.push(land(...at(len * k / n, 0))); for (let k = 1; k <= n; k++) top[k] = Math.max(top[k], top[k - 1]);
    for (let k = 0; k <= n; k++) { const u = len * k / n; kit.box(k % 2 ? '#a89a86' : '#b1a48f', ...at(u, 0), top[k] - 0.9, len / n + 0.02, 1.7, 1.02, a); kit.box('#bdb6a8', ...at(u, 1), top[k] - 0.9, len / n + 0.02, 0.35, 1.35, a); kit.box('#bdb6a8', ...at(u, -1), top[k] - 0.9, len / n + 0.02, 0.35, 1.35, a); if (k % 5 === 0) kit.box('#a9afb1', ...at(u, -0.95), top[k], 0.06, 0.06, 1.35, a); if (k) kit.bar('#a9afb1', [...at(u - len / n, -0.95), top[k - 1] + 1.35], [...at(u, -0.95), top[k] + 1.35], 0.06); }
    const w = side([185.8, 817], [189, 799]); for (const v of [-1.5]) along([w.at(0.5, v), w.at(w.len - 0.5, v)], 1.5, (x, y, b, l) => { const h = Math.max(land(187, 813), land(188.6, 802)) - 0.2; kit.box('#8d8b84', x, y, h - 2.2, l + 0.04, 0.18, 2.2, b); for (const z of [0.35, 0.65, 0.95]) kit.box('#a9afb1', x, y, h + z, l, 0.05, 0.05, b); });
  }

  // School of Art, Design and Media, the drop off: the ground floor steps back behind tall round columns under the glass, shrubs and a yellow sign at the drive
  {
    const L = [[262.2, 448.8], [263.6, 452.3], [266.1, 456.3], [269.1, 460.2], [274.4, 465.6], [280, 469.6]], out = (x, y, a, v) => [x - Math.sin(a) * v, y + Math.cos(a) * v], g = land(268, 463), T = g + 7.2;
    along(L, 1.6, (x, y, a, l) => { kit.box('#14191c', ...out(x, y, a, 0.12), g - 1.5, l + 0.25, 0.2, T - g + 1.5, a); kit.box('#2a3135', ...out(x, y, a, 0.9), T, l + 0.5, 1.9, 0.35, a); });
    along(L.slice(1, 5), 5.4, (x, y, a) => { const p = out(x, y, a, 1.35); kit.add(CYL, '#a8a7a2', ...p, (g - 1 + T) / 2, 0.42, T - g + 1, 0.42); }); along([L[2], L[3]], 1.25, (x, y, a, l) => { kit.box('#4c5a62', ...out(x, y, a, 0.26), g, l - 0.1, 0.06, 2.5, a); kit.box('#9aa3a6', ...out(x, y, a, 0.3), g, 0.07, 0.07, 2.5, a); });
    { const p = [261.3, 450]; kit.box('#8f979b', ...p, g - 1.5, 0.5, 0.5, T - g + 1.5, rad(60)); }
    along([[266.4, 462.6], [270.6, 467]], 0.7, (x, y, a, l, k) => { const h = land(x, y); kit.box('#b3aca0', x, y, h - 0.3, l + 0.04, 1.1, 0.55, a); bush(kit, x, y, h + 0.5, 0.45, k); if (k % 4 === 0) kit.add(LEAF, '#7d2f35', x, y, h + 0.85, 0.45, 0.45, 0.45, k); });
    const [x, y] = [271.8, 467.6], h = land(x, y), map = canvasTexture(256, 128, (c) => { c.fillStyle = '#e0a82a'; c.fillRect(0, 0, 256, 128); c.fillStyle = '#26221a'; c.font = '700 36px Arial, sans-serif'; c.textAlign = 'center'; c.fillText('LANE CHANGE', 128, 54); c.fillText('KEEP RIGHT', 128, 100); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide })); m.position.set(x, h + 1.3, -y); m.rotation.y = Math.atan2(267 - x, -(471 - y)); scene.add(m); for (const u of [-0.45, 0.45]) kit.box('#d8dad6', x + u * 0.6, y + u * 0.7, h, 0.05, 0.05, 1.1);
  }

  // NIE Block 5 above the running track: an open corridor on tall round columns with dark tiled feet, slatted screens over it and a steel rail
  {
    const f = front('BLK 5 (Physical Education)', [-354.7, 422.2], [-368.7, 422.2]);
    if (f) {
      const c = '#dcc596', X0 = -404, X1 = -354.6, y = 422.4, z = -22.6, T = z + 8.6, w = X1 - X0, mid = (X0 + X1) / 2;
      kit.box('#4c5358', mid, y + 1.9, z - 0.3, w, 4, 0.3); kit.box('#cfc2a6', mid, y + 3.85, z - 0.75, w, 0.2, 0.75); kit.box('#e9e2d2', mid, y + 1.9, T, w + 0.4, 4.6, 0.4); kit.box('#d5cbb4', mid, y + 1.2, z, w, 0.25, 1.05); kit.box('#8f887a', mid, y + 1.16, z + 1.05, w, 0.1, 4.2);
      const n = 9, s = w / n;
      for (let k = 0; k <= n; k++) { const x = X0 + k * s, g = land(x, y + 3.4); kit.add(CYL, c, x, y + 3.4, (g - 0.5 + T) / 2, 0.45, T - g + 0.5, 0.45); kit.add(CYL, '#3a4a4c', x, y + 3.4, z + 0.45, 0.48, 0.9, 0.48); if (k === n) continue;
        kit.box(c, x + s / 2, y + 3.75, z + 3.3, s - 1, 0.16, 0.18); kit.box(c, x + s / 2, y + 3.75, T - 0.3, s - 1, 0.16, 0.2); for (const u of [0.55, s / 2, s - 0.55]) kit.box(c, x + u, y + 3.75, z + 3.3, 0.14, 0.18, T - z - 3.4); for (let h = z + 3.6; h < T - 0.35; h += 0.36) kit.box('#cfb27c', x + s / 2, y + 3.72, h, s - 1.1, 0.24, 0.08);
        for (const h of [0.25, 0.5, 0.75, 1.05]) kit.box('#4a4f52', x + s / 2, y + 3.75, z + h, s - 0.9, 0.05, 0.05); for (const u of [s / 4, s / 2, s * 0.75]) kit.box('#4a4f52', x + u, y + 3.75, z, 0.06, 0.06, 1.08); }
    }
  }

  // Expressway below Gaia: a guard rail, low shrubs, a dark green fence on the bank and a clipped hedge on top
  {
    const P = (t, v) => [331.6 + t * 0.8 - v * 0.6, -457.8 + t * 0.6 + v * 0.8]; guard([P(-26, 0), P(0, 0), P(34, 0)]);
    along([P(-26, 1.8), P(34, 1.8)], 1.5, (x, y, a, l, k) => { bush(kit, x, y, land(x, y) + 0.25, 0.6 + (k % 3) * 0.12, k); if (k % 5 === 2) kit.add(LEAF, '#c86a92', x, y, land(x, y) + 0.75, 0.25, 0.2, 0.25, k); });
    along([P(-26, 4.2), P(34, 4.2)], 2.4, (x, y, a, l) => { const h = land(x, y); for (const z of [0.15, 0.75, 1.35]) kit.box('#2f5140', x, y, h + z, l, 0.05, 0.06, a); for (let u = -0.45; u < 0.5; u += 0.15) kit.box('#2f5140', x + Math.cos(a) * u * l, y + Math.sin(a) * u * l, h, 0.05, 0.05, 1.45, a); });
    for (const t of [-13, 19]) { const p = P(t, 3), h = land(...p); kit.add(CYL, '#5d5047', ...p, h + 1, 0.14, 2, 0.14); for (let k = 0; k < 7; k++) kit.add(LEAF, k % 2 ? '#2f5a2a' : '#3b6b32', p[0] + Math.cos(k * 1.9) * 0.9, p[1] + Math.sin(k * 1.9) * 0.9, h + 1.9 + (k % 4) * 0.8, 1.7, 1.4, 1.7, k); }
  }

  // Bus stop below N1: a thick dark row of trees behind the shelter, a covered stair climbs the grass bank to the block above
  {
    for (let k = 0; k < 13; k++) for (const v of [0, 1]) { const y = 66.5 + k * 2.3 + v, x = -287.6 + v * 3.4 - (k > 8 ? (k - 8) * 0.7 : 0), h = land(x, y), H = 8.6 + ((k * 7 + v * 3) % 5) * 0.6; kit.add(CYL, '#54483d', x, y, h + 1.2, 0.14, 2.4, 0.14); for (let i = 0; i < 4; i++) kit.add(LEAF, ['#2c5427', '#35622c', '#284c24'][(k + i) % 3], x + Math.cos(i * 2 + k) * 0.35, y + Math.sin(i * 2 + k) * 0.35, h + 2.2 + i * (H - 2.6) / 4, 1.75 - i * 0.2, 1.7, 1.75 - i * 0.2, k + i); }
    const L = [[-294.2, 62.2], [-287.4, 62], [-281.4, 50], [-262.8, 49.4]], len = [0, 6.8, 20.2, 38.8], z0 = land(...L[0]) + 0.05, top = -12.4, up = (d) => (d < 7 ? z0 : z0 + (top - z0) * Math.min(1, (d - 7) / 24));
    for (let s = 0; s < 3; s++) {
      const p = L[s], q = L[s + 1], D = Math.hypot(q[0] - p[0], q[1] - p[1]), a = Math.atan2(q[1] - p[1], q[0] - p[0]), at = (u, v) => [p[0] + Math.cos(a) * u - Math.sin(a) * v, p[1] + Math.sin(a) * u + Math.cos(a) * v], n = Math.ceil(D / 0.45);
      for (let k = 0; k < n; k++) { const u = (k + 0.5) * D / n, h = up(len[s] + u), g = Math.min(land(...at(u, 0)), h); kit.box(k % 2 ? '#c2beb4' : '#b6b2a8', ...at(u, 0), g - 0.4, D / n + 0.02, 2.1, h - g + 0.4, a); }
      const m = Math.max(2, Math.round(D / 3.2));
      for (let k = 0; k < m; k++) {
        const u0 = k * D / m, u1 = (k + 1) * D / m, h0 = up(len[s] + u0), h1 = up(len[s] + u1), h = h0 + 2.75; kit.bar('#6d777b', [...at(u0 - 0.15, 0), h], [...at(u1 + 0.15, 0), h1 + 2.75], 2.7, null, 0.12); kit.bar('#e2e4e2', [...at(u0, 0), h - 0.1], [...at(u1, 0), h1 + 2.65], 2.4, null, 0.06);
        for (const v of [-1.1, 1.1]) { kit.box('#1f4f45', ...at(u0 + 0.2, v), h0 - 0.4, 0.13, 0.13, 3.1, a); if (s) for (const z of [0.35, 0.65, 1]) kit.bar('#8f989c', [...at(u0, v), h0 + z], [...at(u1, v), h1 + z], 0.05); }
      }
    }
    along([[-283.4, 46], [-279, 41.6]], 1.2, (x, y, a, l) => kit.box('#b9b7ae', x, y, land(x, y) - 0.2, l, 0.4, 0.45, a));                    // the drain down the bank
  }

  // Hall 4, 21 Nanyang Drive side: behind the portico a grass mound with a stair on either side, clipped shrubs along the low front, a lamp
  {
    const right = side([545.4, -173.2], [594.6, -179.8]), g = land(...right.at(3, 1.5));
    kit.box('#5f9240', ...right.at(3.4, 0.5), g - 0.5, 4.6, 0.7, 1.35, right.a); kit.box('#6fa24a', ...right.at(3.4, 0.35), g + 0.8, 4.4, 0.45, 0.4, right.a); kit.box('#d9dad6', ...right.at(3.4, 0.9), g - 0.5, 4.8, 0.12, 0.95, right.a);
    for (const [u0, n] of [[-1.4, 9], [7.2, 9]]) for (let k = 0; k < n; k++) kit.box(k % 2 ? '#a9a39a' : '#b7b1a7', ...right.at(u0, 2.2 - k * 0.24), g - 0.4, 1.7, 0.26, 0.55 + k * 0.17, right.a);
    for (const u of [-0.45, 8.15]) kit.box('#e3e4e1', ...right.at(u, 1.1), g - 0.4, 0.14, 2.3, 2, right.a);
    for (let u = 12.4, k = 0; u < 27; u += 1.05, k++) { if (k % 5 === 4) continue; const p = right.at(u, 1.5); for (let i = 0; i < 2; i++) kit.add(LEAF, (k + i) % 2 ? '#5b8f3b' : '#6da046', ...p, land(...p) + 0.45 + i * 0.4, 0.75, 0.6, 0.7, k + i); }
    const p = right.at(21, 3.4), h = land(...p); kit.box('#d7d9d8', ...p, h, 0.12, 0.12, 4.4, 0); kit.add(CYL, '#e6e8e7', ...p, h + 4.5, 0.45, 0.16, 0.45);
  }

  // Hall 12: an open corner with dark steel tables and notice boards; planted beds towards the low house, the hall's own garden with its sign on the other side
  {
    const b = campus.buildings.find((o) => o.over && within(o.rings[0], -9, 621));
    if (b) {
      const z = land(-9, 621) + 0.06, T = b.low;
      for (const [x, y, w, d] of [[-10, 621.3, 9.8, 8.6]]) { kit.box('#b98a7c', x, y, z - 0.5, w, d, 0.54, 0); for (let u = -w / 2; u <= w / 2; u += 0.7) kit.box('#a27668', x + u, y, z + 0.04, 0.03, d, 0.012, 0); for (let v = -d / 2; v <= d / 2; v += 0.7) kit.box('#a27668', x, y + v, z + 0.04, w, 0.03, 0.012, 0); }
      kit.add(CYL, '#ece4d2', -6.6, 624.6, (z + T) / 2, 0.42, T - z, 0.42); kit.add(CYL, '#ece4d2', -13.2, 617.7, (z + T) / 2, 0.36, T - z, 0.36);
      const board = (x, y, a, w, c) => { kit.box('#3a3d3f', x, y, z + 1, w + 0.12, 0.08, 1.32, rad(a)); kit.box(c, x, y, z + 1.06, w, 0.12, 1.2, rad(a)); for (let i = 0; i < 6; i++) { const u = (i % 3 - 1) * w * 0.3; kit.box(['#f4f2ea', '#dfe9ee', '#f2dcc4', '#e8f0dc'][i % 4], x + Math.cos(rad(a)) * u, y + Math.sin(rad(a)) * u, z + 1.14 + Math.floor(i / 3) * 0.56, w * 0.24, 0.15, 0.46, rad(a)); } };
      board(-14.8, 619.6, 90, 1.8, '#2c5a4c'); board(-14.8, 622, 90, 1.8, '#2f6b63'); board(-5.2, 621.4, 90, 1.7, '#d7dde0');
      for (const [x, y, a] of [[-13, 620.4, 90], [-7, 621, 90], [-10.4, 618.6, 0]]) { const A = rad(a), at = (u, v) => [x + Math.cos(A) * u - Math.sin(A) * v, y + Math.sin(A) * u + Math.cos(A) * v]; kit.box('#2b2e30', ...at(0, 0), z + 0.72, 1.8, 0.75, 0.05, A); for (const v of [-0.72, 0.72]) kit.box('#2b2e30', ...at(0, v), z + 0.43, 1.8, 0.28, 0.05, A); for (const u of [-0.65, 0.65]) { kit.box('#2b2e30', ...at(u, 0), z, 0.08, 0.08, 0.72, A); kit.box('#2b2e30', ...at(u, 0), z + 0.38, 0.05, 1.5, 0.05, A); } }
      kit.box('#b02d26', -10, 624.4, T - 0.42, 9.6, 0.1, 0.1, 0); for (const x of [-12.4, -8]) { kit.box('#f3f4f2', x, 621, T - 0.6, 1.3, 0.16, 0.08, 0); kit.box('#8d9396', x, 621, T - 0.52, 0.03, 0.03, 0.5, 0); }
      kit.box('#1f7a4a', -8.6, 625, T - 0.75, 0.6, 0.05, 0.24, 0);
      // towards the low house: a brick path between green beds, two slim palms
      kit.box('#8d8a82', -11.2, 613.2, land(-11.2, 613.2) - 0.2, 2, 8.2, 0.24, 0); for (let k = 0; k < 24; k++) { const x = (k % 2 ? -8.7 : -13.7) + (k % 5 - 2) * 0.28, y = 609.8 + Math.floor(k / 2) * 0.62; bush(kit, x, y, land(x, y) + 0.2, 0.6, k); if (k % 4 === 1) kit.add(LEAF, '#d98a3c', x, y, land(x, y) + 0.7, 0.18, 0.15, 0.18, k); }
      palm(-8, 612.6, 4.6, 1); palm(-7.3, 614.2, 5.2, 0);
      // the garden: beds behind a pale kerb, small trees, a willow, the wooden sign
      for (const [x, y, w, d] of [[-13.5, 632.6, 5.6, 5], [-6, 633.6, 6, 5.6], [1.4, 633, 5, 5], [-9.6, 639.6, 7, 4]]) {
        const h = land(x, y); kit.box('#6b5238', x, y, h - 0.3, w, d, 0.38, 0); for (const v of [-1, 1]) kit.box('#c9c6bb', x, y + v * d / 2, h - 0.3, w + 0.2, 0.18, 0.5, 0); for (const u of [-1, 1]) kit.box('#c9c6bb', x + u * w / 2, y, h - 0.3, 0.18, d, 0.5, 0);
        for (let k = 0; k < 16; k++) { const X = x + ((k * 7) % 16 / 16 - 0.47) * (w - 0.8), Y = y + ((k * 5) % 11 / 11 - 0.45) * (d - 0.8); bush(kit, X, Y, h + 0.25, 0.45 + (k % 3) * 0.14, k); }
        for (let k = 0; k < 3; k++) { const X = x + (k - 1) * w * 0.32, Y = y + (k % 2 - 0.4) * 1.8, H = 2.2 + (k % 3) * 0.6; kit.add(CYL, '#6a5a48', X, Y, h + H / 2, 0.06, H, 0.06); for (let i = 0; i < 4; i++) kit.add(LEAF, ['#6fa843', '#5b9138', '#83b454'][(k + i) % 3], X + Math.cos(i * 1.7 + k) * 0.5, Y + Math.sin(i * 1.7 + k) * 0.5, h + H + (i % 2) * 0.5, 0.75, 0.65, 0.75, i); }
      }
      { const x = -2.2, y = 638, h = land(x, y); kit.add(CYL, '#75654f', x, y, h + 1.6, 0.14, 3.2, 0.14); for (let k = 0; k < 14; k++) { const w = k * 0.449, r = 1.1 + (k % 3) * 0.35, X = x + Math.cos(w) * r, Y = y + Math.sin(w) * r; kit.add(LEAF, k % 2 ? '#8dbb58' : '#7aab4a', X, Y, h + 2.7, 0.45, 1.5, 0.45, k); } kit.add(LEAF, '#86b553', x, y, h + 4, 1.5, 0.8, 1.5, 0); }
      const map = canvasTexture(1024, 160, (c) => { c.fillStyle = '#5a4030'; c.fillRect(0, 0, 1024, 160); c.fillStyle = '#efe6d2'; c.font = '600 84px Arial, sans-serif'; c.textAlign = 'center'; c.fillText('CREative garden @ Hall 12', 512, 108); });
      const h = land(-11, 629.4); kit.box('#5a4030', -11, 629.45, h + 0.75, 3.3, 0.08, 0.56, 0); for (const u of [-1.4, 1.4]) kit.box('#5a4030', -11 + u, 629.45, h, 0.1, 0.1, 0.8, 0); const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.5), new THREE.MeshLambertMaterial({ map })); m.position.set(-11, h + 1.03, -629.39); scene.add(m);
    }
  }

  // North Hill, Block 19A: an open floor with white tiles, tall tapering columns, a dark directory; a glass pavilion and trees on the grass bank behind
  {
    const b = campus.buildings.find((o) => o.over && within(o.rings[0], 736, 958));
    if (b) {
      const T = b.low, z = Math.max(land(724, 965), land(744, 965), land(735, 953), land(728, 972)) + 0.05;
      for (let x = 722.6; x < 745; x += 1.5) for (let y = 951; y < 976; y += 1.5) if (within(b.rings[0], x, y) || !campus.buildings.some((o) => !o.over && o.name === 'Blk 19A' && within(o.rings[0], x, y))) { const h = Math.max(...[-1.4, -0.7, 0, 0.7, 1.4].flatMap((i) => [-1.4, -0.7, 0, 0.7, 1.4].map((j) => land(x + i, y + j)))) + 0.03; kit.box((Math.round(x) + Math.round(y)) % 2 ? '#dcdad4' : '#e4e2dc', x, y, h - 0.6, 1.5, 1.5, 0.64, 0); }
      for (const [x, y] of [[724, 973.6], [723.2, 964.6], [731, 963.4], [739, 963.4], [731.4, 955], [743.6, 962], [743.8, 952.8], [738.4, 955]]) if (within(b.rings[0], x, y)) { kit.box('#a9aeb0', x, y, z - 1, 0.95, 0.6, T - z + 1, 0); kit.box('#b8bcbd', x, y, T - 1.2, 1.25, 0.8, 1.2, 0); }
      kit.box('#2b3136', 739, 963.8, z + 0.5, 1.02, 0.1, 1.9, 0); for (let k = 0; k < 6; k++) kit.box('#c8d0d3', 739, 963.86, z + 0.8 + k * 0.24, 0.7, 0.04, 0.05, 0);
      for (const x of [726, 734, 741]) kit.box('#f5f5f2', x, 960, T - 0.12, 0.25, 0.25, 0.13, 0);
      const X = 728.6, Y = 944.5, g = land(X, Y); kit.add(CYL, '#9cc3c4', X, Y, g + 1.1, 1.9, 2.4, 1.9); kit.add(CYL, '#7b4a3a', X, Y, g + 0.3, 2.05, 0.7, 2.05); kit.add(CYL, '#d9d2c4', X, Y, g + 2.6, 2.9, 0.16, 2.9);
      for (const [x, y, h] of [[733.4, 944.6, 4.6], [737, 947.4, 5.2], [732.6, 939.6, 5]]) { const q = land(x, y); kit.add(CYL, '#8b7d6a', x, y, q + h / 2, 0.09, h, 0.09); for (let i = 0; i < 6; i++) kit.add(LEAF, ['#a9b845', '#8aa83e', '#c3b84a'][i % 3], x + Math.cos(i * 1.1) * 0.8, y + Math.sin(i * 1.1) * 0.8, q + h - 0.4 + (i % 3) * 0.6, 0.95, 0.75, 0.95, i); }
    }
  }

  // Car Park N2.1, the way out below N2: a no entry sign under a blue arrow, a warning about headroom, a blue parking sign
  {
    const put = (x, y, w, h, z, turn, draw) => { const g = land(x, y), map = canvasTexture(128, Math.round(128 * h / w), draw), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide })); m.position.set(x, g + z, -y); m.rotation.y = rad(turn); scene.add(m); };
    for (const [x, y, h] of [[-190.2, 143.4, 2.6], [-191.2, 144.6, 2.4], [-179.4, 134.7, 2.5]]) kit.add(CYL, '#8d9396', x + 0.06, y, land(x, y) + h / 2, 0.045, h, 0.045);
    const f = front('Asian School of the Environment', [-206, 135.6], [-131, 135.1]);
    if (f) { const g = f.foot(20), n = 11, w = (f.len - 8) / n; for (let k = 0; k <= n; k++) { const u = 8 + k * w; f.wall('#e9eae7', u - 0.45, u + 0.45, f.foot(u) - 0.6, g + 3.9, 0.7, 0.7); if (k < n) { const h = Math.min(f.foot(u), f.foot(u + w)); f.wall('#1b1f21', u, u + w, h, g + 3.4, 0.45); f.wall('#8c9092', u, u + w, h - 0.5, h + 0.16, 0.6, 0.5); f.wall(['#8e2f2c', '#c9cdd0', '#3f5f86', '#5c6166'][k % 4], u + 1.2, u + w - 1.6, h + 0.35, h + 1.05, 0.56, 0.12); f.wall('#2f383d', u + 1.8, u + w - 2.2, h + 1.05, h + 1.5, 0.56, 0.1); } } f.wall('#eceeec', 8, f.len, g + 3.4, g + 4.1, 0.75, 0.8); }
    put(-190.2, 143.4, 0.75, 0.5, 2.4, -90, (c) => { c.fillStyle = '#1f5fb4'; c.fillRect(0, 0, 128, 85); c.strokeStyle = '#fff'; c.lineWidth = 3; c.strokeRect(4, 4, 120, 77); c.fillStyle = '#fff'; c.font = '700 22px Arial, sans-serif'; c.textAlign = 'center'; c.fillText('WAY OUT', 64, 32); c.fillRect(34, 52, 70, 10); c.beginPath(); c.moveTo(18, 57); c.lineTo(42, 42); c.lineTo(42, 72); c.fill(); });
    put(-190.2, 143.4, 0.75, 0.75, 1.75, -90, (c) => { c.fillStyle = '#f3f3f0'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#c8262b'; c.beginPath(); c.arc(64, 64, 56, 0, 7); c.fill(); c.fillStyle = '#fff'; c.fillRect(24, 53, 80, 22); });
    put(-191.2, 144.6, 0.62, 0.6, 2.1, -80, (c) => { c.fillStyle = '#e9e9e4'; c.fillRect(0, 0, 128, 124); c.fillStyle = '#2a2d2f'; c.font = '700 20px Arial, sans-serif'; c.textAlign = 'center'; c.fillText('CYCLISTS', 64, 52); c.fillText('SLOW', 64, 80); });
    put(-191.2, 144.6, 0.75, 0.2, 1.66, -80, (c) => { c.fillStyle = '#e8862c'; c.fillRect(0, 0, 128, 34); c.fillStyle = '#1e1e1e'; c.fillRect(22, 14, 84, 6); });
    put(-179.4, 134.7, 0.6, 0.6, 2.2, -90, (c) => { c.fillStyle = '#1f5fb4'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#fff'; c.font = '700 90px Arial, sans-serif'; c.textAlign = 'center'; c.fillText('P', 64, 96); });
  }

  // Nanyang Heights: the island in the ring road is a playground on red and blue rubber, with palms round it
  {
    const [X, Y] = [571, 607], h = land(X, Y) + 0.12, low = Math.min(...[0, 1, 2, 3, 4, 5].map((k) => land(X + Math.cos(k * 1.05) * 7, Y + Math.sin(k * 1.05) * 7)));
    kit.add(CYL, '#c9c6bb', X, Y, (low - 0.4 + h) / 2, 7.3, h - low + 0.4, 7.3); kit.add(CYL, '#8e4238', X, Y, h + 0.02, 7, 0.06, 7); kit.add(CYL, '#3f7fb0', X + 2.6, Y - 1, h + 0.05, 3.6, 0.06, 3.6);
    const post = (x, y, z, c = '#8a2f2a') => kit.add(CYL, c, X + x, Y + y, h + z / 2, 0.08, z, 0.08);
    for (const x of [-1, 1]) for (const y of [-1, 1]) post(x - 2, y, 3.4); kit.box('#2e4f8a', X - 2, Y, h + 1.3, 2.2, 2.2, 0.1, 0); hip([[X - 3.3, Y - 1.3], [X - 0.7, Y - 1.3], [X - 0.7, Y + 1.3], [X - 3.3, Y + 1.3]], h + 3.4, 0.9, 0.3, '#8a4a34');
    kit.bar('#23272b', [X - 3, Y - 0.2, h + 1.35], [X - 5.4, Y - 1.4, h + 0.25], 0.7, null, 0.12); for (let k = 0; k < 6; k++) kit.bar('#d9b23a', [X - 0.9, Y - 0.6, h + 0.25 * k + 0.1], [X - 0.9, Y + 0.6, h + 0.25 * k + 0.1], 0.06);
    for (const [x, y] of [[2.2, -2.4], [4, -2.4], [2.2, 0], [4, 0]]) post(x, y, 2.6, '#2f6fa8'); kit.box('#d9b23a', X + 3.1, Y - 1.2, h + 2.5, 2.4, 2.8, 0.14, 0); kit.box('#c93a3a', X + 3.1, Y - 1.2, h + 0.9, 1.8, 2.4, 0.1, 0); kit.bar('#d9b23a', [X + 3.1, Y - 2.4, h + 0.95], [X + 3.1, Y - 4.6, h + 0.2], 0.6, null, 0.1);
    kit.box('#2f5f3a', X + 0.4, Y + 4.4, h + 0.42, 2.2, 0.45, 0.07, 0.2); kit.box('#2f5f3a', X + 0.4, Y + 4.7, h + 0.75, 2.2, 0.07, 0.4, 0.2); for (const u of [-0.8, 0.8]) kit.box('#26302a', X + 0.4 + u, Y + 4.5, h, 0.08, 0.4, 0.45, 0.2);
    { const x = X + 5, y = Y - 4.4; kit.box('#7d8488', x, y, h - 0.4, 0.07, 0.07, 2.2, 0); kit.box('#e2c33a', x, y, h + 1.2, 1, 0.07, 0.6, rad(60)); }
    for (let k = 0; k < 9; k++) { const w = k * 0.698 + 0.2; palm(X + Math.cos(w) * 8.6, Y + Math.sin(w) * 8.6, 6.2 + (k % 3) * 0.8, k); }
  }

  // Hall 11, Block 52: the end towards Tamarind Hall is a plain cream gable on a red foot, dark conifers on the grass beside it
  {
    const f = front('Block 52', [428.3, 994.6], [429.5, 1004.8]);
    if (f) { const g = f.foot(1); f.wall('#eadcc6', -0.05, f.len + 0.05, g + 5, f.b.top - 0.1, 0.1); f.wall('#c0452f', -0.05, f.len + 0.05, g + 0.7, g + 5, 0.12); f.wall('#5a4c48', -0.05, f.len + 0.05, f.b.low - 1, g + 0.7, 0.14); f.wall('#efe7dc', -0.05, f.len + 0.05, g + 5, g + 5.25, 0.16); }
    for (const [x, y, H] of [[423.6, 1000.6, 6.4], [425, 1006, 7]]) { const g = land(x, y); kit.add(CYL, '#4f443a', x, y, g + 0.8, 0.13, 1.8, 0.13); for (let i = 0; i < 6; i++) kit.add(LEAF, i % 2 ? '#27481f' : '#315628', x, y, g + 1.3 + i * (H - 1.4) / 6, 1.7 - i * 0.24, 1.05, 1.7 - i * 0.24, i); }
  }

  // North gate: windows and a door in the guard house, planting with slim palms, a flat steel canopy frame
  {
    const b = campus.buildings.find((o) => within(o.rings[0], 961, 1188));
    if (b) {
      const n = side([962.5, 1203], [948, 1196.5]), z = land(...n.at(8, 1)), top = b.top - 0.75;
      for (const [u, w] of [[3.4, 2.4], [7, 2.4], [10.4, 1.4]]) { kit.box('#e6e8e6', ...n.at(u, 0.08), z + 0.95, w + 0.25, 0.14, 1.75, n.a); kit.box('#2c3337', ...n.at(u, 0.12), z + 1.05, w, 0.14, 1.55, n.a); kit.box('#dfe2e1', ...n.at(u, 0.18), z + 1.75, w, 0.08, 0.08, n.a); kit.box('#dfe2e1', ...n.at(u, 0.18), z + 1.05, 0.08, 0.08, 1.55, n.a); }
      kit.box('#d9dcdb', ...n.at(12.7, 0.1), z, 1.1, 0.14, 2.4, n.a); kit.box('#2c3337', ...n.at(12.7, 0.16), z + 1.1, 0.8, 0.12, 1.1, n.a);
      for (let k = 0; k < 20; k++) { const p = n.at(1.5 + k * 0.66, 2.6 + (k % 3) * 0.8), h = land(...p); bush(kit, ...p, h + 0.25, 0.6, k); if (k % 5 === 1) kit.add(LEAF, '#b0465a', ...p, h + 0.7, 0.25, 0.2, 0.25, k); }
      for (const [u, v, h] of [[14.6, 1.6, 7.4], [15.5, 2.4, 8.2], [14.9, 2.9, 7.8]]) palm(...n.at(u, v), h, u);
    }
  }

  // Hall 3, Block 16B along the brick road: a black fence and a hedge with dark red cordylines, fan palms, the number on the wall
  {
    const L = [[25.6, 536.2], [21, 531.4], [14.8, 524.8]];
    along(L, 0.85, (x, y, a, l, k) => { const h = land(x, y), X = x - Math.cos(a + 1.57) * -0.9, Y = y - Math.sin(a + 1.57) * -0.9; bush(kit, x, y, h + 0.25, 0.55, k); for (const v of [0, 0.6]) { const px = x + Math.sin(a) * (1.3 + v), py = y - Math.cos(a) * (1.3 + v), g = land(px, py), H = 1.3 + ((k * 3 + v * 5) % 4) * 0.35; kit.box('#5a4338', px, py, g, 0.05, 0.05, H, 0); for (let i = 0; i < 9; i++) { const w = i * 2.4 + k, r = 0.22 + (i % 3) * 0.12; kit.bar(['#5e2033', '#74283c', '#4a2230'][i % 3], [px, py, g + H - 0.35 + i * 0.05], [px + Math.cos(w) * r, py + Math.sin(w) * r, g + H + 0.2 + (i % 4) * 0.12], 0.16, null, 0.03); } } });
  }

  // N1, the way into the car park under the plaza: a dark opening behind white posts, a headroom sign, a striped kerb, white meter cupboards
  {
    const f = front([-5, 40], [1.6, 8], [1.9, 65.1]);
    if (f) {
      const g = land(4, 44), U = (y) => y - 8, T = Math.min(f.b.top - 0.4, g + 4.4);
      f.wall('#171a1c', U(36), U(46), g, g + 3, 0.1); f.wall('#dfe1df', U(35.4), U(46.6), g + 3, g + 4.2, 0.35, 0.5); for (const y of [35.4, 40.8, 46.4]) f.wall('#eceeec', U(y) - 0.3, U(y) + 0.3, g - 0.3, g + 3.1, 0.45, 0.6);
      for (let k = 0; k < 14; k++) f.wall(k % 2 ? '#e2b23a' : '#24282a', U(36.3) + k * 0.68, U(36.3) + (k + 1) * 0.68, g + 2.86, g + 3, 0.42, 0.1);
      for (let k = 0; k < 14; k++) kit.box(k % 2 ? '#e2c04a' : '#f0efe9', ...f.at(U(36.3) + (k + 0.5) * 0.68, 1.1), g - 0.05, 0.68, 0.5, 0.12, f.a);
      const map = canvasTexture(128, 128, (c) => { c.clearRect(0, 0, 128, 128); c.fillStyle = '#c8262b'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); c.fillStyle = '#f5f4ef'; c.beginPath(); c.arc(64, 64, 48, 0, 7); c.fill(); c.fillStyle = '#1e1e1e'; c.font = '700 34px Arial, sans-serif'; c.textAlign = 'center'; c.fillText('2.2m', 64, 76); });
      const p = f.at(U(43.4), 0.65), m = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide })); m.position.set(p[0], g + 3.6, -p[1]); m.rotation.y = Math.PI / 2; scene.add(m);
    }
  }

  // Hall 5, the wing across the drive: a white grid with wide blue-green windows over lime strips; a flat roof on posts along the drive, red water pipes
  {
    const f = front([727, -108], [713.3, -127], [703.9, -114.5]);
    if (f) {
      const g = Math.min(f.foot(2), f.foot(f.len - 2)), n = 3, w = (f.len - 0.8) / n;
      f.wall('#eef0f0', 0, f.len, f.b.low, f.b.top - 0.1, 0.06); for (let k = 0; k <= n; k++) f.wall('#f4f6f5', 0.4 + k * w - 0.25, 0.4 + k * w + 0.25, g, f.b.top - 0.1, 0.3, 0.5);
      for (let z = g + 0.5; z + 3 < f.b.top; z += 3.6) for (let k = 0; k < n; k++) { const u = 0.4 + k * w + 0.4, v = u + w - 0.8; f.wall('#8fb51f', u, v, z, z + 0.65, 0.14); f.wall('#f4f6f5', u, v, z + 0.65, z + 0.95, 0.35, 0.6); f.wall('#3f8fae', u, v, z + 0.95, z + 2.95, 0.14); f.wall('#2f7f86', u + 0.7, v - 0.7, z + 1, z + 2.9, 0.2); for (const c of [0.36, 0.64]) f.wall('#e4e8e8', u + (v - u) * c - 0.04, u + (v - u) * c + 0.04, z + 0.95, z + 2.95, 0.26, 0.06); f.wall('#f4f6f5', u, v, z + 2.95, z + 3.6, 0.3, 0.5); }
      const r = [];for (const u of [1, 5, 9, 13]) { const p = f.at(u, 3.6), h = land(...p); r.push(h); kit.add(CYL, '#dfe2e1', ...p, h + 1.3, 0.2, 2.8, 0.2); } kit.box('#c9ccca', ...f.at(7, 3.6), Math.max(...r) + 2.6, 14.6, 2.6, 0.28, f.a); kit.box('#6a6e70', ...f.at(7, 3.6), Math.max(...r) + 2.88, 14.4, 2.4, 0.05, f.a);
      const p = f.at(f.len + 0.6, 0.9), h = land(...p); for (const u of [0, 0.5, 1]) kit.box('#c0302b', p[0] - u * 0.6, p[1] + u * 0.8, h, 0.14, 0.14, 1.9, f.a); for (const z of [0.9, 1.8]) kit.bar('#c0302b', [...p, h + z], [p[0] - 0.6, p[1] + 0.8, h + z], 0.14);
    }
  }

  // Medical school and South Spine, the way under the bridge: a brown slatted screen with a crest, white planters with palms at its foot
  {
    const f = side([93.1, -253.4], [51.4, -211.6]), o = 1, at = (u, v) => f.at(u, v * o), g = land(...at(6, 3)), z = -8.2;
    kit.box('#6b3a2a', ...at(6.6, 0.5), z, 10, 0.3, 5.4, f.a); for (let k = 0; k < 40; k++) kit.box(k % 2 ? '#7d4632' : '#5c3022', ...at(1.75 + k * 0.25, 0.7), z - 0.05, 0.12, 0.12, 5.5, f.a);
    kit.box('#b8302c', ...at(4.6, 0.82), z + 2.2, 0.6, 0.08, 0.8, f.a); for (const [u, w, h] of [[7.4, 3.6, 2.75], [7, 2.8, 2.3]]) kit.box('#e8e4dc', ...at(u, 0.82), z + h, w, 0.06, 0.2, f.a);
    for (const [v, w, h] of [[2.2, 11, 2.6], [4, 7, 1.3]]) { kit.box('#e6e7e3', ...at(6.4, v), g - 0.6, w, 1.7, h + 0.6, f.a); for (let u = 6.4 - w / 2 + 0.5, k = 0; u < 6.4 + w / 2; u += 0.9, k++) { const p = at(u, v); kit.add(LEAF, ['#5b8f3b', '#c9c53e', '#4c7a34'][k % 3], ...p, g + h + 0.35, 0.6, 0.5, 0.6, k); for (let i = 0; i < 4; i++) { const a = i * 1.57 + k; kit.bar('#5f9b43', [...p, g + h], [p[0] + Math.cos(a) * 0.9, p[1] + Math.sin(a) * 0.9, g + h + 1.3 + (k % 2) * 0.6], 0.16, null, 0.03); } } }
  }

  // Hall 3: a bridge on two levels joins the ochre tower and Block 3E over the brick road; grey steel frames in front of 3E, a doorway in the stone wall
  {
    const { len, a, at } = side([86.2, 603.6], [100.2, 602.4]), g = Math.max(...[2, 5, 8, 11].map((u) => land(...at(u, 0))));
    for (const h of [5.2, 8.7]) { kit.box('#e6decb', ...at(len / 2, 0), g + h, len, 2.6, 0.5, a); for (const v of [-1.25, 1.25]) { for (const z of [0.85, 1.15, 1.45]) kit.box('#a7adb0', ...at(len / 2, v), g + h + z, len, 0.05, 0.05, a); for (let u = 0.6; u < len; u += 1.8) kit.box('#a7adb0', ...at(u, v), g + h + 0.5, 0.06, 0.06, 1, a); } }
    kit.box('#e6decb', ...at(len / 2, 0), g + 12, len + 0.4, 3, 0.25, a); for (const u of [0.6, len - 2.6]) for (const v of [-1.05, 1.05]) kit.box('#e6decb', ...at(u, v), land(...at(u, v)) - 0.5, 0.45, 0.45, g + 12.1 - land(...at(u, v)), a);
    const f = front('Blk 3E', [93.3, 595.4], [106.1, 607.1]);
    if (f) for (let z = f.foot(6) + 3.2; z < f.b.top - 2; z += 3.3) { for (const h of [0, 1.1]) f.wall('#7f878b', 0.4, f.len - 0.4, z + h, z + h + 0.08, 1.15, 0.08); f.wall('#6f777b', 0.4, f.len - 0.4, z - 0.12, z, 0.65, 1.1); for (let u = 0.5; u < f.len; u += 0.42) f.wall('#8b9397', u, u + 0.05, z, z + 1.1, 1.15, 0.05); for (let u = 0.5; u < f.len; u += 2.4) f.wall('#7f878b', u, u + 0.1, z, z + 3.2, 1.15, 0.1); }
    const w = side([63.4, 569.8], [79.8, 588.3]), o = within(campus.buildings.find((b) => within(b.rings[0], 91, 554)).rings[0], ...w.at(20, 2.5)) ? -1 : 1, q = land(...w.at(22, 1.5 * o));
    kit.box('#e7e2d6', ...w.at(22, 0.35 * o), q - 0.2, 2.5, 0.5, 3, w.a); kit.box('#2a2724', ...w.at(22, 0.5 * o), q, 1.7, 0.4, 2.45, w.a);
    const e = side([84.9, 585.9], [93.3, 595.4]), m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1), new THREE.MeshBasicMaterial({ transparent: true, map: canvasTexture(192, 128, (c) => { c.clearRect(0, 0, 192, 128); c.fillStyle = '#b06a2a'; c.font = '700 96px Arial, sans-serif'; c.textAlign = 'center'; c.fillText('3E', 96, 98); }) })), p = e.at(e.len - 1.4, -0.25); m.position.set(p[0], land(...p) + 6.4, -p[1]); m.rotation.y = e.a + Math.PI; scene.add(m);
  }

  // Graduate Hall 2, the corner between the wings: an open floor on square columns with a pale beige floor, a planted balcony, cooling units on ledges
  {
    const b = campus.buildings.find((o) => o.over && within(o.rings[0], 505, 1105));
    if (b) {
      const T = b.low;
      for (let x = 499.5; x < 531; x += 1.5) for (let y = 1096.8; y < 1118; y += 1.5) if (!campus.buildings.some((o) => !o.over && o.name === 'Graduate Hall 2' && within(o.rings[0], x, y))) { const h = Math.max(...[-1.2, -0.6, 0, 0.6, 1.2].flatMap((i) => [-1.2, -0.6, 0, 0.6, 1.2].map((j) => land(x + i, y + j)))) + 0.03; kit.box('#cfc8b8', x, y, h - 0.6, 1.5, 1.5, 0.64, 0); }
      for (const [x, y] of [[500, 1110.8], [506.5, 1110.8], [513, 1110.6], [500, 1099.4], [506.5, 1099.4], [513, 1099.4], [517.6, 1104.5], [523.5, 1104.5], [529.5, 1104.5], [517.6, 1112.4], [523.5, 1112.4], [529.5, 1112.4]]) { const g = land(x, y); kit.box('#b9b9c2', x, y, g - 1, 0.75, 0.75, T - g + 1, 0); }
      for (let u = 0; u < 9; u++) bush(kit, 517.5 + u * 1.3, 1117.4, T + 0.95, 0.55, u); kit.box('#c4c4cc', 522.6, 1117.5, T, 12, 1.3, 0.95, 0);
      for (let k = 0; k < 4; k++) { kit.box('#b9b9c2', 508, 1112.6, T + 2 + k * 3.3, 1.5, 0.9, 0.12, 0); kit.box('#eceeee', 508, 1112.6, T + 2.12 + k * 3.3, 0.95, 0.45, 0.8, 0); kit.add(CYL, '#3c4245', 508.15, 1112.84, T + 2.52 + k * 3.3, 0.28, 0.06, 0.28); }
      for (const x of [503, 510, 520, 527]) kit.box('#f6f6f2', x, 1105, T - 0.1, 1.2, 0.16, 0.1, 0);
    }
  }

  // NIE Block 7 at the court: the first floor hangs over the ramp, a slatted ceiling below it, a railing above, a small sign on the corner pier
  {
    const f = front('BLK 7 (Science)', [-289.6, 471.1], [-261.2, 471.3]);
    if (f) {
      const g = Math.max(f.foot(2), f.foot(12)), z = g + 4.2; f.wall('#e8d3b8', 0, 24, z, z + 1.1, 3.2, 0.25); f.wall('#c9b69c', 0, 24, z, z + 0.2, 1.6, 3.2); for (let v = 0.3; v < 3; v += 0.3) f.wall('#b3a18a', 0.1, 23.9, z - 0.04, z, v, 0.08);
      for (const h of [1.4, 1.75, 2.1]) f.wall('#6d767a', 0, 24, z + h, z + h + 0.05, 3.2, 0.05); for (let u = 0.3; u < 24; u += 1.7) f.wall('#6d767a', u, u + 0.06, z + 1.1, z + 2.15, 3.2, 0.06); f.wall('#e8d3b8', 0, 24, z + 4.1, z + 4.5, 1.7, 3.3);
      for (const u of [0.5, 12, 23.5]) f.wall('#dcc6aa', u - 0.45, u + 0.45, f.foot(u) - 1, z, 0.55, 0.9); f.wall('#4d6350', 1.1, 2.1, g + 2.1, g + 2.8, 0.16, 0.12);
    }
  }

  // Yunnan Garden: a few steps with steel rails on both sides lead down to the slab path, an information board at the top
  {
    const a = rad(150), at = (u, v) => [361.2 + Math.cos(a) * u - Math.sin(a) * v, -408.4 + Math.sin(a) * u + Math.cos(a) * v];
    for (let k = 0; k < 4; k++) kit.box(k % 2 ? '#a59f93' : '#b2ac9f', ...at(k * 0.45, 0), land(...at(k * 0.45, 0)) - 0.2, 0.46, 2, 0.26 + (3 - k) * 0.1, a);
    for (let k = 0; k < 5; k++) { const p = at(2.6 + k * 1.25, 0); kit.box('#b9b2a4', ...p, land(...p) - 0.1, 1.15, 1.5, 0.15, a); kit.box('#8f887b', ...p, land(...p) - 0.1, 0.8, 1, 0.16, a); }
    for (const v of [-1.15, 1.15]) { const h = land(...at(0, v)); for (const z of [0.55, 1]) { kit.bar('#8d9698', [...at(-0.6, v), h + z + 0.3], [...at(1.9, v), h + z], 0.06); kit.bar('#8d9698', [...at(1.9, v), h + z], [...at(3, v), h + z], 0.06); } for (const [u, z] of [[-0.6, 1.3], [0.7, 1.15], [1.9, 1], [3, 1]]) kit.box('#8d9698', ...at(u, v), h, 0.06, 0.06, z, a); }
    const p = at(-0.4, 2.3), h = land(...p); for (const u of [-0.4, 0.4]) kit.box('#6d7376', p[0] + u, p[1], h, 0.06, 0.06, 0.9, 0); kit.bar('#d9d2bd', [p[0], p[1] - 0.3, h + 0.85], [p[0], p[1] + 0.3, h + 1.15], 1.1, null, 0.05);
  }

  // Canteen 2 walk: yellow notice boards in dark frames along the shop side
  {
    const { len, a, at } = side([468.1, 296.2], [468.7, 306.6]), g = land(468.4, 301);
    for (let k = 0; k < 4; k++) { const u = 1.9 + k * 2.3; kit.box('#4a3a30', ...at(u, -3.1), g + 0.95, 1.75, 0.1, 1.35, a); kit.box('#e2b32e', ...at(u, -3.04), g + 1.03, 1.6, 0.1, 1.2, a); for (let i = 0; i < 4; i++) kit.box(['#f5efe0', '#e8ddc6', '#dfe6ea'][i % 3], ...at(u - 0.4 + (i % 2) * 0.8, -3), g + 1.12 + Math.floor(i / 2) * 0.55, 0.55, 0.08, 0.45, a); }
  }

  // SIMTech car park: three white cabins with grey doors at the far end of the bays
  {
    const a = rad(62); for (let k = 0; k < 3; k++) { const x = 151.4 + Math.cos(a - Math.PI / 2) * k * 2.7, y = 381.5 + Math.sin(a - Math.PI / 2) * k * 2.7; if (campus.buildings.some((b) => within(b.rings[0], x, y))) continue; const g = land(x, y); kit.box('#eef0ee', x, y, g - 0.4, 2.4, 2.6, 3, a); kit.box('#d5d9d8', x, y, g + 2.6, 2.6, 2.8, 0.15, a); const q = [x - Math.cos(a) * 1.22, y - Math.sin(a) * 1.22]; kit.box('#9aa1a4', ...q, g, 0.08, 1.1, 2, a); kit.box('#c23a34', q[0], q[1], g + 2.1, 0.08, 0.35, 0.25, a); }
  }
}
