// The places that make NTU look like NTU, each drawn by hand: the glass roof over the
// plaza, the library's ring, the sports ground, the unfinished train stations and more.
// Everything was drawn from scratch by looking at satellite views and street photos.
// Numbers are metres on the map: x east, y north.
import * as THREE from '../vendor/three.module.min.js';

const WHITE = '#eceeed', PALE = '#dedcd4';
const turnTo = (a) => (a * Math.PI) / 180;

export function landmarks(campus, t) {
  plazaRoof(campus, t);
  foodLane(campus, t);
  southSpine(campus, t);
  aiaCanopy(campus, t);
  roundTower(campus, t);
  koufu(campus, t);
  deckGardens(campus, t);
  libraryRing(campus, t);
  heritageGround(campus, t);
  lakePavilion(campus, t);
  adminWalk(campus, t);
  gardens(campus, t);
  sportsCentre(campus, t);
  education(campus, t);
  stations(campus, t);
  roadside(campus, t);
}

// ---- North Spine ----------------------------------------------------------------
// The glazed roof over the plaza: air-filled see-through cushions in a white steel grid, gently arched, on columns that branch like trees.
const HIGH = (x, y) => (x > -60 ? 16.7 + 2.1 * (1 - ((x + 41.75) / 18.3) ** 2) : 16.7 + 0.8 * Math.max(0, 1 - ((y - 200) / 26) ** 2));
function plazaRoof(campus, { scene, kit, toMesh, bucket, lambert, canvasTexture }) {
  const film = bucket(), parts = [[-60, 116, -23.5, 214], [-91, 178, -60, 214], [-90, 214, -75, 226]], STEPS = 4;
  for (const [x0, y0, x1, y1] of parts) {
    const nx = Math.round((x1 - x0) / 3.7), ny = Math.round((y1 - y0) / 4.4), w = (x1 - x0) / nx, d = (y1 - y0) / ny;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const base = film.pos.length / 3;                        // one cushion, blown up in the middle
      for (let a = 0; a <= STEPS; a++) for (let c = 0; c <= STEPS; c++) {
        const u = a / STEPS, v = c / STEPS, x = x0 + (i + u) * w, y = y0 + (j + v) * d;
        film.pos.push(x, HIGH(x, y) + 0.75 * Math.sin(u * Math.PI) ** 0.7 * Math.sin(v * Math.PI) ** 0.7, -y); film.uv.push(u, v);
      }
      for (let a = 0; a < STEPS; a++) for (let c = 0; c < STEPS; c++) { const k = base + a * (STEPS + 1) + c, m = k + STEPS + 1; film.idx.push(k, m, k + 1, m, m + 1, k + 1); }
    }
    const beam = (p, q, thick, deep) => kit.bar(WHITE, [...p, HIGH(...p) - deep / 2], [...q, HIGH(...q) - deep / 2], thick, null, deep);
    for (let j = 0; j <= ny; j++) for (let i = 0; i < nx; i++) beam([x0 + i * w, y0 + j * d], [x0 + (i + 1) * w, y0 + j * d], 0.2, j % 2 ? 0.25 : 0.6);
    for (let i = 0; i <= nx; i++) for (let j = 0, n = x0 < -60 ? ny : 1; j < n; j++) beam([x0 + i * w, y0 + ((y1 - y0) * j) / n], [x0 + i * w, y0 + ((y1 - y0) * (j + 1)) / n], 0.16, 0.3);
  }
  const sheen = canvasTexture(128, 128, (g) => { const f = g.createRadialGradient(64, 64, 6, 64, 64, 86); f.addColorStop(0, 'rgba(232,240,244,.42)'); f.addColorStop(1, 'rgba(188,204,214,.72)'); g.fillStyle = f; g.fillRect(0, 0, 128, 128); });
  const roof = toMesh(film, new THREE.MeshLambertMaterial({ map: sheen, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  roof.receiveShadow = false; scene.add(roof);
  const CREAM = '#ebe8df';
  const tree = (x, y, foot, thick = 0.42) => {
    const top = HIGH(x, y), fork = Math.max(foot + 4.6, foot + (top - foot) * 0.5), round = [];
    kit.add(new THREE.CylinderGeometry(1, 1, 1, 14), CREAM, x, y, (foot + fork) / 2, thick, fork - foot, thick);
    for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const m = [x + dx * 2.6, y + dy * 2.9, fork + (top - fork) * 0.55]; round.push([[x, y, fork - 0.3], m, 0.4]);
      for (const [ex, ey] of [[3.4, 1.4], [1.4, 3.8]]) { const e = [m[0] + dx * ex * 0.8, m[1] + dy * ey * 0.8]; round.push([m, [...e, HIGH(...e) - 0.4], 0.24]); }
    }
    for (const [p, q, t] of round) kit.bar(CREAM, p, q, t);
  };
  for (const y of [126, 170.8, 194, 208]) for (const x of [-43.4, -30.9]) tree(x, y, 4.3);
  for (const y of [134, 150, 183]) for (const x of [-41.9, -32.4]) tree(x, y, 0);        // these stand on the plaza floor
  for (const x of [-82.3, -74.4]) for (const y of [198.5, 209.5]) tree(x, y, 0, 0.55);
  for (const x of [-87, -76.2]) tree(x, 224, 1.1, 0.55);
  // Big slow ceiling fans
  for (const [x, y] of [[-80, 204], [-80, 215], [-37, 134], [-37, 158], [-37, 182]]) { const h = HIGH(x, y) - 3.2; kit.bar('#3b4043', [x, y, h], [x, y, h + 3], 0.1); for (let i = 0; i < 5; i++) { const a = i * 1.2566; kit.bar('#53595c', [x, y, h], [x + Math.cos(a) * 3, y + Math.sin(a) * 3, h], 0.32, null, 0.06); } }
  // White flat roofs on both sides of the open lane to the west.
  for (const [x, y, w, d, h] of [[-123, 190, 27, 5.6, 3.5], [-123, 177.8, 27, 5.6, 3.5]]) {
    kit.box(WHITE, x, y, h, w, d, 0.35);
    for (const u of [-w / 2 + 1, w / 2 - 1]) for (const v of [-d / 2 + 0.5, d / 2 - 0.5]) kit.box(WHITE, x + u, y + v, campus.land(x + u, y + v), 0.28, 0.28, h - campus.land(x + u, y + v));
  }
}

// The food lane west of the plaza: a dark ceiling with white cloud shapes, planters with benches, and little trees in tubs.
function foodLane(campus, { scene, kit, toMesh, bucket, addFlat, lambert, bush, CYL }) {
  const under = bucket(), rims = bucket(), blob = (x, y, r, i) => Array.from({ length: 40 }, (_, k) => { const a = (k / 40) * Math.PI * 2, d = r * (1 + 0.17 * Math.sin(2 * a + i) + 0.13 * Math.cos(3 * a - i * 2)); return [x + Math.cos(a) * d * 1.25, y + Math.sin(a) * d]; });
  const cloud = (ring) => {
    addFlat(under, [ring], 3.42, false);
    ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], k = rims.pos.length / 3; rims.pos.push(p[0], 3.42, -p[1], q[0], 3.42, -q[1], q[0], 3.66, -q[1], p[0], 3.66, -p[1]); rims.uv.push(0, 0, 1, 0, 1, 1, 0, 1); rims.idx.push(k, k + 1, k + 2, k, k + 2, k + 3); });
  };
  campus.benches.forEach(([x, y, z], i) => {
    kit.box('#c9b494', x, y, z, 0.98, 0.98, 3.9, 0); cloud(blob(x, y - 0.4, 2.3, i)); if (i % 2 === 0) cloud(blob(x + 6.2, y + 0.3, 1.5, i + 4));
    for (const s of [-1, 1]) {                                 // slatted planters on two sides
      for (let k = 0; k < 5; k++) kit.box(k % 2 ? '#a98a63' : '#b99a72', x + s * 1.1, y, z + 0.04 + k * 0.17, 0.8, 1.9, 0.14); kit.box('#4a3b2e', x + s * 1.1, y, z, 0.7, 1.8, 0.86);
      for (let k = 0; k < 3; k++) bush(kit, x + s * 1.1, y - 0.6 + k * 0.6, z + 1, 0.42, i + k);
      kit.box('#b58c5e', x, y + s * 1.15, z + 0.38, 2.9, 0.55, 0.09); kit.box('#3f3833', x, y + s * 0.84, z + 0.5, 2.5, 0.1, 0.42); for (const u of [-1.2, 1.2]) kit.box('#7a7f82', x + u, y + s * 1.2, z, 0.07, 0.4, 0.38);
    }
  });
  scene.add(toMesh(rims, lambert({ color: '#f7f5f0', side: THREE.DoubleSide }), { cast: false }));
  // A lower white ceiling over the shop fronts and along the court
  const flat = (x0, y0, x1, y1, h) => addFlat(under, [[[x0, y0], [x1, y0], [x1, y1], [x0, y1]]], h, false);
  flat(-169, 162, -93, 164.6, 3.6); flat(-169, 172.2, -93, 175, 3.53); flat(-136.5, 187.2, -109.5, 192.8, 3.48); flat(-136.5, 175, -109.5, 180.6, 3.48);
  kit.box('#f0eee9', -131, 163.3, 3.62, 76, 2.6, 0.24); kit.box('#f0eee9', -131, 173.6, 3.55, 76, 2.8, 0.3);
  scene.add(toMesh(under, new THREE.MeshBasicMaterial({ color: '#f2efe8' }), { cast: false, receive: false }));
  campus.tubs.forEach(([x, y, z], i) => {
    kit.add(CYL, '#3c3f42', x, y, z + 0.3, 0.42, 0.6, 0.42); kit.bar('#6b5136', [x, y, z + 0.5], [x + 0.1, y, z + 1.9], 0.09);
    for (const [u, h, r] of [[-0.3, 1.05, 0.4], [0.32, 1.35, 0.36], [0.05, 1.85, 0.46]]) bush(kit, x + u, y, z + h, r, i);
  });
}
// Block N2.1's round tower: white panels below, two floors of glass set back behind columns, a white ring, and leaning glass with crossed white fins.
function roundTower(campus, { scene, kit, toMesh, bucket, lambert, wallTexture, canvasTexture, addFlat, CYL }) {
  const at = (deg, off, h) => { const a = turnTo(deg); return [-136 + (26.6 + off) * Math.cos(a), 211.2 + (20.4 + off) * Math.sin(a), h]; };
  const band = (to, a0, a1, o0, h0, o1, h1, wide = 4) => {
    const n = Math.round((a1 - a0) / 5);
    for (let i = 0; i < n; i++) {
      const p = a0 + ((a1 - a0) * i) / n, q = a0 + ((a1 - a0) * (i + 1)) / n, k = to.pos.length / 3;
      for (const [d, o, h] of [[p, o0, h0], [q, o0, h0], [q, o1, h1], [p, o1, h1]]) { const [x, y, z] = at(d, o, h); to.pos.push(x, z, -y); to.uv.push((d * 0.42) / wide, h / 4.3); }
      to.idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
  };
  const glass = bucket(), white = bucket(), grey = bucket();
  band(glass, 90, 248, 0.2, 0, 2, 8.4); band(white, 90, 270, 0.9, -2.6, 0.9, 0.1); band(white, 90, 270, 0.9, 0.1, 0.2, 0.1); band(white, 90, 270, -1.6, -2.6, 0.9, -2.6); band(white, 90, 270, 3, 8.4, 3, 9.6); band(white, 90, 270, 0, 8.4, 3, 8.4);
  band(grey, 248, 270, 0.1, 0, 0.9, 3.5); band(glass, 248, 270, 0.9, 3.5, 2, 8.4);
  scene.add(toMesh(glass, lambert({ map: wallTexture('glass'), color: '#b9d4ea', side: THREE.DoubleSide }), { cast: true }));
  scene.add(toMesh(white, lambert({ color: '#efefeb', side: THREE.DoubleSide }), { cast: true })); scene.add(toMesh(grey, lambert({ color: '#b4b5b0', side: THREE.DoubleSide }), { cast: true }));
  for (let d = 92; d < 268; d += 4.2) for (const s of [-1, 1]) if (d + s * 3 < 270 && d + s * 3 > 90 && (d < 246 || s < 0)) kit.bar('#f2f3f1', at(d, 0.55, 0.1), at(d + s * 3, 2.35, 8.4), 0.13, null, 0.26);
  for (let d = 97; d < 268; d += 17) { const [x, y] = at(d, -0.5); kit.add(CYL, '#e9e9e5', x, y, -5.6, 0.45, 6, 0.45); }
  const lid = bucket(); addFlat(lid, [Array.from({ length: 37 }, (_, i) => at(90 + i * 5, 3).slice(0, 2))], 8.9, true, null, 4); scene.add(toMesh(lid, lambert({ color: '#a9aaa6' }), { cast: true }));
  for (const [x, y, w, d, h] of [[-143, 222, 9, 6, 2.2], [-150, 214, 12, 1, 1], [-150, 210, 12, 1, 1], [-146, 203, 7, 5, 1.8], [-141, 212, 5, 7, 2.4]]) kit.box('#c9c9c4', x, y, 8.9, w, d, h);
  // The way in from the road, four storeys below the plaza: tinted glass, brass doors and a flat glass porch
  const g0 = campus.land(-168.5, 185) + 0.1, X = -166.75;
  for (const [x, a, b] of [[-163.3, 150.6, 168], [X, 176, 189.6]]) { const h = campus.land(x - 1.5, (a + b) / 2) + 1; kit.box('#24343f', x, (a + b) / 2, h, 0.3, b - a, 2.6); for (let y = a + 0.1; y < b; y += 3.2) kit.box('#d9dcda', x - 0.1, y, h, 0.3, 0.16, 2.6); }
  kit.box('#2c3a42', X - 0.15, 183, g0, 0.4, 9, 3.5); for (const y of [180.4, 182.1, 183.9, 185.6]) kit.box('#a98f56', X - 0.4, y, g0, 0.14, 0.2, 2.8); kit.box('#a98f56', X - 0.4, 183, g0 + 2.8, 0.2, 5.6, 0.45);
  kit.box('#8fb3bd', -169.6, 183, g0 + 4, 5.8, 13, 0.1, 0, { transparent: true, opacity: 0.55 }); for (let y = 176.7; y <= 189.6; y += 2.52) kit.box('#dfe3e2', -169.6, y, g0 + 3.86, 5.8, 0.14, 0.26); for (const x of [-172.4, -166.8]) kit.box('#dfe3e2', x, 183, g0 + 3.86, 0.16, 13, 0.26);
  for (const y of [178.4, 187.6]) kit.add(CYL, '#efe9da', -169, y, g0 + 1.9, 0.5, 4.2, 0.5);
  const name = canvasTexture(256, 96, (g) => { g.fillStyle = '#5a6f8f'; g.font = '700 76px Overpass, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N2.1', 128, 52); });
  const [x, y] = [-162.9, 206], sign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.6), new THREE.MeshLambertMaterial({ map: name, transparent: true, alphaTest: 0.3 })); sign.position.set(x - 0.15, -10, -y); sign.rotation.y = -Math.PI / 2; scene.add(sign);
}
// Koufu, the food court on Level 2 of Block N2.1, and the covered deck in front of it. Drawn after visitors' photos of 2021 and 2026.
function koufu(campus, { scene, kit, canvasTexture, CYL }) {
  const L2 = 4.3, PANE = { transparent: true, opacity: 0.3 }, STEEL = '#a4a8aa';
  const wall = (a, b, z, h, sill = 0.9) => {                    // a white sill, tinted glass and slim posts
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), t = Math.atan2(dy, dx), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], n = Math.max(1, Math.round(len / 2.2));
    if (sill) kit.box('#f0f0ec', ...m, z, len, 0.22, sill, t);
    kit.box('#6fb6cf', ...m, z + sill, len, 0.05, h - sill, t, PANE); kit.box('#e6e8e7', ...m, z + h - 0.12, len, 0.14, 0.12, t);
    for (let i = 0; i <= n; i++) kit.box('#dfe3e3', a[0] + (dx * i) / n, a[1] + (dy * i) / n, z + sill, 0.08, 0.14, h - sill, t);
  };
  const curve = [[-134.7, 174.9], [-140.3, 174.3], [-143.3, 173.4]], west = [[-146.3, 172.5], [-150.8, 170.6], [-155.9, 167.2], [-160.2, 162.6]];
  for (const l of [[[-107.2, 174.9], ...curve], west]) for (let i = 1; i < l.length; i++) wall(l[i - 1], l[i], L2, 3.7);
  for (const l of [[[-140.3, 174.3], [-146.2, 172.6]], west]) for (let i = 1; i < l.length; i++) wall(l[i - 1], l[i], 0, 3.85);
  // The front: steel posts, glass doors folded open in the middle, a pale timber board with the name
  kit.box('#dccbb0', -102.8, 174.9, L2 + 2.6, 8.8, 0.3, 0.72); kit.box('#f3f3ef', -96.5, 174.9, L2, 3.8, 0.25, 3.3); kit.box(STEEL, -102.8, 174.98, L2 + 2.42, 8.8, 0.3, 0.2);
  for (const x of [-107.1, -105, -100.7, -98.5]) kit.box(STEEL, x, 174.9, L2, 0.2, 0.3, 2.45);
  for (const x of [-106.05, -99.6]) { kit.box('#bfe0e4', x, 174.9, L2 + 0.05, 1.95, 0.05, 2.35, 0, PANE); kit.box('#f4f4f2', x, 174.94, L2 + 1.5, 1.9, 0.04, 0.12, 0, { transparent: true, opacity: 0.7 }); }
  for (const x of [-104.8, -100.9]) { kit.box('#bfe0e4', x, 173.9, L2 + 0.05, 0.05, 1.7, 2.35, 0, PANE); kit.box(STEEL, x, 173.2, L2 + 0.6, 0.06, 0.06, 1.4); }
  const board = (w, h, paint, x, y, z, turn, px = 512) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: canvasTexture(px, Math.round((px * h) / w), paint), transparent: true, alphaTest: 0.2 })); m.position.set(x, z, -y); m.rotation.y = turn; scene.add(m); };
  const words = (text, ink, back, size = 0.62) => (g, w, h) => { if (back) { g.fillStyle = back; g.fillRect(0, 0, w, h); } g.fillStyle = ink; g.font = `700 ${Math.round(h * size)}px Overpass, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h * 0.54, w * 0.94); };
  board(3, 0.6, words('Koufu', '#1ba0dc', null, 0.95), -102.6, 175.08, L2 + 2.96, Math.PI);
  // Walls round the deck: windows towards the plaza on both sides of the way in, white panels to the north
  for (const [a, b] of [[174.9, 180], [186, 189.3]]) { kit.box('#f1f1ed', -94.6, (a + b) / 2, L2, 0.24, b - a, 0.95); kit.box('#f1f1ed', -94.6, (a + b) / 2, L2 + 2.5, 0.24, b - a, 0.8); kit.box('#a9d2cf', -94.6, (a + b) / 2, L2 + 0.95, 0.05, b - a, 1.55, 0, PANE); for (const y of [a + 0.1, (a + b) / 2, b - 0.1]) kit.box('#54585a', -94.6, y, L2 + 0.95, 0.14, 0.12, 1.55); }
  kit.box('#f1f1ed', -94.6, 183, L2 + 2.6, 0.24, 6, 0.7); kit.box('#e9ebea', -100.9, 189.3, L2, 12.6, 0.2, 3.3); for (let x = -106; x < -95; x += 1.2) kit.box('#cfd3d3', x, 189.17, L2, 0.05, 0.05, 3.3);
  kit.box('#eeeeea', -99.4, 182.1, L2 + 3.32, 16.4, 15.2, 0.5); kit.box('#f2f2ee', -99.4, 182.1, L2 + 3.8, 15.4, 8.6, 0.6);
  for (const [x, y] of campus.koufu.posts) if (y > 175) kit.add(CYL, '#eeeeea', x, y, L2 + 1.65, 0.4, 3.3, 0.4); else { kit.add(CYL, '#4d6a3c', x, y, L2 + 1.85, 0.42, 3.7, 0.42); }
  // The stalls: a pale counter with a warm front, a bright back wall with menu boards, a timber board and a green hedge above
  const x0 = -140.3, x1 = -101, n = 13, w = (x1 - x0) / n, mid = (x0 + x1) / 2, long = x1 - x0;
  kit.box('#f3ead8', mid, 154, L2, long, 0.2, 3.7, 0, { emissive: '#f3ead8', emissiveIntensity: 0.18 });
  const front = (x, wide) => { kit.box('#d9c08e', x, 159.3, L2 + 2.35, wide, 0.24, 0.62, 0, { emissive: '#ffd98a', emissiveIntensity: 0.22 }); kit.box('#33502b', x, 159.36, L2 + 2.97, wide, 0.36, 0.73); };
  front(mid, long); front(-145.3, 10);
  const known = { 3: 'MIXED RICE', 4: 'CANTONESE ROAST DUCK', 8: 'VIETNAMESE CUISINE' };          // the other stalls have no name here, because no photo shows them
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * w;
    kit.box('#ecebe6', x - w / 2, 156.8, L2, 0.12, 5, 2.4); kit.box('#d8d6cf', x, 158.6, L2 + 0.95, w - 0.1, 0.9, 0.07); kit.box('#cfa04a', x, 158.95, L2, w - 0.1, 0.12, 0.95);
    kit.box('#cfe6ea', x, 158.7, L2 + 1.02, w - 0.9, 0.5, 0.42, 0, { transparent: true, opacity: 0.4 });
    for (const u of [-0.75, 0.75]) kit.box(['#fff3d8', '#fbe6c0', '#f2f6ee'][i % 3], x + u, 154.14, L2 + 1.75, 1.3, 0.06, 0.75, 0, { emissive: '#fff0cc', emissiveIntensity: 0.5 });
    for (const u of [-0.8, 0, 0.8]) { kit.bar('#6b6b6b', [x + u, 158.2, L2 + 1.75], [x + u, 158.2, L2 + 3.7], 0.02); kit.add(CYL, '#d9d9d6', x + u, 158.2, L2 + 1.7, 0.13, 0.2, 0.13); }
    if (known[i]) board(w - 0.4, 0.42, words(known[i], '#5a3d1f', null, 0.7), x, 159.44, L2 + 2.66, Math.PI);
  }
  // An honest notice, until somebody films the hall: the photos show the look of the stalls, but not which one stands where.
  board(5.6, 1, (g, w, h) => { g.fillStyle = '#c2255c'; g.beginPath(); g.roundRect(0, 0, w, h, 22); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 46px Overpass, Arial, sans-serif'; g.fillText('Not confirmed yet', w / 2, h * 0.33); g.font = '600 33px Overpass, Arial, sans-serif'; g.fillText('The order of these stalls is a guess', w / 2, h * 0.72); }, -120.6, 159.6, L2 + 2.85, Math.PI, 640);
  board(5, 0.42, words('TRAY RETURN STATION', '#5a3d1f', null, 0.75), -145.3, 159.44, L2 + 2.66, Math.PI);
  kit.box('#f0efe9', -145.3, 158.9, L2, 10, 0.2, 2.4); for (let x = -149; x < -141; x += 1.7) { kit.box('#5b7f96', x, 159.15, L2 + 0.5, 1.3, 0.3, 1.4); for (let k = 0; k < 4; k++) kit.box('#dfe5e8', x, 159.32, L2 + 0.6 + k * 0.34, 1.2, 0.08, 0.05); }
  kit.box('#f0efe9', -150.3, 155.7, L2, 0.2, 7.2, 3.7); kit.box('#f0efe9', -100.95, 155, L2, 0.2, 9, 3.7);
  // The curved stairs from the lane: glass sides round the landing, and a sloping glass roof
  for (let i = 0; i < 8; i++) { const p = Math.PI / 2 + (i * Math.PI) / 8, q = p + Math.PI / 8, A = [-115.6 + 2.25 * Math.cos(p), 182.1 + 2.25 * Math.sin(p)], B = [-115.6 + 2.25 * Math.cos(q), 182.1 + 2.25 * Math.sin(q)], t = Math.atan2(B[1] - A[1], B[0] - A[0]); kit.box('#f0f0ec', (A[0] + B[0]) / 2, (A[1] + B[1]) / 2, 2, 0.95, 0.12, 0.65, t); kit.box('#7cc0d4', (A[0] + B[0]) / 2, (A[1] + B[1]) / 2, 2.65, 0.9, 0.05, 1, t, { transparent: true, opacity: 0.42 }); }
  // The closed link to Block N2, on two levels
  kit.box('#e9eae6', -138.3, 143.3, -0.4, 4.4, 13.4, 9); for (const s of [-1, 1]) for (const z of [1, 5.3]) kit.box('#4f6b7a', -138.3 + s * 2.22, 143.3, z, 0.04, 12.6, 1.7);
  // The big screen at the south end of the shop court
  kit.box('#1d1f22', -37, 128.9, 3.3, 8.8, 0.45, 4.9); board(8.3, 4.4, (g, a, b) => { const f = g.createLinearGradient(0, 0, a, b); f.addColorStop(0, '#1c3f7c'); f.addColorStop(1, '#c8323a'); g.fillStyle = f; g.fillRect(0, 0, a, b); words('NTU EXPLORER', '#ffffff', null, 0.16)(g, a, b); }, -37, 129.16, 5.75, Math.PI);
}

// The round end of South Spine: hanging lamps in the canteen hall, white umbrella roofs outside, and the way in from the road.
function southSpine(campus, { scene, kit, toMesh, bucket, lambert, bush, CYL, LEAF }) {
  for (const deg of [-115, -88, -61, -34, -7]) { const a = turnTo(deg), x = 117.9 + 22 * Math.cos(a), y = -324.7 + 22 * Math.sin(a), h = -11.6; kit.bar('#55585a', [x, y, h], [x, y, -9.1], 0.04); kit.add(CYL, '#fff6da', x, y, h, 0.42, 0.36, 0.42, 0, 0, 0, { emissive: '#fff6da', emissiveIntensity: 0.7 }); }
  const cloth = bucket();
  for (const [x, y] of campus.umbrellas) {
    const z = campus.land(x, y), n = 8, turn = 0.35;             // a square roof that dips to its column in the middle
    kit.add(CYL, '#a9aeb1', x, y, z + 1.9, 0.42, 3.8, 0.42); kit.add(CYL, '#8f9598', x, y, z + 2.7, 0.8, 0.16, 0.8);
    const base = cloth.pos.length / 3;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      const u = (i / n - 0.5) * 6.6, v = (j / n - 0.5) * 6.6, d = Math.hypot(u, v), h = z + 3.3 + 1.6 * (1 - Math.exp(-d / 1.3)) - 0.25 * Math.max(0, d - 3.3);
      cloth.pos.push(x + u * Math.cos(turn) - v * Math.sin(turn), h, -(y + u * Math.sin(turn) + v * Math.cos(turn))); cloth.uv.push(i / n, j / n);
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const k = base + i * (n + 1) + j, m = k + n + 1; cloth.idx.push(k, m, k + 1, m, m + 1, k + 1); }
  }
  scene.add(toMesh(cloth, lambert({ color: '#f4f2ec', emissive: '#f4f2ec', emissiveIntensity: 0.3, side: THREE.DoubleSide }), { cast: true }));
  // Slanted white supports along the open courts of the car park, with bougainvillea hanging over the edge above them
  for (const [x, y, way] of campus.struts) kit.bar('#eceae4', [x + way * 1.1 * Math.SQRT1_2, y + way * 1.1 * Math.SQRT1_2, -12.9], [x, y, -9.1], 0.45, null, 1.3);
  for (const [x0, y0, x1, y1] of campus.courtsides) {
    const long = Math.hypot(x1 - x0, y1 - y0), n = Math.round(long / 1.15);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, s = Math.sin(i * 12.9898) * 0.5 + 0.5; bush(kit, x, y, -8 - s * 0.7, 0.75 + s * 0.35, i); if (s > 0.55) kit.add(LEAF, '#d77fb4', x + s - 0.7, y, -7.5 - s * 0.6, 0.45, 0.32, 0.45); }
  }
  // A see-through roof on a white space frame over the last court of the car park
  const ks = (k, t) => [(k + t) * Math.SQRT1_2, (t - k) * Math.SQRT1_2], TOP = 1.4, W = '#eef0ef';
  for (const [k, t] of [[270.5, -150], [285.5, -150], [270.5, -138], [285.5, -138]]) kit.add(CYL, W, ...ks(k, t), (TOP - 12.9) / 2, 0.24, TOP + 12.9, 0.24);
  for (let i = 0; i <= 8; i++) for (const h of [TOP, TOP + 1.1]) { kit.bar(W, [...ks(268 + i * 2.5, -153), h], [...ks(268 + i * 2.5, -135), h], 0.09); kit.bar(W, [...ks(268, -153 + i * 2.25), h], [...ks(288, -153 + i * 2.25), h], 0.09); }
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const k = 268 + i * 2.5, t = -153 + j * 2.25, m = [...ks(k + 1.25, t + 1.12), TOP]; for (const [a, b] of [[0, 0], [2.5, 2.25]]) kit.bar(W, m, [...ks(k + a, t + b), TOP + 1.1], 0.05); }
  kit.box('#dfeaf0', ...ks(278, -144), TOP + 1.16, 20, 18, 0.05, -Math.PI / 4, { transparent: true, opacity: 0.45 });
  // Slatted garage doors between white columns at the foot of the wall on Nanyang Avenue
  for (let i = 0; i < 6; i++) { const k = 250 + i * 6.4, p = ks(k + 3.2, -112.95), h = Math.max(campus.land(...ks(k, -111)), campus.land(...ks(k + 6.4, -111)));
    for (let j = 0; j < 6; j++) kit.box(j % 2 ? '#b3a88c' : '#c4b999', ...p, h - 0.4 + j * 0.55, 5.6, 0.2, 0.52, -Math.PI / 4); }
  // Dark red porch over the way in, and steel posts with a chain along the brick lay-by
  const a = Math.atan2(-8, 7.2), at = (u, v) => [82.6 + Math.cos(a) * u - Math.sin(a) * v, -233.5 + Math.sin(a) * u + Math.cos(a) * v], z = campus.land(82.6, -233.5);
  kit.box('#4a3a35', 82.6, -233.5, z + 3, 11.6, 3.4, 0.3, a); kit.box('#8d3a30', ...at(0, -2.4), z + 3, 11.6, 1, 1.5, a);
  for (const u of [-5.2, -1.8, 1.8, 5.2]) for (const v of [-1.3, 1.3]) kit.box('#7e3129', ...at(u, v), z - 0.4, 0.28, 0.28, 3.4, a);
  let last = null;
  for (let i = 0; i <= 7; i++) { const x = 53.2 + i * 3.05, y = -205 - i * 3.05, h = campus.land(x, y); kit.box('#a9aeb1', x, y, h, 0.12, 0.12, 0.85, 0); if (last) { const m = [(x + last[0]) / 2, (y + last[1]) / 2, (h + last[2]) / 2 + 0.55]; kit.bar('#8f9497', [last[0], last[1], last[2] + 0.75], m, 0.035); kit.bar('#8f9497', m, [x, y, h + 0.75], 0.035); } last = [x, y, h]; }
}
// The AIA Canopy: a timber stage in front of a tall slatted wall with red letters, and wide timber steps under a painted wall.
function aiaCanopy(campus, { scene, kit, canvasTexture, lambert }) {
  const slats = canvasTexture(256, 64, (g) => { for (let i = 0; i < 32; i++) { g.fillStyle = ['#7a5c47', '#6d503d', '#846650'][i % 3]; g.fillRect(i * 8, 0, 6, 64); g.fillStyle = '#33261d'; g.fillRect(i * 8 + 6, 0, 2, 64); } }, true);
  slats.repeat.set(6, 1);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(14.2, 5.3, 0.35), lambert({ map: slats })); wall.position.set(-81.6, 3.7, -224.9); wall.castShadow = wall.receiveShadow = true; scene.add(wall);
  kit.box('#54392a', -81.5, 219.6, 0, 13.6, 0.16, 1.1);          // the front edge of the stage
  const words = canvasTexture(1024, 128, (g) => { g.fillStyle = '#c8202f'; g.font = '700 124px Overpass, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('AIA CANOPY', 512, 72, 1010); });
  const letters = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 1.2), new THREE.MeshBasicMaterial({ map: words, alphaTest: 0.5, side: THREE.DoubleSide })); letters.position.set(-81.6, 6.95, -224.75); letters.userData.tree = true; scene.add(letters);
  // Behind the stage: the dark back wall with the plaza's name, the Global Lounge and a terrace with a low wall and steel rails.
  kit.box('#7d8083', -81.6, 225.25, 0, 14.2, 0.3, 6.4);
  const plate = (text, w, h, x, y, z, turn, color) => {
    const map = canvasTexture(1024, 96, (g) => { g.fillStyle = color; g.font = '700 84px Overpass, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 512, 52, 1010); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, alphaTest: 0.5 })); m.position.set(x, z, -y); m.rotation.y = turn; m.userData.tree = true; scene.add(m);
  };
  plate('NORTH SPINE PLAZA', 8, 0.75, -80.6, 225.42, 2.6, Math.PI, '#1e2022');
  kit.box('#6b4232', -71.72, 222.6, 0, 0.22, 8.2, 3.3); kit.box('#f0f0ec', -71.8, 222.6, 3.3, 0.5, 8.4, 0.16);
  kit.box('#22282b', -71.86, 221.4, 0.05, 0.06, 2.3, 2.5); kit.box('#b9bec0', -71.9, 221.4, 0.05, 0.05, 0.08, 2.5); kit.box('#2c3a40', -71.86, 224.6, 1.15, 0.06, 3, 1.4);
  plate('GLOBAL LOUNGE', 3.2, 0.42, -71.9, 224.6, 0.75, -Math.PI / 2, '#f4f1ea');
  const guard = (x0, y0, x1, y1) => {
    const l = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0);
    kit.box('#a9a49a', (x0 + x1) / 2, (y0 + y1) / 2, 0, l, 0.3, 0.55, a);
    for (const h of [0.75, 0.93, 1.12]) kit.bar('#b7bcbe', [x0, y0, h], [x1, y1, h], h > 1 ? 0.07 : 0.035);
    for (let i = 0; i <= Math.round(l / 1.8); i++) { const k = i / Math.round(l / 1.8); kit.box('#b7bcbe', x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, 0.5, 0.05, 0.05, 0.64); }
  };
  guard(-84, 232.8, -70.4, 232.8);
  // The tall white block with two louvred strips. The real wall carries the OneNTU mural; this one has a pattern of our own.
  for (const y of [207, 211.8]) for (let h = 7.6; h < 16.5; h += 0.34) kit.box('#83827c', -66.56, y, h, 0.1, 0.95, 0.2);
  const art = canvasTexture(1024, 192, (g) => {
    g.fillStyle = '#f1f1ed'; g.fillRect(0, 0, 1024, 192); g.lineWidth = 16; g.lineCap = 'round';
    for (const [c, k] of [['#7cc7ec', 0], ['#efa9d8', 22]]) { g.strokeStyle = c; g.beginPath(); g.moveTo(-20, 150 - k); g.bezierCurveTo(300, 10 + k, 620, 230 - k, 1050, 50 + k); g.stroke(); }
    for (let i = 0; i < 17; i++) {
      const x = 40 + i * 59, y = 44 + ((i * 53) % 104), r = 22 + (i % 4) * 8, t = i * 1.3, f = ['#5a3fa8', '#2f9a78', '#ee7a34', '#f2c43c', '#e0486f', '#2f6fc0'];
      const p = (a, q = r) => [x + Math.cos(t + a) * q, y + Math.sin(t + a) * q], fill = (c, ...v) => { g.fillStyle = c; g.beginPath(); v.forEach((w) => g.lineTo(...w)); g.fill(); };
      if (i % 3 === 2) fill(f[i % 6], p(0), p(2.1), p(4.2)); else for (let k = 0; k < 3; k++) fill(f[(i + k) % 6], [x, y], p(k * 2.094), p(k * 2.094 + 1.047), p(k * 2.094 + 2.094));
    }
  });
  const mural = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 2.2), lambert({ map: art })); mural.rotation.y = -Math.PI / 2; mural.position.set(-66.58, 3.6, -209.4); scene.add(mural);
}
// Planting beds with timber benches round them, on the deck under the roof, and the double lamps of the deck.
function deckGardens(campus, { kit, bush, LEAF }) {
  const Z = 4.3;
  campus.gardens.forEach(([x0, y0, x1, y1], n) => {
    const x = (x0 + x1) / 2, y = (y0 + y1) / 2, w = x1 - x0, d = y1 - y0;
    kit.box('#f0f0ec', x, y, Z, w - 0.9, d - 0.9, 0.62); kit.box('#7a5642', x, y, Z + 0.36, w, d, 0.1); kit.box('#5b3f30', x, y, Z, w - 0.5, d - 0.5, 0.36); kit.box('#4a7a38', x, y, Z + 0.6, w - 1.2, d - 1.2, 0.06);
    for (let i = 0; i < 9; i++) bush(kit, x0 + 1.2 + ((i * 0.618) % 1) * (w - 2.4), y0 + 1.1 + (i / 8) * (d - 2.2), Z + 0.6, 0.65 + ((i * 7 + n) % 5) * 0.12, i + n);
    for (const v of [y - 2.3, y + 2.3]) { kit.bar('#75604b', [x, v, Z + 0.5], [x, v, Z + 1.6], 0.14); kit.add(LEAF, '#3f7d36', x, v, Z + 3.4, 0.85, 2.3, 0.85, v); kit.add(LEAF, '#4f8f3a', x + 0.2, v + 0.15, Z + 2.7, 0.95, 1.4, 0.95, v + 2); }
  });
  for (const x of [-48.5, -26]) for (const y of [112, 94, 60, 40, 20, 0]) {
    kit.bar('#23292d', [x, y, Z], [x, y, Z + 3.9], 0.11); kit.bar('#23292d', [x - 0.65, y, Z + 3.8], [x + 0.65, y, Z + 3.8], 0.08);
    for (const o of [-0.65, 0.65]) { kit.box('#f3efdf', x + o, y, Z + 3.84, 0.26, 0.26, 0.4); kit.box('#23292d', x + o, y, Z + 4.24, 0.4, 0.4, 0.07); }
  }
}

// Lee Wee Nam Library: a ring of white and dark spokes round a smaller round roof.
function libraryRing(campus, { kit, CYL }) {
  const x = -38, y = 222, Z = 21.9, n = 56;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    if (s < -0.12) continue;                                   // the south side is joined to the spine
    kit.bar('#f0f1ee', [x + c * 15, y + s * 15, Z + 0.5], [x + c * 32, y + s * 32, Z + 0.1], 1.5, null, 0.5);
    kit.bar('#4a5660', [x + Math.cos(a + 0.056) * 15.5, y + Math.sin(a + 0.056) * 15.5, Z + 0.15], [x + Math.cos(a + 0.056) * 31.5, y + Math.sin(a + 0.056) * 31.5, Z - 0.1], 1.4, null, 0.3);
  }
  for (let i = 0; i < 40; i++) {
    const a = -0.13 + (i / 40) * (Math.PI + 0.26), b = -0.13 + ((i + 1) / 40) * (Math.PI + 0.26);
    kit.bar('#f3f4f1', [x + Math.cos(a) * 32.8, y + Math.sin(a) * 32.8, Z + 0.4], [x + Math.cos(b) * 32.8, y + Math.sin(b) * 32.8, Z + 0.4], 1.5, null, 0.9);
  }
  kit.add(CYL, '#c9c4bb', x, y, Z + 0.7, 13.4, 1.6, 13.4); kit.add(CYL, '#eff0ed', x, y, Z + 0.35, 14.4, 1.2, 14.4);
}

// ---- Yunnan Garden, the lake and the Chinese Heritage Centre -------------------------
function heritageGround(campus, { scene, kit, canvasTexture, bush }) {
  // The university motto, set in white characters on the lawn.
  const words = '自强不息力求上进', from = [313, -258], to = [379, -203], turn = Math.atan2(to[1] - from[1], to[0] - from[0]);
  [...words].forEach((w, i) => {
    const k = (i + (i > 3 ? 0.7 : 0)) / 7.7, x = from[0] + (to[0] - from[0]) * k, y = from[1] + (to[1] - from[1]) * k;
    const map = canvasTexture(128, 128, (g) => { g.clearRect(0, 0, 128, 128); g.fillStyle = '#ffffff'; g.font = '700 112px "Noto Sans SC", "PingFang SC", "Microsoft YaHei", "WenQuanYi Zen Hei", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(w, 64, 68); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map, alphaTest: 0.4 }));
    m.position.set(x, Math.max(...[[0, 0], [2, 2], [-2, 2], [2, -2], [-2, -2]].map(([a, b]) => campus.land(x + a, y + b))) + 0.1, -y); m.rotation.y = turn; scene.add(m);
  });
  // White lines along the ridges and hips of the slate roof.
  const b = campus.buildings.find((q) => q.style === 'heritage'); if (!b) return;
  const a = turnTo(39.6), at = (u, v, h) => [312.2 + u * Math.cos(a) - v * Math.sin(a), -187.5 + u * Math.sin(a) + v * Math.cos(a), h];
  for (const [u0, u1] of [[-50, -13], [13, 50]]) { kit.bar('#eceae2', at(u0, 0, b.top + 5.2), at(u1, 0, b.top + 5.2), 0.5, null, 0.5); for (const u of [u0, u1]) kit.bar('#eceae2', at(u, -4, b.top + 3.2), at(u, 4, b.top + 3.2), 0.5, null, 0.5); }
  for (let i = 0; i < 16; i++) { const u = -46 + i * 6.1; if (Math.abs(u) > 12) { const [x, y] = at(u, -14, 0); bush(kit, x, y, campus.land(x, y), 1, i); } }
}
// A round, pale gold roof on slim columns, standing over the edge of the lake.
function lakePavilion(campus, { kit, CYL }) {
  const x = 397, y = -161, foot = Math.max(campus.land(388, -168), campus.land(x, y)) + 0.35;
  kit.add(CYL, '#c8bfae', x, y, foot - 0.6, 12, 1.3, 12);
  kit.add(CYL, '#d8cda0', x, y, foot + 5, 12.6, 0.35, 12.6); kit.add(CYL, '#efe9d2', x, y, foot + 4.8, 12.8, 0.2, 12.8);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; kit.add(CYL, '#e9e6dc', x + Math.cos(a) * 10.6, y + Math.sin(a) * 10.6, foot + 2.4, 0.2, 4.9, 0.2); }
}

// ---- Round the Administration Building and the School of Biological Sciences -----------
function adminWalk(campus, { scene, canvasTexture, kit, CYL, hip }) {
  // The big round white canopy where the walkways meet
  const x = -51, y = -111, z = campus.height(x, y);
  kit.add(CYL, '#f1f0ea', x, y, 5.6, 10.6, 0.4, 10.6); kit.add(CYL, WHITE, x, y, (z + 5.6) / 2, 0.55, 5.6 - z, 0.55); kit.add(CYL, PALE, x, y, 5.95, 1.8, 0.35, 1.8);
  // The glass dome of the Nanyang Executive Centre
  const nec = campus.buildings.find((b) => b.name === 'Nanyang Executive Center');
  if (nec) {
    const Z = nec.top, low = -12;                   // the hotel wing; the round hall and the front wings are lower
    kit.add(CYL, '#e4ddd0', 731, 640, low + 0.9, 18, 1.8, 18); kit.add(DOME, '#6f8f98', 731, 640, low + 1.8, 16, 5.5, 16); kit.add(CYL, '#b8b4a8', 731, 640, low + 7, 4.5, 0.9, 4.5); kit.add(DOME, '#8fb4bb', 731, 640, low + 7.3, 3.8, 1.8, 3.8);
    for (let i = 0; i < 20; i++) {                 // white ribs over the glass
      const a = (i / 20) * Math.PI * 2, at = (r) => [731 + Math.cos(a) * r, 640 + Math.sin(a) * r, low + 1.95 + 5.5 * Math.sqrt(1 - (r / 16) ** 2)];
      kit.bar(WHITE, at(15.9), at(12), 0.22); kit.bar(WHITE, at(12), at(4.6), 0.22);
    }
    for (const [x, y, l, w, a] of [[787, 620, 20, 9.5, -0.09], [737, 616, 15, 6, -0.33], [706, 627, 14, 7.5, -0.3]]) hip({ x, y, l, w, a }, x > 760 ? Z : low, x > 760 ? 3.4 : 2.4);
    for (const [x, y] of [[764, 619], [806, 630]]) { kit.add(CYL, '#efe9de', x, y, (nec.ground + Z + 4) / 2, 4.2, Z + 4 - nec.ground, 4.2); kit.add(CYL, '#cfc7b8', x, y, Z + 4.1, 4.5, 0.3, 4.5); }
  }
  // Hall 2's canteen: a glass lantern on the roof, and a terrace with small timber roofs
  const hall2 = campus.buildings.find((b) => b.roof && Math.hypot(b.rings[0][0][0] - 648, b.rings[0][0][1] - 253) < 40 && b.style === 'hall');
  if (hall2) hip({ x: 648, y: 264, l: 3.4, w: 3.3, a: 0.5 }, hall2.top + 5, 3.2, '#5f8794');
  for (const [px, py] of [[690, 243], [680, 238]]) {
    const f = campus.land(px, py); hip({ x: px, y: py, l: 3.2, w: 3.1, a: 0.5 }, f + 3.1, 2.4, '#b58a63');
    for (const [u, v] of [[-2.6, -2.6], [2.6, -2.6], [2.6, 2.6], [-2.6, 2.6]]) kit.box('#8a6a4c', px + u, py + v, f, 0.22, 0.22, 3.2);
  }
  // North Hill: rows of square frames on the roof of the big low block
  for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) {
    const a = -0.72, x = 829 + i * 9.4 * Math.cos(a) - j * 11 * Math.sin(a), y = 852.5 + i * 9.4 * Math.sin(a) + j * 11 * Math.cos(a), b = campus.buildings.find((o) => o.colour === '#b5b0a5');
    if (b) { kit.box('#cfcabf', x, y, b.top, 8, 9.4, 0.9, a); kit.box('#a5a195', x, y, b.top + 0.9, 6.8, 8.2, 0.05, a); }
  }
  // Hall 5: round cream stair towers in the narrow yards
  for (const [x, y] of [[711.6, -74], [689, -93], [734, -97.7], [714.5, -112], [634.6, -132.5], [613, -145], [659, -151], [639, -165.5]]) {
    const f = campus.land(x, y), top = Math.max(...campus.buildings.filter((b) => Math.hypot(b.rings[0][0][0] - x, b.rings[0][0][1] - y) < 60 && b.top - b.ground > 9).map((b) => b.top));
    kit.add(CYL, '#efe8d9', x, y, (f + top + 1.6) / 2, 2.3, top + 1.6 - f, 2.3); kit.add(CYL, '#d9d0bf', x, y, top + 1.7, 2.5, 0.25, 2.5);
  }
  // Covered walks with tiled roofs on red columns between the blocks of Halls 8 to 11 and 15
  for (const [ax, ay, bx, by, post = '#b9604e', tile = '#9a5f4c'] of [[457.5, 959.5, 478.7, 956.4], [587, 1023, 593, 1014], [185.8, 817, 189, 799, '#f0eadf', '#a5533e']]) {
    const l = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax), f = Math.max(...[0, 0.25, 0.5, 0.75, 1].map((t) => campus.height(ax + (bx - ax) * t, ay + (by - ay) * t))), n = Math.max(1, Math.round(l / 4.5));
    hip({ x: (ax + bx) / 2, y: (ay + by) / 2, l: l / 2, w: 1.5, a }, f + 3.1, 1.1, tile);
    for (let i = 0; i <= n; i++) for (const v of [-1.5, 1.5]) {
      const x = ax + ((bx - ax) * i) / n - v * Math.sin(a), y = ay + ((by - ay) * i) / n + v * Math.cos(a), g = campus.land(x, y);
      kit.box(post, x, y, g, 0.3, 0.3, f + 3.1 - g, a);
    }
  }
  // White stair towers at the corners of the halls
  for (const [x, y, a, low, top] of campus.lifts) {
    kit.box('#f2ece1', x, y, low, 5.6, 5.6, top - low, a); kit.box('#dcd3c4', x, y, top, 6, 6, 0.35, a);
    const paint = y > 700 && y < 830 && x < 100 ? '#efc393' : y > 750 && y < 900 && x > 100 && x < 210 ? '#8a4263' : null;       // Halls 14 and 15: a wide band of colour round the middle
    if (paint) kit.box(paint, x, y, low + (top - low) * 0.45, 5.68, 5.68, (top - low) * 0.32, a);
    for (let h = low + 5; h < top - 4; h += 3.3) kit.box('#54656c', x, y, h, 1.1, 5.7, 1.5, a);
  }
  {                                                               // the name over the porch of the Student Services Centre
    const map = canvasTexture(1024, 96, (g) => { g.fillStyle = '#2b3f94'; g.font = '700 84px Overpass, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Student Services Centre', 512, 54); }), t = 0.204;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 1.08), new THREE.MeshLambertMaterial({ map, transparent: true, alphaTest: 0.3 })), x = 232.9, y = 0.05;
    sign.position.set(x, campus.land(233.6, -3.2) + 4.68, -y); sign.rotation.y = Math.PI + t; scene.add(sign);
  }
  // Round canopies on the covered walk by the Student Services Centre
  for (const [cx, cy, r] of [[217, 81, 5.5], [244, -116, 5]]) { const f = campus.height(cx, cy); kit.add(CYL, '#f1f0ea', cx, cy, f + 4, r, 0.3, r); kit.add(CYL, WHITE, cx, cy, f + 2, 0.3, 4, 0.3); }
  // The round pavilion on the lawn of the School of Biological Sciences
  const f = campus.land(-222, -90); kit.add(CYL, '#d9cfbf', -222, -90, f + 0.05, 10.2, 0.3, 10.2); kit.add(CYL, '#efe9de', -222, -90, f + 4.4, 8.4, 0.5, 8.4);
  for (let i = 0; i < 10; i++) { const a = i * 0.628; kit.add(CYL, WHITE, -222 + Math.cos(a) * 7.6, -90 + Math.sin(a) * 7.6, f + 2.2, 0.2, 4.4, 0.2); }
  // The brown canopy of leaf-like plates in the yard of Academic Block North
  const base = campus.land(102, 129), h = 2.6;
  for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) {
    const u = 102 + i * 5 + (j % 2 ? 2.5 : 0), v = 128.5 + j * 4.6;
    if (((u - 102) / 17) ** 2 + ((v - 128.5) / 12.5) ** 2 > 1) continue;
    kit.add(CYL, (i + j) % 2 ? '#a5694c' : '#b27a5a', u, v, h + ((i + j) % 2 ? 0.25 : 0), 3.3, 0.2, 3.3);
    if ((i + j) % 2) kit.box('#2f3846', u, v, h + 0.4, 3.6, 3.6, 0.08, 0.6); else kit.box('#7d5a48', u, v, base, 0.3, 0.3, h - base);
  }
}
// Plants on the lower roofs in the middle of the long blocks.
function gardens(campus, { kit, bush, box }) {
  for (const b of campus.buildings) {
    if (b.colour !== '#8a7a68') continue;
    const m = box(b.rings[0]), at = (u, v) => [m.x + u * Math.cos(m.a) - v * Math.sin(m.a), m.y + u * Math.sin(m.a) + v * Math.cos(m.a)];
    for (const u of [m.l - 2, m.l - 4.4]) for (const s of [-1, 1]) for (const v of [-1, 1]) bush(kit, ...at(s * u, v * (m.w - 1.4)), b.top + 0.3, 1.4, Math.round(u + s + v));
    for (let u = -m.l + 12; u < m.l - 8; u += 9) kit.box('#c9c0b2', ...at(u, 0), b.top, 1.2, 1.2, 0.5, m.a);
  }
}

// ---- Sports and Recreation Centre -----------------------------------------------------
// Tents with peaks: a square of white cloth pulled up in the middle.
function tent(kit, x, y, w, d, foot, high, turn) {
  const c = Math.cos(turn), s = Math.sin(turn), at = (u, v, h) => [x + u * c - v * s, y + u * s + v * c, h];
  for (const u of [-w / 2, w / 2]) for (const v of [-d / 2, d / 2]) kit.bar('#d6d9d8', at(u, v, foot), at(u, v, high), 0.16);
  kit.add(CONE, '#f4f3ee', x, y, high + 0.9, w * 0.72, 1.8, d * 0.72, turn);
}
const DOME = new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2);
const CONE = new THREE.CylinderGeometry(0.16, 1, 1, 4, 1, true).rotateY(Math.PI / 4).scale(0.98, 1, 0.98);
function sportsCentre(campus, { kit }) {
  courtThings(campus, kit);
  const a = turnTo(75.6), at = (x, y) => campus.land(x, y);
  for (let i = 0; i < 9; i++) { const u = (i - 4) * 5.2, x = 768.5 + u * Math.cos(a), y = 409 + u * Math.sin(a); tent(kit, x, y, 5, 8.5, at(x, y), at(x, y) + 3.6, a); }
  for (let i = 0; i < 3; i++) { const x = 744 + i * 6, y = 388 - i * 1.6; tent(kit, x, y, 6, 8, at(x, y), at(x, y) + 3.6, a); }
  for (const s of [-1, 1]) goal(kit, 830 + s * 50 * 0.282, 425 + s * 50 * 0.959, at(830 + s * 50 * 0.282, 425 + s * 50 * 0.959), turnTo(73.6), 7.3);
}
function goal(kit, x, y, z, turn, wide, high = 2.4) {        // turn: the direction of the pitch
  const p = (v, h, u = 0) => [x + u * Math.cos(turn) - v * Math.sin(turn), y + u * Math.sin(turn) + v * Math.cos(turn), z + h];
  kit.bar('#f7f7f5', p(-wide / 2, 0), p(-wide / 2, high), 0.12); kit.bar('#f7f7f5', p(wide / 2, 0), p(wide / 2, high), 0.12); kit.bar('#f7f7f5', p(-wide / 2, high), p(wide / 2, high), 0.12);
}

// ---- National Institute of Education -----------------------------------------------------
function education(campus, { scene, kit, toMesh, bucket, lambert }) {
  // A white tent with four peaks over the courts
  const x0 = -320.5, x1 = -265.5, y0 = 541, y1 = 577, foot = campus.land(-293, 559), N = 44, M = 30, cloth = bucket();
  const peaks = [[-303, 550], [-282, 550], [-303, 566], [-282, 566]];
  const high = (x, y) => foot + 5.4 + Math.max(...peaks.map(([px, py]) => 6.2 * Math.exp(-Math.hypot(x - px, (y - py) * 1.15) / 4.6)));
  for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const x = x0 + ((x1 - x0) * i) / N, y = y0 + ((y1 - y0) * j) / M; cloth.pos.push(x, high(x, y), -y); cloth.uv.push(0, 0); }
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const k = j * (N + 1) + i; cloth.idx.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1); }
  scene.add(toMesh(cloth, lambert({ color: '#f5f3ec', side: THREE.DoubleSide, emissive: '#f5f3ec', emissiveIntensity: 0.15 }), { cast: true }));
  for (const [x, y] of peaks) kit.bar(WHITE, [x, y, foot], [x, y, foot + 11.8], 0.35);
  for (const x of [x0, (x0 + x1) / 2, x1]) for (const y of [y0, y1]) kit.bar(WHITE, [x, y, foot], [x, y, foot + 5.6], 0.28);
}

// ---- The Jurong Region Line ----------------------------------------------------------------
// Two stations have part of their curved grey roof. The one on Nanyang Crescent is still a pit.
function stations(campus, { scene, kit, toMesh, bucket, lambert }) {
  for (const [x, y, long, wide, turn] of [[601, 899, 100, 27, 61], [-291, -272, 92, 28, -69]]) {
    const b = campus.buildings.filter((q) => q.style === 'station').sort((p, q) => Math.hypot(p.rings[0][0][0] - x, p.rings[0][0][1] - y) - Math.hypot(q.rings[0][0][0] - x, q.rings[0][0][1] - y))[0];
    if (!b) continue;
    const a = turnTo(turn), at = (u, v, h) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a), h], roof = bucket(), deck = b.top;
    const arch = (v) => deck + 7.6 + 3.4 * (1 - (v / (wide / 2)) ** 2);
    for (const [u0, u1, up] of [[-long / 2, long * 0.14, 0], [long * 0.14, long / 2, 0.8]]) for (let i = 0; i < 14; i++) {
      const v0 = (i / 14 - 0.5) * wide, v1 = ((i + 1) / 14 - 0.5) * wide, k = roof.pos.length / 3;
      for (const [u, v] of [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]) { const p = at(u, v, arch(v) + up); roof.pos.push(p[0], p[2], -p[1]); roof.uv.push(u / 4, v / 4); }
      roof.idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    scene.add(toMesh(roof, lambert({ color: '#979ca0', side: THREE.DoubleSide }), { cast: true }));
    for (let u = -long / 2 + 3; u < long / 2; u += 10.5) for (const s of [-1, 1]) kit.bar('#c4c7c6', at(u, s * (wide / 2 - 1), deck), at(u, s * (wide / 2 - 1), deck + 7.9), 0.5);
  }
  // The pit: concrete walls and beams across it, and hoardings round it: green with concrete barriers towards Nanyang Drive, white elsewhere.
  const [east, north] = [Math.cos(turnTo(26)), Math.sin(turnTo(26))], z = (x, y) => campus.land(x, y);
  for (const [x, y, n] of [[-84, 312, 5], [-62, 322, 5], [-46, 331, 5], [2, 353, 6]]) for (let i = 0; i < n; i++) {
    const cx = x + i * 3.4 * east, cy = y + i * 3.4 * north, h = z(cx, cy) + 0.3;
    kit.bar('#ddd6c8', [cx + 9 * north, cy - 9 * east, h], [cx - 9 * north, cy + 9 * east, h], 1.1, null, 0.8);
  }
  const inPit = (r, x, y) => { let hit = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) hit = !hit; return hit; };
  for (const rings of campus.ground.dirt ?? []) rings[0].forEach((p, i) => {
    const q = rings[0][(i + 1) % rings[0].length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(l / 6));
    for (let k = 0; k < n; k++) { const x = p[0] + ((q[0] - p[0]) * (k + 0.5)) / n, y = p[1] + ((q[1] - p[1]) * (k + 0.5)) / n; const a = Math.atan2(q[1] - p[1], q[0] - p[0]), out = [x + 0.5 * 5, y - 0.87 * 5], drive = !campus.ground.dirt.some((r) => inPit(r[0], ...out)) && Math.abs(Math.sin(a - turnTo(29))) < 0.35;
      kit.box(drive ? '#1f5d42' : '#e6e8e6', x, y, z(x, y) - 0.6, l / n, 0.12, 3, a); if (drive) for (const u of [-1.5, 1.5]) kit.box('#d3d4d0', x + 0.45 + Math.cos(a) * u, y - 0.78 + Math.sin(a) * u, z(x + 0.45, y - 0.78), 2.85, 0.5, 0.85, a); }
  });
  for (const [x, y, c] of [[-20, 345, '#e0a92c'], [30, 372, '#c8482e']]) {     // cranes
    const g = z(x, y); kit.box(c, x, y, g, 4.4, 3, 2.6, 0.5); kit.bar(c, [x, y, g + 2], [x + 14, y + 9, g + 26], 0.6); kit.bar('#3a3f42', [x + 14, y + 9, g + 26], [x + 14, y + 9, g + 8], 0.08);
  }
}

// ---- Tracks, courts and pitches --------------------------------------------------------------
// drape lays a flat shape on the hill. Called while the ground is being built.
export function sportsGround(campus, drape) {
  const strips = (line, wide = 0.1) => line.slice(1).flatMap((q, i) => {
    const p = line[i], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 0.05) return [];
    const nx = (-(q[1] - p[1]) / l) * wide, ny = ((q[0] - p[0]) / l) * wide;
    return [[[[p[0] - nx, p[1] - ny], [q[0] - nx, q[1] - ny], [q[0] + nx, q[1] + ny], [p[0] + nx, p[1] + ny]]]];
  });
  const by = new Map(), put = (color, order, shape) => { const k = `${order}${color}`; if (!by.has(k)) by.set(k, [color, order, []]); by.get(k)[2].push(...shape); };
  const TURF = ['#2f7a4c', '#356b48'];                       // lies on top of its red border
  for (const [color, shape] of campus.pads) put(color, TURF.includes(color) ? 12 : 11, shape);
  put('#8f4a3c', 11, campus.track); put('#8f4a3c', 12, campus.trackEnd);
  const white = campus.lanes.flatMap((l) => strips(l, 0.06)).concat(campus.lines.flatMap((l) => strips(l)));
  for (const [x, y, long, wide, deg, sport, inside] of campus.courts) {
    const a = turnTo(deg), at = (u, v) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)], L = long / 2, W = wide / 2;
    const box = (u0, v0, u1, v1) => [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], ring = (r) => [...r, r[0]];
    const arc = (cu, r, from, to, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const b = turnTo(from + ((to - from) * i) / n); return at(cu + r * Math.cos(b), r * Math.sin(b)); });
    const line = (...pts) => white.push(...strips(pts, 0.05)), red = inside === '#2b4268' ? '#9c4b40' : null;
    put(inside, 13, [[box(-L, -W, L, W)]]); line(...ring(box(-L, -W, L, W)));
    if (sport === 'basket' || sport === 'half') for (const s of sport === 'half' ? [1] : [-1, 1]) {
      const key = box(s * L, -2.45, s * (L - 5.8), 2.45), r = Math.min(6.7, W - 0.7);
      if (red) put(red, 14, [[s > 0 ? key.reverse() : key]]);
      line(...ring(key)); line(...arc(s * (L - 1.5), r, s > 0 ? 90 : -90, s > 0 ? 270 : 90));
      if (sport === 'basket') { line(at(0, -W), at(0, W)); line(...arc(0, 1.8, 0, 360)); if (red) put(red, 14, [[arc(0, 1.8, 0, 337)]]); }
    }
    if (sport === 'tennis') { for (const v of [-0.375 * wide, 0.375 * wide]) line(at(-L, v), at(L, v)); for (const u of [-0.27 * long, 0.27 * long]) line(at(u, -0.375 * wide), at(u, 0.375 * wide)); line(at(-0.27 * long, 0), at(0.27 * long, 0)); }
    if (sport === 'futsal') { line(at(0, -W), at(0, W)); line(...arc(0, 3, 0, 360)); line(...arc(-L, 6, -90, 90)); line(...arc(L, 6, 90, 270)); }
  }
  { const a = turnTo(75.6), c = Math.cos(a), s = Math.sin(a), at = (u, v) => [738 + u * c - v * s, 498 + u * s + v * c];       // lanes on the floor of the 50 m pool
    for (let v = -7.5; v <= 7.5; v += 2.5) put('#1f5f8f', 17, strips([at(-23, v), at(23, v)], 0.14)); }
  for (const [color, order, shapes] of by.values()) drape(shapes, color, order);
  drape(white, '#f1f1ea', 16);
}
// Nets, hoops and goals, which stand on the courts.
function courtThings(campus, kit) {
  for (const [x, y, long, wide, deg, sport] of campus.courts) {
    const a = turnTo(deg), z = campus.land(x, y), at = (u, v) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)];
    if (sport === 'tennis') { kit.box('#2c3a3a', ...at(0, 0), z, 0.05, wide + 1.4, 0.9, a, { transparent: true, opacity: 0.6 }); kit.box('#f4f4f0', ...at(0, 0), z + 0.9, 0.07, wide + 1.4, 0.07, a); }
    if (sport === 'futsal') for (const s of [-1, 1]) goal(kit, ...at(s * long / 2, 0), z, a, 3, 2);
    if (sport === 'basket' || sport === 'half') for (const s of sport === 'half' ? [1] : [-1, 1]) {
      const [px, py] = at(s * (long / 2 + 0.7), 0), [bx, by] = at(s * (long / 2 - 0.9), 0), [hx, hy] = at(s * (long / 2 - 1.3), 0);
      kit.bar('#3c5a86', [px, py, z], [px, py, z + 3.2], 0.2); kit.bar('#3c5a86', [px, py, z + 3.1], [bx, by, z + 3.3], 0.14);
      kit.box('#f2f3f1', bx, by, z + 2.9, 0.06, 1.8, 1.05, a); kit.box('#d0552e', hx, hy, z + 3.02, 0.46, 0.46, 0.05, a);
    }
  }
}

// ---- Beside the roads ---------------------------------------------------------------------------
// Green site fences, hedges, crash barriers, and the striped poles with orange globes at zebra crossings.
function roadside(campus, { scene, kit, toMesh, bucket, lambert, CYL }) {
  const fence = bucket(), hedge = bucket(), z = (p) => campus.land(p[0], p[1]);
  const quad = (b, p, q, l0, h0, l1, h1) => { const k = b.pos.length / 3; b.pos.push(p[0], l0, -p[1], q[0], l1, -q[1], q[0], h1, -q[1], p[0], h0, -p[1]); b.uv.push(0, 0, 1, 0, 1, 1, 0, 1); b.idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  for (const [kind, line] of campus.beside) for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], d = line[i], long = Math.hypot(d[0] - a[0], d[1] - a[1]), n = Math.max(1, Math.round(long / 3)), nx = -(d[1] - a[1]) / long, ny = (d[0] - a[0]) / long;
    for (let k = 0; k < n; k++) {
      const at = (t, o = 0) => [a[0] + (d[0] - a[0]) * t + nx * o, a[1] + (d[1] - a[1]) * t + ny * o], p = at(k / n), q = at((k + 1) / n), l = z(p), m = z(q);
      if (kind === 'site') { quad(fence, p, q, l - 0.4, l + 2.7, m - 0.4, m + 2.7); if (k % 2 === 0) kit.box('#9aa19c', ...p, l, 0.1, 0.1, 2.9); }
      else if (kind === 'rail') { kit.bar('#c3c7c8', [...p, l + 0.62], [...q, m + 0.62], 0.08, null, 0.32); kit.box('#a4a9aa', ...p, l, 0.12, 0.12, 0.7); }
      else {
        const h = kind === 'tall' ? 2.5 : 0.95, w = kind === 'tall' ? 0.9 : 0.6, [p0, p1, q0, q1] = [at(k / n, -w), at(k / n, w), at((k + 1) / n, -w), at((k + 1) / n, w)];
        quad(hedge, p0, q0, l - 0.4, l + h, m - 0.4, m + h); quad(hedge, q1, p1, m - 0.4, m + h, l - 0.4, l + h);
        const c = hedge.pos.length / 3; for (const [v, y] of [[p0, l], [q0, m], [q1, m], [p1, l]]) { hedge.pos.push(v[0], y + h, -v[1]); hedge.uv.push(0, 0); } hedge.idx.push(c, c + 1, c + 2, c, c + 2, c + 3);
      }
    }
  }
  scene.add(toMesh(fence, lambert({ color: '#1f6b4a', side: THREE.DoubleSide }), { cast: true }));
  const green = toMesh(hedge, lambert({ color: '#4c7f35', side: THREE.DoubleSide }, 'leaf'), { cast: true }); green.userData.tree = true; scene.add(green);
  for (const [x, y, turn] of campus.lamps) {                    // street lamps: a tall grey pole with a short arm over the road
    const h = z([x, y]) - 0.2, tip = [x + Math.cos(turn) * 1.9, y + Math.sin(turn) * 1.9, h + 8.9];
    kit.bar('#b4b9ba', [x, y, h], [x, y, h + 8.2], 0.15); kit.bar('#b4b9ba', [x, y, h + 8.2], tip, 0.1); kit.box('#d9dcda', tip[0], tip[1], tip[2] - 0.06, 0.8, 0.3, 0.12, turn);
  }
  for (const p of campus.poles) {
    const h = z(p);
    for (let i = 0; i < 6; i++) kit.add(CYL, i % 2 ? '#f2f2ee' : '#25282b', ...p, h + 0.22 + i * 0.44, 0.06, 0.44, 0.06);
    kit.add(CYL, '#f0a02a', ...p, h + 2.8, 0.17, 0.32, 0.17);
  }
}
