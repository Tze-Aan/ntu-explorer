// Small things seen on street photos, each at its own spot: stair towers, garden walls, railings,
// steel stairs, planters. Drawn by hand. Numbers are metres on the map: x east, y north.
import * as THREE from '../vendor/three.module.min.js';

const RAIL = '#8f989c', WHITE = '#eceeed';

export function details(campus, { scene, kit, bush, canvasTexture, CYL }) {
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

  // SIMTech Valley Block: round stair towers with bands of dark louvres, two red discs on the wall above each
  for (const [x, y, face] of [[146.6, 346.8, 210], [160.6, 371.4, 210], [174.6, 397, 210]]) {
    const foot = land(x, y), top = -5.6, a = rad(face), out = [Math.cos(a), Math.sin(a)];
    kit.add(CYL, '#d3d8dc', x, y, (foot + top) / 2 - 0.2, 4.1, top - foot + 0.4, 4.1); kit.add(CYL, '#b9bfc4', x, y, top, 4.3, 0.3, 4.3);
    for (let h = top - 3.4; h > foot + 1.2; h -= 4.3) { kit.add(CYL, '#2f363c', x, y, h, 4.18, 2.3, 4.18); for (let k = -4; k <= 4; k++) kit.add(CYL, '#59626a', x, y, h + k * 0.25, 4.23, 0.06, 4.23); }
    const b = [x - out[0] * 3, y - out[1] * 3]; kit.box('#d9dde0', ...b, top - 0.4, 3.6, 8, 4.4, a);
    for (const v of [-1.9, 1.9]) kit.bar('#a2322d', [b[0] + out[0] * 1.8 - out[1] * v, b[1] + out[1] * 1.8 + out[0] * v, top + 2.4], [b[0] + out[0] * 2 - out[1] * v, b[1] + out[1] * 2 + out[0] * v, top + 2.4], 1.3, null, 1.3);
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
}
