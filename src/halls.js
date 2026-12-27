// The halls of residence: how each one is painted, its name board, entrance porch and link
// bridges. Drawn by eye after the photos on NTU's housing pages and Street View.
// Where the boards, porches and palms stand is in data/halls.json.
// Numbers are metres on the map: x east, y north. Directions are degrees clockwise from north.
import * as THREE from '../vendor/three.module.min.js';
import { inside as within } from './facades.js';

const RED_TILE = '#a5614b', WHITE = '#f2ece1', STONE = '#4d4b4a', NAVY = '#17357f';

// Colours and wall pattern of one block. Everything is optional.
//   wall: pattern of the walls, tint: their colour, ends: colour of the narrow sides without windows,
//   bands: colour of the strip between the storeys, gallery: balcony walls round the yard,
//   open: direction of a long side that is an open corridor too, panels: blocks of colour round the windows, foot: colour of the lowest part
export function hallLook(b) {
  const n = b.name ?? '', [x, y] = b.rings[0][0];
  if (/^Blk 3[A-E]$/.test(n)) return { wall: 'louvre', tint: '#fbf9f2', ends: '#dfa033' };
  if (/^Blk 16[A-E]$/.test(n)) return { wall: 'louvre', tint: '#f5f0cd', ends: /[AB]$/.test(n) ? '#dfe39c' : n === 'Blk 16E' ? '#f6f4ee' : '#f1eabc' };
  if (/^Blk 1[78][A-D]$/.test(n)) return { wall: 'crespion', tint: '#f5f5f3', foot: '#6f7876' };
  if (/^Blk (19|2[01])[A-D]?$/.test(n)) return { tint: '#d3d7dc' };        // North Hill: cool grey
  const six = { 'Blk 32': '#c9694f', 'Blk 33': '#d9a13b', 'Blk 34': '#4f9a63', 'Blk 35': '#4f7fae' }[n];   // green and red from photos; which of 33 and 35 is yellow is a guess
  if (six) return { wall: 'hall', tint: '#f0ebe2', bands: six, skirts: '#7d4436', ledge: 2 };
  if (b.style === 'hall' && x > 440 && x < 612 && y > -195 && y < -86) return { tint: '#f7f9fb', panels: b.top - b.ground > 12 ? '#3a86d6' : null };
  if (b.style === 'hall' && x > 600 && x < 770 && y > -190 && y < -58 && b.rings.length > 1) return { wall: 'limehall', tint: '#f6f8f8', gallery: '#b9cb45', foot: '#a3c653' };
  if (n === 'Blk 2') return { wall: 'oldhall', tint: '#f7f0e0', gallery: '#f7f0e0', open: 0 };      // open corridors on the side of the road
  if (n === 'Blk 4') return { wall: 'oldhall', tint: '#f7f0e0', gallery: '#f7f0e0', open: 85 };     // and on the side of the drive
  if (/^Block 1[2-8]$/.test(n) || /^Blk ([1-9]|1[01])$/.test(n)) return { wall: 'oldhall', tint: '#f7f0e0', gallery: '#eed9c0' };
  if (/^Blk 5[78]$/.test(n) && b.top - b.ground < 8) return { tint: '#f3f1ea' };                  // the low houses at their ends are plain white
  if (/^Blk (5[7-9]|60)$/.test(n)) return { panels: '#bcd86c', gallery: '#efe8da', ends: '#d5e59a' };
  if (n === 'Blk 64') return { wall: 'small', gallery: '#efe8da', shut: (p, q) => Math.max(p[0], q[0]) < 45 && Math.min(p[1], q[1]) > 693 };       // no blue here, and a plain wall at the road
  if (/^Blk 6[1-4]$/.test(n)) return { wall: 'small', panels: n === 'Blk 61' ? '#4a90dc' : '#7fb1e0', gallery: '#efe8da', ends: n === 'Blk 61' ? '#f4efe6' : null };
  if (/^Blk 6[56]A?$/.test(n)) return { wall: 'small', panels: '#edb158', gallery: '#efe8da' };
  if (/^Blk (6[7-9]|7[0-4])$/.test(n)) return { wall: 'small', panels: '#8a4263', gallery: '#efe8da' };
  return {};
}

