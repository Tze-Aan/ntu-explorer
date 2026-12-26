// The halls of residence: how each one is painted, its name board, entrance porch and link
// bridges. Drawn by eye after the photos on NTU's housing pages and Street View.
// Where the boards, porches and palms stand is in data/halls.json.
// Numbers are metres on the map: x east, y north. Directions are degrees clockwise from north.
import * as THREE from '../vendor/three.module.min.js';

const RED_TILE = '#a5614b', WHITE = '#f2ece1', STONE = '#4d4b4a', NAVY = '#17357f';

// Colours and wall pattern of one block. Everything is optional.
//   wall: pattern of the walls, tint: their colour, ends: colour of the narrow sides without windows,
//   bands: colour of the strip between the storeys, gallery: balcony walls round the yard,
//   panels: blocks of colour round the windows, foot: colour of the lowest part
export function hallLook(b) {
  const n = b.name ?? '', [x, y] = b.rings[0][0];
  if (/^Blk 3[A-E]$/.test(n)) return { wall: 'louvre', tint: '#fbf9f2', ends: '#dfa033' };
  if (/^Blk 16[A-E]$/.test(n)) return { wall: 'louvre', tint: '#f5f0cd', ends: /[AB]$/.test(n) ? '#dfe39c' : '#f1eabc' };
  if (/^Blk 1[78][A-D]$/.test(n)) return { wall: 'crespion', tint: '#f5f5f3', foot: '#6f7876' };
  if (/^Blk (19|2[01])[A-D]?$/.test(n)) return { tint: '#d3d7dc' };        // North Hill: cool grey
  const six = { 'Blk 32': '#c9694f', 'Blk 33': '#d9a13b', 'Blk 34': '#4f9a63', 'Blk 35': '#4f7fae' }[n];   // green and red from photos; which of 33 and 35 is yellow is a guess
  if (six) return { wall: 'hall', tint: '#f0ebe2', bands: six };
  if (b.style === 'hall' && x > 440 && x < 612 && y > -195 && y < -86) return { tint: '#f7f9fb', panels: b.top - b.ground > 12 ? '#3a86d6' : null };
  if (b.style === 'hall' && x > 600 && x < 770 && y > -190 && y < -58 && b.rings.length > 1) return { wall: 'limehall', tint: '#f6f8f8', gallery: '#b9cb45', foot: '#a3c653' };
  if (/^Block 1[2-8]$/.test(n) || /^Blk ([1-9]|1[01])$/.test(n)) return { wall: 'oldhall', tint: '#f7f0e0', gallery: '#eed9c0' };
  if (/^Blk (5[7-9]|60)$/.test(n)) return { panels: '#bcd86c', gallery: '#efe8da', ends: '#d5e59a' };
  if (/^Blk 6[1-4]$/.test(n)) return { panels: '#7fb1e0', gallery: '#efe8da' };
  if (/^Blk 6[56]A?$/.test(n)) return { panels: '#e0a662', gallery: '#efe8da' };
  if (/^Blk (6[7-9]|7[0-4])$/.test(n)) return { panels: '#8d3a44', gallery: '#efe8da' };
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

  // Hall 12: a curved walk with a tiled roof on round posts, right over the entrance road
  {
    const line = [[-80.2, 684.4], [-80.9, 681.6], [-82, 679], [-83.4, 676.6], [-83.6, 674.6], [-81.8, 672.6]], z = Math.max(...line.map(([x, y]) => campus.land(x, y))) + 3.9;
    line.forEach(([x, y], i) => {
      const [px, py] = line[Math.max(0, i - 1)], [qx, qy] = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(qx - px, qy - py), nx = -(qy - py) / l, ny = (qx - px) / l;
      if (i % 5 === 0 || i === 3) for (const s of [-1.1, 1.1]) { const g = campus.land(x + nx * s, y + ny * s) - 0.2; kit.add(CYL, WHITE, x + nx * s, y + ny * s, (g + z) / 2, 0.2, z - g, 0.2); }
      if (!i) return;
      const [ax, ay] = line[i - 1], d = Math.hypot(x - ax, y - ay), a = Math.atan2(y - ay, x - ax);
      kit.box(WHITE, (x + ax) / 2, (y + ay) / 2, z - 0.35, d + 0.35, 2.5, 0.4, a);
      for (const s of [-0.85, 0.85]) kit.bar(RED_TILE, [ax - Math.sin(a) * s, ay + Math.cos(a) * s, z + 0.42], [x - Math.sin(a) * s, y + Math.cos(a) * s, z + 0.42], 2, null, 0.12);
      kit.bar('#8f4f3c', [ax, ay, z + 0.5], [x, y, z + 0.5], 0.3, null, 0.16);
    });
  }

  // Hall 8: the raised walk from the blocks on the hill over the road to the common block
  {
    const [ax, ay, bx, by] = [408, 627, 437, 610], l = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax), za = Math.max(campus.land(ax, ay) + 0.4, campus.land(424, 617) + 4.6), x = (ax + bx) / 2, y = (ay + by) / 2;
    kit.box(WHITE, x, y, za, l, 3, 0.6, a); hip({ x, y, l: l / 2 + 0.6, w: 1.7, a }, za + 3.4, 1.2, RED_TILE);
    for (const s of [-1.4, 1.4]) { for (const h of [0.95, 1.3, 1.65]) kit.bar('#c9cbc9', [ax - s * Math.sin(a), ay + s * Math.cos(a), za + h], [bx - s * Math.sin(a), by + s * Math.cos(a), za + h], 0.06);
      for (const k of [0.04, 0.32, 0.68, 0.96]) { const p = [ax + (bx - ax) * k - s * Math.sin(a), ay + (by - ay) * k + s * Math.cos(a)], g = campus.land(...p) - 0.3; if (za - g > 0.6) kit.box('#b8503d', ...p, g, 0.75, 0.75, za - g, a); kit.box(WHITE, ...p, za, 0.6, 0.6, 1.9, a); kit.box('#4a3630', ...p, za + 1.9, 0.25, 0.25, 1.6, a); } }
  }
  // Halls 12 and 13: a white stair tower each, on both sides of the way in. One has a round top, the other a gable.
  for (const [no, x, y, color] of [[12, -28, 642.5, '#8fc043'], [13, -3.5, 667, '#2b86d0']]) {
    const z = campus.land(x, y), a = Math.PI / 4, top = Math.max(campus.land(-28, 642.5), campus.land(-3.5, 667)) + 19.5;
    kit.box('#f7f3ea', x, y, z - 0.5, 8, 7.4, top + 0.5 - z, a);
    if (no === 12) kit.add(CYL, '#f7f3ea', x, y, top, 4, 7.4, 4, a, Math.PI / 2); else hip({ x, y, l: 3.6, w: 3.2, a }, top, 3, '#c8705c');
    for (const face of [135, 315]) {
      const at = (s, d = 3.75) => beside(...front(x, y, face, d), face, s);
      kit.box(no === 12 ? '#2f7d5c' : '#2b6db4', ...at(0), top - 5.6, 1.4, 0.1, 2.6, a);
      kit.box(color, ...at(-1.6, 3.78), z + 3.4, 1, 0.12, 6.4, a); kit.box(color, ...at(-2.4, 3.78), z + 5.6, 2.8, 0.12, 1, a); kit.box(color, ...at(-0.6, 3.78), z + 8.6, 2.6, 0.12, 1, a);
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
  // Hall 5: a curved white roof over the steps to the entrance
  {
    const x = 695.3, y = -139.6, z = ground(x, y);
    for (const s of [-5, 5]) for (const d of [-4, 4]) kit.box('#f4f6f6', x + s, y + d, z - 0.5, 0.7, 0.7, 5.2, 0.6);
    for (let i = 0; i < 10; i++) { const p = (i + 0.5) / 10, u = (p - 0.5) * 12.5, h = z + 4.5 + Math.sin(p * Math.PI) * 2.3, tilt = Math.cos(p * Math.PI) * 0.52; kit.add(new THREE.BoxGeometry(1, 1, 1), '#e9ecea', x + u * Math.cos(0.6), y + u * Math.sin(0.6), h, 1.45, 0.14, 10, 0.6, 0, tilt); }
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
    kit.box('#a9d6cd', x, y, z + 4.1, 11, 8, 0.12, a, { transparent: true, opacity: 0.55 });
    for (const u of [-5, 0, 5]) kit.box('#59626b', x + u * Math.cos(a), y + u * Math.sin(a), z + 3.9, 0.22, 8.4, 0.22, a);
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
