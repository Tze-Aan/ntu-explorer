// Small things seen on street photos, each at its own spot: stair towers, garden walls, railings,
// steel stairs, planters. Drawn by hand. Numbers are metres on the map: x east, y north.
import * as THREE from '../vendor/three.module.min.js';

const RAIL = '#8f989c', WHITE = '#eceeed';

export function details(campus, { scene, kit, bush, canvasTexture }) {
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
  // A square stair tower against a block: plain sides, a few small windows, a little roof edge.
  const tower = ({ at: [x, y], turn, wide, deep, low, top, color, base, rows = 2, cols = 2 }) => {
    const a = rad(turn), put = (u, v) => [x + Math.cos(a) * u - Math.sin(a) * v, y + Math.sin(a) * u + Math.cos(a) * v];
    kit.box(color, x, y, low, wide, deep, top - low, a); kit.box('#d8cec4', x, y, top, wide + 0.3, deep + 0.3, 0.25, a);
    if (base) kit.box(base, x, y, low, wide + 0.08, deep + 0.08, (top - low) * 0.42, a);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) for (const s of [-1, 1]) kit.box('#4a5053', ...put((c - (cols - 1) / 2) * 1.5, s * (deep / 2 + 0.02)), top - 1.7 - r * 1.5, 0.6, 0.08, 0.6, a);
  };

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

  // Patterned stair walls on the grey flats of Tan Lark Sye Walk
  for (const [x, y, deg] of [[331.4, 40, -76], [335.3, 24, -76], [339.2, 8, -76], [338.5, 64.4, -149.2], [353.5, 73.4, -149.2]]) {
    const a = rad(deg), out = [Math.sin(a) * -1, Math.cos(a)], h = land(x + out[0], y + out[1]), at = (u, v) => [x + Math.cos(a) * u + out[0] * v, y + Math.sin(a) * u + out[1] * v];
    kit.box('#6d7c86', ...at(0, 0.1), h, 2.5, 0.24, 9.4, a); kit.box('#4a3b35', ...at(0, 0.24), h, 1.2, 0.06, 2.2, a); kit.box('#8c5b4b', ...at(0, 1), h - 0.1, 2.6, 1.6, 0.2, a);
    for (let r = 0; r < 17; r++) for (let c = 0; c < 5; c++) kit.box('#eef0ef', ...at((c - 2) * 0.46 + ((r % 2) - 0.5) * 0.12, 0.26), h + 2.7 + r * 0.38, 0.27, 0.08, 0.27, a);
  }
}