export function halls(campus, t) {
  const { scene, kit, lambert, canvasTexture, CYL, LEAF, hip } = t;
  const rad = (d) => (d * Math.PI) / 180;
  const ground = (x, y) => campus.height(x, y);
  // Letters on a wall or a board. face: the way the reader looks at it from.
  const sign = (x, y, z, w, h, face, draw, size = [256, 256]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lambert({ map: canvasTexture(...size, draw), transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.position.set(x, z, -y); m.rotation.y = Math.PI - rad(face) ; m.userData.tree = true; scene.add(m);
  };
  const letters = (text, color, px, font = '700') => (g, w, h) => { g.fillStyle = color; g.font = `${font} ${px}px Overpass, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; text.split('\n').forEach((l, i, all) => g.fillText(l, w / 2, h / 2 + (i - (all.length - 1) / 2) * px * 1.05)); };
  const front = (x, y, face, d) => [x + Math.sin(rad(face)) * d, y + Math.cos(rad(face)) * d];
  const beside = (x, y, face, d) => [x + Math.cos(rad(face)) * d, y - Math.sin(rad(face)) * d];

  for (const [name, address, x, y, face] of campus.halls.boards) {
    const z = ground(x, y) - 0.1, a = -rad(face);
    kit.box(NAVY, ...beside(x, y, face, 0.1), z, 1.45, 0.34, 3.3, a); kit.box('#e8343f', ...beside(x, y, face, -0.72), z, 0.24, 0.36, 3.3, a);
    const draw = (g, w, h) => {
      g.fillStyle = '#ffffff'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; let v = 70;
      for (const l of name) { const big = /^\d+$/.test(l); g.font = `${big ? 700 : 600} ${big ? 104 : 44}px Overpass, Arial, sans-serif`; if (big) v += 42; g.fillText(l, 22, v, w - 34); v += big ? 40 : 50; }
      if (!address) return;
      g.fillRect(22, v - 14, w - 90, 3); g.font = '600 25px Overpass, Arial, sans-serif'; const words = address.split(' '), half = Math.ceil(words.length / 2);
      g.fillText(words.slice(0, -1).join(' '), 22, v + 22, w - 34); g.fillText(words.at(-1), 22, v + 50, w - 34);
    };
    for (const f of [face, face + 180]) sign(...front(...beside(x, y, face, 0.1), f, 0.18), z + 2, 1.35, 2.5, f, draw, [256, 474]);
  }

  // Halls 8 to 11: a porch with a tiled pyramid roof on four thick white pillars.
  for (const [no, x, y, face] of campus.halls.porches) {
    const z = Math.max(ground(x, y), campus.land(x, y)), a = -rad(face);
    for (const s of [-1, 1]) for (const d of [-1, 1]) {
      const p = beside(...front(x, y, face, d * 3), face, s * 3.6), g = campus.land(...p) - 0.2;
      kit.box(WHITE, ...p, g, 1.2, 1.2, z + 3.6 - g, a); kit.box(STONE, ...p, g, 1.34, 1.34, z + 0.9 - g, a);
    }
    for (const d of [-3, 3]) { kit.box(WHITE, ...front(x, y, face, d), z + 3, 8.4, 0.9, 1.5, a); kit.box('#2f6b58', ...front(x, y, face, d), z + 2.9, 6, 1, 0.16, a); }
    for (const s of [-3.6, 3.6]) kit.box(WHITE, ...beside(x, y, face, s), z + 3, 0.9, 6, 1.5, a);
    hip({ x, y, l: 5.2, w: 4.6, a }, z + 4.5, 2.7, RED_TILE);
    sign(...front(x, y, face, 3.48), z + 3.85, 5.2, 1.3, face, letters(`HALL OF RESIDENCE\n${no}`, '#3b3a38', 50), [512, 128]);
  }

  // Halls 12 and 13: a curved walk with a tiled roof on round posts, round the drive and over the entrance road
  const tile = lambert({ color: '#c07a5f', side: THREE.DoubleSide, map: canvasTexture(128, 128, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 128; i += 16) { g.fillStyle = 'rgba(50,20,12,.3)'; g.fillRect(i, 0, 5, 128); g.fillStyle = 'rgba(50,20,12,.16)'; g.fillRect(0, i, 128, 2); } }, true) });
  const tiledWalk = (wide, line, posts, color = WHITE) => {
    const at = (i) => line[Math.max(0, Math.min(line.length - 1, i))], high = line.map((_, i) => Math.max(...[-2, -1, 0, 1, 2].map((k) => campus.land(...at(i + k))))), top = line.map((_, i) => [-2, -1, 0, 1, 2].reduce((t, k) => t + high[Math.max(0, Math.min(line.length - 1, i + k))], 0) / 5 + 3.9);
    for (const [x, y] of posts) {
      let i = 0; line.forEach((p, k) => { if (Math.hypot(p[0] - x, p[1] - y) < Math.hypot(line[i][0] - x, line[i][1] - y)) i = k; });
      const g = campus.land(x, y) - 0.2; kit.add(CYL, color, x, y, (g + top[i]) / 2, 0.2, top[i] - g, 0.2);
    }
    const w = wide / 2 + 0.25, rise = 0.3 + wide * 0.14, pos = [], uv = [], idx = []; let run = 0;
    line.forEach(([x, y], i) => {
      const [px, py] = at(i - 1), [qx, qy] = at(i + 1), d = Math.hypot(qx - px, qy - py), nx = -(qy - py) / d, ny = (qx - px) / d, k = i * 6;
      if (i) { run += Math.hypot(x - line[i - 1][0], y - line[i - 1][1]); kit.bar(WHITE, [...line[i - 1], top[i - 1] - 0.12], [x, y, top[i] - 0.12], wide - 0.2, null, 0.34); kit.bar('#8f4f3c', [...line[i - 1], top[i - 1] + rise + 0.05], [x, y, top[i] + rise + 0.05], 0.26, null, 0.16); }
      for (const [o, h] of [[-w, -0.12], [-w, 0.06], [0, rise], [0, rise], [w, 0.06], [w, -0.12]]) { pos.push(x + nx * o, top[i] + h, -(y + ny * o)); uv.push(run / 3, o / 3); }
      if (i) for (const c of [0, 1, 3, 4]) idx.push(k + c - 6, k + c - 5, k + c, k + c, k + c - 5, k + c + 1);
    });
    for (const e of [0, line.length - 1]) idx.push(e * 6 + 1, e * 6 + 2, e * 6 + 4);          // the two open ends
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, tile); m.castShadow = m.receiveShadow = true; scene.add(m);
    return top;
  };
  tiledWalk(2.5, [[-80.2, 684.4], [-80.9, 681.6], [-82, 679], [-83.4, 676.6], [-83.6, 674.6], [-81.8, 672.6]], [[-81.3, 684], [-79.1, 684.7], [-84.6, 673.8], [-82.6, 675.4]]);
  for (const [wide, line, posts, color] of campus.halls.walks) tiledWalk(wide, line, posts, color);
  // Hall 13: the name over the way into the yard, and climbing plants on wires on the blank end wall
  {
    const x = -37.4, y = 713.6, face = 232, z = campus.land(x, y), a = -rad(face);
    kit.box(WHITE, ...front(x, y, face, 2.1), z + 3.05, 5.6, 0.25, 0.95, a); sign(...front(x, y, face, 2.28), z + 3.5, 5, 0.75, face, letters('Hall of Residence 13', '#2b6db4', 54), [560, 84]);
    hip({ x, y, l: 2.9, w: 1.9, a }, z + 4.2, 1.5, RED_TILE);
    const e = campus.buildings.find((b) => b.name === 'Blk 61' && b.rings[0].some((p) => Math.hypot(p[0] + 43, p[1] - 724) < 2));
    if (e) {
      const f = 223, at = (u, d) => beside(...front(-39.4, 720.4, f, d), f, u), g = campus.land(-39.4, 720.4);
      for (let u = -3.4; u <= 3.5; u += 0.85) kit.box('#5a6157', ...at(u, 0.35), g + 1, 0.07, 0.07, 7.4, -rad(f));
      for (const h of [2.4, 5.2, 8]) kit.box('#5a6157', ...at(0, 0.35), g + h, 7.2, 0.09, 0.09, -rad(f));
      kit.box('#6b4a3a', ...at(0, 0.8), g - 0.2, 7.2, 0.9, 0.9, -rad(f));
for (let i = 0; i < 90; i++) { const u = 3.3 - ((i * 0.83) % (3.4 - (i / 90) * 1.6)) ; kit.add(LEAF, ['#4c7a2e', '#5b8a36', '#426b2a'][i % 3], ...at(u, 0.38), g + 0.9 + (i / 90) * 7.6, 0.42, 0.42, 0.12, -rad(f)); }
      for (let u = -3.2; u <= 3.3; u += 0.9) kit.add(LEAF, '#5c8f36', ...at(u, 0.8), g + 1, 0.6, 0.5, 0.5, u);
    }
  }
  // Hall 14: a high white porch with a glass roof over the drive, dark pebble walls, and the office board
  {
    const x = 107.4, y = 830.7, a = Math.atan2(9.2, 12.1), c = Math.cos(a), s = Math.sin(a), z = Math.max(campus.height(103, 827), campus.height(112, 834)), at = (u, v) => [x + u * c - v * s, y + u * s + v * c], L = 7.6, W = 4.7;
    for (const [u, v] of [[-L, W], [L, W], [-L, -W], [L, -W], [0, W]]) { const p = at(u, v), g = campus.land(...p) - 0.3; kit.box('#f4f1ea', ...p, g, 0.75, 0.75, z + 4.6 - g, a); }
    for (const v of [-W, W]) kit.box('#f4f1ea', ...at(0, v), z + 4.55, L * 2 + 0.8, 0.6, 1.5, a);
    for (const u of [-L, L]) kit.box('#f4f1ea', ...at(u, 0), z + 4.55, 0.6, W * 2, 1.5, a);
    kit.box('#7f9aa6', x, y, z + 5.75, L * 2, W * 2, 0.08, a, { transparent: true, opacity: 0.5 });
    for (let u = -5.7; u < 6; u += 1.9) kit.box('#f4f1ea', ...at(u, 0), z + 5.7, 0.16, W * 2, 0.24, a);
    for (const v of [-1.6, 1.6]) kit.box('#f4f1ea', ...at(0, v), z + 5.7, L * 2, 0.16, 0.24, a);
    for (const u of [-1, 1]) sign(...at(u * (L + 0.36), 0), z + 5.3, 6.4, 0.7, u < 0 ? 233 : 53, letters('MAXIMUM CLEARANCE 4.5M', '#8a4a86', 42), [640, 70]);
    for (const [tall, ax, ay, bx, by] of campus.halls.walls) {
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 4)), t = Math.atan2(by - ay, bx - ax);
      for (let i = 0; i < n; i++) { const p = [ax + ((bx - ax) * (i + 0.5)) / n, ay + ((by - ay) * (i + 0.5)) / n], g = campus.land(...p); kit.box('#6d5a4d', ...p, g - 0.8, Math.hypot(bx - ax, by - ay) / n + 0.05, 0.3, tall + 0.8, t); kit.box('#7d6a5c', ...p, g + tall, Math.hypot(bx - ax, by - ay) / n + 0.05, 0.42, 0.1, t); }
    }
    const o = campus.buildings.find((b) => b.style === 'hall' && Math.hypot(b.rings[0][0][0] - 133, b.rings[0][0][1] - 862) < 14 && b.top - b.ground < 8);
    if (o) { const f = 233, p = front(123.4, 858, f, 0.12), h = campus.land(...p) + 3.1; kit.box('#2b62ad', ...p, h, 5.4, 0.12, 1.05, -rad(f)); sign(...front(...p, f, 0.1), h + 0.52, 5.2, 0.95, f, letters('ADMIN OFFICE', '#ffffff', 60), [512, 94]); }
  }
  // Hall 2: peach pillars and blue doors along the open corridors, and the supermarket across the road
  {
    const b = campus.buildings.find((o) => o.name === 'Blk 2');
    if (b) {
      const r = b.rings[0]; r.forEach((p, i) => {
        const q = r[(i + 1) % r.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]), dx = (q[0] - p[0]) / len, dy = (q[1] - p[1]) / len; if (len < 12 || -dx < 0.8) return;
        const n = Math.round(len / 4.2), a = Math.atan2(dy, dx);
        for (let k = 0; k <= n; k++) {
          const u = Math.min(len - 0.3, Math.max(0.3, (len * k) / n)), at = (w, d) => [p[0] + dx * w + dy * d, p[1] + dy * w - dx * d], g = campus.land(...at(u, 0.6));
          kit.box('#e9a878', ...at(u, 0.75), g - 0.4, 0.45, 0.7, b.top - g + 0.4, a);
          if (k < n) for (const h of [b.top - 3.25, b.top - 6.55]) if (h > g - 0.6) { if (k % 2) kit.box('#2f63b5', ...at(u + 1.5, 0.08), h, 1.1, 0.1, 2.15, a); for (const o of [0.5, 0.75, 1]) kit.bar('#3a62a8', [...at(u + 0.2, 0.9), h + o], [...at(Math.min(len, u + 4), 0.9), h + o], 0.05); }
        }
      });
    }
    for (let u = 0; u < 58; u += 1.5) if (u < 25 || u > 33) { const p = [438 + u, 267.6 + u * 0.047], g = campus.land(...p); kit.add(LEAF, u % 2 ? '#4d7d30' : '#5f9139', ...p, g + 0.25, 1.05, 0.5 + (u % 0.7) * 0.3, 0.7, u); }      // creepers on the bank along the road
    const x = 498.6, y = 289, z = campus.land(x, y); kit.box('#c22a23', x, y, z + 2.7, 0.15, 6, 0.9); sign(x + 0.12, y, z + 3.15, 5.6, 0.75, 90, letters('Prime Supermarket', '#ffffff', 60), [560, 76]);
  }

  // Hall 8: the raised walk from the blocks on the hill over the road to the common block
  {
    const [ax, ay, bx, by] = [408, 627, 437, 610], l = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax), za = Math.max(campus.land(ax, ay) + 0.4, campus.land(424, 617) + 4.6), x = (ax + bx) / 2, y = (ay + by) / 2;
    kit.box(WHITE, x, y, za, l, 3, 0.6, a); hip({ x, y, l: l / 2 + 0.6, w: 1.7, a }, za + 3.4, 1.2, RED_TILE);
    for (const s of [-1.4, 1.4]) { for (const h of [0.95, 1.3, 1.65]) kit.bar('#c9cbc9', [ax - s * Math.sin(a), ay + s * Math.cos(a), za + h], [bx - s * Math.sin(a), by + s * Math.cos(a), za + h], 0.06);
      for (const k of [0.04, 0.32, 0.68, 0.96]) { const p = [ax + (bx - ax) * k - s * Math.sin(a), ay + (by - ay) * k + s * Math.cos(a)], g = campus.land(...p) - 0.3; if (za - g > 0.6) kit.box('#b8503d', ...p, g, 0.75, 0.75, za - g, a); kit.box(WHITE, ...p, za, 0.6, 0.6, 1.9, a); kit.box('#4a3630', ...p, za + 1.9, 0.25, 0.25, 1.6, a); } }
  }
  // Halls 12 and 13: a white stair tower each over the road, on columns. One has a round top, the other a gable.
  for (const [no, x, y, color] of [[12, -28, 642.5, '#8fc043'], [13, -3.5, 667, '#2b86d0']]) {
    const z = campus.land(x, y), a = Math.PI / 4, top = Math.max(campus.land(-28, 642.5), campus.land(-3.5, 667)) + 19.5;
    const low = z + 5.4; kit.box('#f7f3ea', x, y, low, 8, 7.4, top - low, a); kit.box('#ddd8cb', x, y, low - 0.5, 8.3, 7.7, 0.55, a);
    for (const s of [-3.5, 3.5]) for (const f of [45, 225]) { const p = beside(...front(x, y, f, 3.2), f, s), g = campus.land(...p) - 0.3; kit.box('#ece7da', ...p, g, 0.85, 0.85, low - g, a); kit.box('#3b3a38', ...p, g, 0.92, 0.92, 1.1, a); }
    if (no === 12) kit.add(CYL, '#f7f3ea', x, y, top, 4, 7.4, 4, a, Math.PI / 2); else hip({ x, y, l: 3.6, w: 3.2, a }, top, 3, '#c8705c');
    for (const face of [135, 315]) {
      const at = (s, d = 3.75) => beside(...front(x, y, face, d), face, s);
      kit.box(no === 12 ? '#2f7d5c' : '#2b6db4', ...at(0), top - 5.6, 1.4, 0.1, 2.6, a);
      kit.box(color, ...at(-1.6, 3.78), z + 5.9, 1, 0.12, 6.4, a); kit.box(color, ...at(-2.4, 3.78), z + 8.1, 2.8, 0.12, 1, a); kit.box(color, ...at(-0.6, 3.78), z + 11.1, 2.6, 0.12, 1, a);
      sign(...at(0, 3.9), top - (no === 12 ? 0.7 : 1.5), 4.2, 2.4, face, letters(`Hall\nof\nResidence ${no}`, no === 12 ? '#79a932' : '#2b6db4', 44), [256, 146]);
    }
  }

  // Hall 16: the double link bridge over the brick road, and a second one further up.
  for (const [ax, ay, bx, by, name] of [[12.5, 535, 25.5, 516, 'HALL OF RESIDENCE 16'], [31, 556, 48, 541, '']]) {
    const l = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax), x = (ax + bx) / 2, y = (ay + by) / 2, z = ground(x, y), cream = '#f4efdc';
    for (const h of [4.6, 7.9]) {
      kit.box(cream, x, y, z + h, l, 2.6, 0.7, a);
      for (const s of [-1.2, 1.2]) for (const r of [0.4, 0.75, 1.1]) kit.bar('#a9b0b2', [ax - s * Math.sin(a), ay + s * Math.cos(a), z + h + 0.7 + r], [bx - s * Math.sin(a), by + s * Math.cos(a), z + h + 0.7 + r], 0.06);
    }
    for (const k of [0.2, 0.8]) kit.box(cream, ax + (bx - ax) * k, ay + (by - ay) * k, z - 0.6, 0.8, 0.8, 8.5, a);
    if (name) sign(x + Math.sin(a) * 1.36, y - Math.cos(a) * 1.36, z + 4.95, 9, 0.6, 235, letters(name, '#a8713a', 42), [600, 40]);
  }
  // Hall 5: broad steps under a square white frame with a curved ceiling, a green wall and bay windows behind a planter
  {
    const p = [683.1, -143], a = 0.611, at = (u, v) => [p[0] + Math.cos(a) * u + Math.sin(a) * v, p[1] + Math.sin(a) * u - Math.cos(a) * v], white = '#f1f3f2';
    const z = ground(...at(9, 0.6)), roof = z + 5.2;
    for (let k = 0; k < 14; k++) kit.box('#cbbfa9', ...at(9, -0.1 - k * 0.42), z - 1, 13.8, 0.44, 1 + (k + 1) * 0.17, a);
    kit.box('#cbbfa9', ...at(9, -7), z - 1, 13.8, 2.2, 3.38, a);
    for (const u of [5.8, 12.2]) for (const [v, k] of [[0, 1], [-2.9, 8], [-5.7, 14]]) { const [x, y] = at(u, v); kit.box('#6b7378', x, y, z + (k - 1) * 0.17, 0.06, 0.06, 1.1, a); if (k < 14) { const w = k === 1 ? -2.9 : -5.7, up = (k === 1 ? 8 : 14) * 0.17 - 0.17; kit.bar('#6b7378', [x, y, z + (k - 1) * 0.17 + 1.1], [...at(u, w), z + up + 1.1], 0.07); } }
    kit.box('#3c4a50', ...at(9, -7.9), z + 2.38, 6, 0.2, 2.6, a); for (const u of [6, 7.5, 9, 10.5, 12]) kit.box('#dfe3e2', ...at(u, -7.78), z + 2.38, 0.1, 0.1, 2.6, a);
    kit.box('#e3e5e3', ...at(9, -4), z + 6.6, 14.2, 8.2, 0.8, a);                          // the floor above the steps
    for (const u of [2.4, 15.8]) for (const v of [0.6, 8.4]) kit.box(white, ...at(u, v), ground(...at(u, v)) - 0.5, 0.8, 0.8, roof - ground(...at(u, v)) + 0.6, a);
    for (const v of [0.6, 8.4]) kit.box(white, ...at(9.1, v), roof, 14.2, 0.8, 1.5, a); for (const u of [2.4, 15.8]) kit.box(white, ...at(u, 4.5), roof, 0.8, 8, 1.5, a);
    for (let i = 0; i < 10; i++) { const t = (i + 0.5) / 10, tilt = Math.cos(t * Math.PI) * 0.36; kit.add(new THREE.BoxGeometry(1, 1, 1), '#e9ecea', ...at(2.8 + t * 12.6, 4.5), roof + 0.2 + Math.sin(t * Math.PI) * 1.4, 1.42, 0.14, 7.4, a, 0, tilt); kit.box('#8d9599', ...at(2.8 + t * 12.6, 4.5), roof + 0.02 + Math.sin(t * Math.PI) * 1.4, 0.07, 7.4, 0.07, a); }
    for (let v = 2; v < 8; v += 1.5) for (let i = 0; i < 10; i++) { const t = (i + 0.5) / 10; kit.box('#8d9599', ...at(2.8 + t * 12.6, v), roof + 0.02 + Math.sin(t * Math.PI) * 1.4, 1.3, 0.07, 0.07, a); }
    // The wing: a planter with a white edge, a lime wall, three floors of bay windows
    const g = Math.min(ground(...at(17, 0.6)), ground(...at(23.6, 0.6))), top = -16.2;
    kit.box(white, ...at(16.4, -2), z - 1, 0.8, 4.4, top - z + 1, a);
    kit.box('#eceeeb', ...at(20.4, -0.1), g - 0.6, 7.4, 0.4, 2, a); kit.box('#5b4a36', ...at(20.4, -2), g - 0.6, 7.2, 3.6, 1.8, a);
    for (let k = 0; k < 16; k++) { const [x, y] = at(17.2 + (k % 8) * 0.92, k < 8 ? -0.8 : -1.9); if (Math.hypot(x - 699.7, y + 130.9) < 1.5) continue; kit.add(LEAF, k % 3 ? '#4f8a35' : '#6fa648', x, y, g + 1.75, 0.75, 1.3, 0.75, k); if (k % 4 === 1) kit.add(LEAF, '#a8508f', x, y, g + 2.35, 0.3, 0.25, 0.3, k); }
    kit.box('#8fb51f', ...at(20.5, -3.85), g + 1, 6.6, 0.2, 3.7, a);
    for (let k = 0; k < 4; k++) {
      const h = g + 6.4 + k * 3.8; if (h + 2.6 > top) break;
      kit.box(white, ...at(20.4, -3.6), h - 1.3, 5.8, 1, 0.35, a); kit.box('#4a5256', ...at(20.4, -3.75), h - 0.95, 4.4, 0.6, 0.65, a); kit.box(white, ...at(20.4, -3.6), h - 0.3, 5.8, 1, 0.3, a);
      kit.box('#3f8fae', ...at(20.4, -3.6), h, 5.4, 0.9, 2.4, a); kit.box('#7fb5a6', ...at(20.4, -3.58), h + 0.5, 3.9, 0.95, 1.7, a); kit.box(white, ...at(20.4, -3.6), h + 2.4, 5.8, 1, 0.3, a);
      for (const u of [18.4, 19.4, 20.4, 21.4, 22.4]) kit.box('#2f3a40', ...at(u, -3.55), h, 0.1, 1, 2.4, a); kit.box('#2f3a40', ...at(20.4, -3.55), h + 0.42, 4, 1, 0.1, a);
    }
    // Glass roofs over the courts between the blocks
    for (const [x, y, l, w] of [[679.3, -121.4, 33, 7.5], [706, -98.8, 9, 8.5], [641.3, -145.9, 9, 8.5]]) kit.box('#8fb9b1', x, y, -15.9, l, w, 0.15, a);
  }
  // Between Halls 4 and 5: a flat white roof on columns round the end of the drive, bicycles and a clipped hedge behind it
  {
    const z = ground(603, -181), h = z + 3.1, white = '#eef0ef';
    for (const [x, y, l, w, a] of [[606.2, -175.4, 12.6, 3.2, -0.1], [609.6, -181.6, 3.2, 12.4, -0.07]]) { kit.box(white, x, y, h, l, w, 0.55, a); kit.box('#c9cdcc', x, y, h - 0.03, l - 0.4, w - 0.4, 0.05, a); }
    for (const [x, y] of [[601.4, -176.3], [604.6, -176.7], [607.9, -177], [608.2, -180.4], [608.4, -183.8], [608.5, -187.2], [611.2, -176.2], [611.1, -187.4]]) kit.box(white, x, y, ground(x, y) - 0.4, 0.4, 0.4, h - ground(x, y) + 0.45, -0.1);
    for (let k = 0; k < 11; k++) { const x = 601.2 + k * 1.05, y = -172.9 - k * 0.1; kit.add(LEAF, k % 2 ? '#86b83c' : '#75a836', x, y, ground(x, y) + 0.6, 0.75, 1.3, 0.6, k); }
    for (let k = 0; k < 9; k++) { const x = 601.8 + k * 0.75, y = -174.5 - k * 0.08, g = ground(x, y); for (const v of [-0.5, 0.5]) kit.add(CYL, '#2c3033', x, y + v, g + 0.33, 0.07, 0.62, 0.3); kit.bar(['#3a6ea5', '#9a3b3b', '#555b5f'][k % 3], [x, y - 0.5, g + 0.4], [x, y + 0.45, g + 0.75], 0.07); }
  }
  // Hall 15: Block 71 has a low purple panel with its number at the corner of the drive, Block 70 a plain end wall
  {
    const purple = '#7a3350', cream = '#f1eadc', seventy = campus.buildings.find((b) => b.name === 'Blk 70'), one = campus.buildings.find((b) => b.name === 'Blk 71');
    if (one) {
      const [ax, ay, bx, by] = [207.3, 923.8, 208.5, 937.5], a = Math.atan2(by - ay, bx - ax), at = (u, v) => [ax + Math.cos(a) * u - Math.sin(a) * v, ay + Math.sin(a) * u + Math.cos(a) * v], g = ground(...at(2.4, 1.5));
      kit.box(purple, ...at(2.45, 0.06), g + 0.9, 4.9, 0.14, 3.7, a); kit.box(cream, ...at(2.45, 0.06), g - 0.6, 4.9, 0.12, 1.5, a);
      kit.box('#241c1e', ...at(1.5, 0.12), g + 1.3, 1.6, 0.1, 1.3, a); kit.box('#4a2a35', ...at(1.5, 0.14), g + 1.92, 1.6, 0.1, 0.08, a);
      sign(...at(3.6, 0.2), g + 3.9, 1.1, 0.8, 265, letters('71', '#e9d9d6', 190), [256, 220]);
      const x = 214.3, y = 919.7, z = ground(x, y); hip({ x, y, l: 3, w: 2.5, a: -0.15 }, z + 2.9, 1.3, RED_TILE); for (const s of [-2.2, 2.2]) for (const d of [-1.7, 1.7]) kit.box(cream, x + s, y + d, z - 0.4, 0.4, 0.4, 3.3, -0.15);
    }
    if (seventy) {
      const [ax, ay, bx, by] = [205.6, 918.2, 198, 919.1], len = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax), at = (u, v) => [ax + Math.cos(a) * u + Math.sin(a) * v, ay + Math.sin(a) * u - Math.cos(a) * v], g = ground(...at(4, 1)), top = seventy.top;
      kit.box(cream, ...at(len / 2, 0.06), seventy.low, len + 0.1, 0.16, top - seventy.low, a); kit.box(purple, ...at(len - 2.3, 0.1), g + 4.6, 1.9, 0.14, top - g - 4.6, a);
      for (let h = top - 2.6; h > g + 3; h -= 3.3) { kit.box('#39332f', ...at(len - 0.75, 0.1), h, 1.1, 0.14, 1.9, a); kit.box(cream, ...at(len - 0.75, 0.16), h, 1.2, 0.14, 0.75, a); }
      kit.box('#2f62b5', ...at(0.9, 0.12), g + 1.3, 0.55, 0.12, 0.7, a); kit.box('#8d8a83', ...at(2.6, 0.12), g + 1.3, 0.6, 0.12, 0.6, a); kit.add(CYL, '#c9c4b8', ...at(len - 0.1, 0.25), (g + top) / 2, 0.09, top - g, 0.09);
    }
  }
  // Crescent Hall: upright white rods in front of the upper floors round the court
  {
    const court = [['Blk 18B', [[837.5, 101.9], [834.6, 97.7], [827.8, 92.1]]], ['Blk 17B', [[825, 102.2], [814.8, 110.6]]], ['Blk 17B', [[812.3, 87.7], [825, 102.2]]], ['Blk 18B', [[851, 92.6], [837.5, 101.9]]]];
    for (const [name, line] of court) {
      const b = campus.buildings.find((o) => o.name === name); if (!b) continue;
      line.slice(1).forEach((q, i) => {
        const p = line[i], len = Math.hypot(q[0] - p[0], q[1] - p[1]), a = Math.atan2(q[1] - p[1], q[0] - p[0]), out = within(b.rings[0], (p[0] + q[0]) / 2 + Math.sin(a), (p[1] + q[1]) / 2 - Math.cos(a)) ? -0.6 : 0.6, x = (u) => p[0] + Math.cos(a) * u + Math.sin(a) * out, y = (u) => p[1] + Math.sin(a) * u - Math.cos(a) * out, foot = Math.max(ground(...p), ground(...q)) + 4.2;
        for (let u = 0.3; u < len; u += 0.8) kit.box('#f3f4f2', x(u), y(u), foot, 0.14, 0.2, b.top - foot, a);
        for (let h = foot; h < b.top; h += 3.3) kit.box('#f3f4f2', x(len / 2), y(len / 2), h, len + 0.3, 0.5, 0.22, a);
      });
    }
  }
  // Hall 4: name on the round building at the entrance, under a blue edge
  const four = campus.buildings.find((b) => b.style === 'hall' && b.top - b.ground < 13 && Math.hypot(b.rings[0][0][0] - 470, b.rings[0][0][1] + 134) < 22 && b.rings[0].length > 9);
  if (four) {
    four.rings[0].forEach((p, i, r) => { const q = r[(i + 1) % r.length], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy); if (l > 0.4) kit.box('#2a7fd4', (p[0] + q[0]) / 2 + (dy / l) * 0.12, (p[1] + q[1]) / 2 - (dx / l) * 0.12, four.top - 0.4, l + 0.1, 0.3, 1.5, Math.atan2(dy, dx)); });
    const x = Math.min(...four.rings[0].map((p) => p[0]));
    sign(x - 0.5, -137, four.top - 1, 7, 0.7, 270, letters('HALL OF RESIDENCE 4', '#3a4046', 44), [600, 60]);
  }

  // Round islands with a low hedge and palms: at the way in to Hall 16, and in the yard of Hall 3
  for (const [x, y, r] of campus.halls.islands) {
    const z = campus.land(x, y); kit.add(CYL, '#c9c6bd', x, y, z + 0.05, r, 0.4, r); kit.add(CYL, '#4d6b2c', x, y, z + 0.12, r - 0.35, 0.4, r - 0.35);
    for (let i = 0; i < 16; i++) { const w = i * 2.4, d = (r - 1) * Math.sqrt((i + 0.4) / 16); kit.add(LEAF, i % 3 ? '#5c9a38' : '#79b04a', x + Math.cos(w) * d, y + Math.sin(w) * d, z + 0.35, 0.95, 0.6, 0.95, i); }
  }
  // Hall 3: a glass roof on grey posts beside the island
  {
    const x = 57.5, y = 577.5, z = campus.land(x, y), a = 0.85;
    kit.box('#7fc0b6', x, y, z + 4.1, 11, 8, 0.12, a, { transparent: true, opacity: 0.72 });
    for (const v of [-2.4, 0, 2.4]) kit.box('#59626b', x - v * Math.sin(a), y + v * Math.cos(a), z + 4, 10.6, 0.1, 0.12, a);
    for (const u of [-5, -2.5, 0, 2.5, 5]) kit.box('#59626b', x + u * Math.cos(a), y + u * Math.sin(a), z + 3.9, 0.22, 8.4, 0.22, a);
    for (const u of [-5, 5]) for (const v of [-3.6, 3.6]) kit.box('#59626b', x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a), z - 0.4, 0.35, 0.35, 4.4, a);
  }

  hallSix(campus, t, { sign, letters });
  // Pioneer Hall: a flat canopy over the drive, with the name along its edge
  {
    const x = 884, y = 27, z = ground(x, y), a = 0.8;
    kit.box('#c9cfcf', x, y, z + 4.2, 13, 7, 0.5, a); kit.box('#b98a5e', x, y, z + 4.12, 12.4, 6.4, 0.1, a);
    for (const [u, v] of [[-5.5, 2.6], [5.5, 2.6], [-5.5, -2.6], [5.5, -2.6]]) kit.box('#eef0ee', x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a), z - 0.4, 0.55, 0.55, 4.7, a);
    sign(x + Math.sin(a) * 3.6, y - Math.cos(a) * 3.6, z + 5.2, 8, 1.1, 180 - (a * 180) / Math.PI, letters('PIONEER HALL', '#ffffff', 74), [560, 80]);
  }
  // Hall 10: a round lawn with grass terraces
  {
    const x = 495, y = 949;
    for (let r = 0; r < 4; r++) for (let i = 0; i < 16; i++) {
      const w = rad(185 + (i / 15) * 170), R = 7 + r * 1.7, p = [x + Math.cos(w) * R, y + Math.sin(w) * R];
      kit.box('#d3cec2', ...p, campus.land(...p) - 0.2, 0.45, (R * rad(170)) / 14, 0.42, w);
    }
  }
}

// Hall 6, reopened after its refresh: four blocks in four colours, corner towers covered in
// triangles, and a long timber frame with coloured triangles over the drive.
function hallSix(campus, { scene, kit, lambert, canvasTexture, hip }, { sign, letters }) {
  const mosaic = canvasTexture(256, 256, (g) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) for (const k of [0, 1]) {
      const n = Math.abs(Math.sin(i * 12.99 + j * 78.23 + k * 37.7) * 43758.5) % 1, x = i * 32, y = j * 32, lean = (i + j) % 2;
      g.fillStyle = n < 0.35 ? '#ffffff' : `rgba(0,0,0,${(n - 0.3) * (0.25 + j * 0.06)})`; g.beginPath();
      if (lean) { g.moveTo(x, y); g.lineTo(x + 32, y + 32); g.lineTo(k ? x + 32 : x, k ? y : y + 32); } else { g.moveTo(x + 32, y); g.lineTo(x, y + 32); g.lineTo(k ? x : x + 32, k ? y : y + 32); }
      g.fill();
    }
  });
  const blocks = campus.buildings.filter((b) => /^Blk 3[2-5]$/.test(b.name ?? ''));
  for (const [name, color, x, y, turn] of [['32', '#f0a48c', 612, 294, 0.4], ['32', '#f0a48c', 648, 341, 1.1], ['33', '#f2cf78', 706, 329, 1.0], ['33', '#f2cf78', 664, 283, 0.8], ['34', '#a5d9ae', 613, 219, 0.5], ['34', '#a5d9ae', 627, 168, 0.5], ['35', '#9fc3e4', 736, 149, 0.9], ['35', '#9fc3e4', 688, 213, 0]]) {
    const b = blocks.find((o) => o.name === `Blk ${name}`); if (!b) continue;
    const z = campus.land(x, y) - 1, top = b.top + 3, m = new THREE.Mesh(new THREE.BoxGeometry(9.6, top - z, 9.6), lambert({ color, map: mosaic }, 'wall'));
    m.position.set(x, (top + z) / 2, -y); m.rotation.y = turn; m.castShadow = m.receiveShadow = true; scene.add(m);
    hip({ x, y, l: 5.2, w: 5.1, a: turn }, top, 2.4, '#75665b');
    for (const f of [0, 90, 180, 270]) { const w = f - (turn * 180) / Math.PI, s = Math.sin((w * Math.PI) / 180), c = Math.cos((w * Math.PI) / 180); sign(x + s * 4.86, y + c * 4.86, top - 1.6, 3.4, 1.2, w, letters(`BLK ${name}`, '#3c5a48', 62), [256, 90]); }
  }
  // The frame over the drive
  const X0 = 610.5, X1 = 619.5, Y0 = 243, Y1 = 281, n = 6, z = campus.height(613, 262), up = (y) => z + 4.6 + (1 - Math.abs(((y - Y0) / (Y1 - Y0)) * 2 - 1)) * 0.7, wood = '#d6a566';
  const pos = [], col = [], tint = new THREE.Color(), tri = (a, b, c, color) => { tint.set(color); for (const p of [a, b, c]) { pos.push(p[0], p[2], -p[1]); col.push(tint.r, tint.g, tint.b); } };
  const L = [], R = [];
  for (let i = 0; i <= n; i++) { const y = Y0 + ((Y1 - Y0) * i) / n; L.push([X0, y, up(y)]); R.push([X1, y, up(y)]); }
  const paint = ['#3f8f5f', '#b23f4a', '#e8a62d', '#3f7f9a'];
  for (let i = 0; i < n; i++) {
    const a = L[i], b = L[i + 1], c = R[i], d = R[i + 1];
    for (const [p, q] of [[a, b], [c, d], [a, d], [a, c], ...(i === n - 1 ? [[b, d]] : [])]) kit.bar(wood, p, q, 0.32, undefined, 0.5);
    if (i % 3 !== 2) tri(a, b, d, paint[i % 4]); if (i % 2) tri(a, d, c, paint[(i + 2) % 4]);
  }
  for (const [y, s] of [[Y0, -1], [Y1, 1]]) {                      // the leaning end walls
    const h = up(y), a = [X0, y, h], b = [X1, y, h], c = [X0 + 2.4, y + s * 2.6, z - 0.4], d = [X1 - 1, y + s * 2.6, z - 0.4], e = [(X0 + X1) / 2, y + s * 0.1, h];
    tri(a, c, e, '#e6e1d6'); tri(e, c, d, '#3f8f5f'); tri(e, d, b, s < 0 ? '#e8a62d' : '#b23f4a');
    for (const [p, q] of [[a, c], [c, e], [e, d], [d, b], [c, d]]) kit.bar(wood, p, q, 0.3);
    sign(X0 - 0.35, y - s * 1.6, h - 0.1, 2.6, 1.3, 270, letters('hall 6', '#2f8a4f', 74), [256, 128]);
  }
  for (const y of [252, 262, 272]) for (const x of [X0 + 0.8, X1 - 0.8]) kit.box('#eceae2', x, y, z - 0.4, 0.4, 0.4, up(y) - z + 0.3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, lambert({ vertexColors: true, side: THREE.DoubleSide })); m.castShadow = true; scene.add(m);
}
