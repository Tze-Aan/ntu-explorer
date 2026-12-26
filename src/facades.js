// How the walls of the school and office buildings look, drawn by eye after Street View.
// data/checked.json says which of them were compared with a photo and what is still open.
// Numbers are metres on the map: x east, y north.
export const FACES = {
  'Research Techno Plaza': { wall: 'panels', tint: '#d9dde1', eaves: '#8d9296', part: (p, q) => (p[0] < -205 && q[0] < -205 && Math.min(p[1], q[1]) < -260 && Math.max(p[1], q[1]) > -240 ? 'glass' : null) },
  'SIMTECH Valley Block': { wall: 'redframe', tint: '#f3f3f1', part: (p, q) => (Math.min(p[1], q[1]) > 380 && Math.abs(p[0] - q[0]) > 12 ? 'corrugated' : null), doors: 380 },
  'Sport Hall': { wall: 'plain', tint: '#f0efec', strip: true, fins: ['#dfe0de', 6, 0.5, 0.7] },
  'Wee Kim Wee School of Communication and Information (WKWSCI)': { wall: 'squares', tint: '#f2f3f3' },
  'School of Biological Sciences': { wall: 'ribbons', tint: '#e1e4e7' },
  'New Innovation Centre': { wall: 'slab', tint: '#eeefed', fins: ['#cdd1d3', 4, 0.22, 0.7] },
  'School of Chemical and Biomedical Engineering (SCBE - CBE)': { wall: 'recessed', tint: '#dfe3e8', lift: 4.6 },
  'Lee Kong Chian School of Medicine (Yunan Campus)': { podium: true },
  'The Wave Sport Hall': { wall: 'slats', tint: '#e9e4dc', decks: true },
  'South Spine, road end': { wall: 'lkc', tint: '#e3e3df' },
  'South Spine, road side': { wall: 'slab', tint: '#eeeeea', garage: true },
  'Hall 4, round block': { wall: 'plain', tint: '#f3f4f3', rings: true },
  'Nanyang Executive Center': { wall: 'greenband', tint: '#f3efe6' },
  'Nanyang Executive Center, west wing': { wall: 'greenband', tint: '#f3efe6' },
  'Campus Club House': { wall: 'greenband', tint: '#f3efe6' },
  'University Health Service': { wall: 'hall', tint: '#f4f3ee' },
  'Nanyang Playhouse': { wall: 'piers', tint: '#efe0c4', fins: ['#efe0c4', 6, 1.6, 1.2] },
  '12 Nanyang Hill': { wall: 'plain', tint: '#efe9da' },
  'Student Services Centre': { wall: 'panels', tint: '#eef0f1' },
  'BLK 5 (Physical Education)': { wall: 'piers', tint: '#efe8d8', fins: ['#efe8d8', 5, 0.9, 1.3] },
  'BLK 7 (Science)': { wall: 'piers', tint: '#efe8d8', fins: ['#efe8d8', 5, 0.7, 0.9] },
  'BLK 3 (Arts)': { wall: 'piers', tint: '#efe8d8', fins: ['#efe8d8', 5, 0.7, 0.9] },
  'BLK 2 (Education)': { wall: 'piers', tint: '#efe8d8', fins: ['#efe8d8', 5, 0.7, 0.9] },
  'BLK 1 (Administration)': { wall: 'piers', tint: '#efe8d8', fins: ['#efe8d8', 5, 0.7, 0.9] },
  // The long curved side towards Nanyang Link is blue glass above a white ground floor.
  'School of Physical and Mathematical Sciences': { tint: '#f1f2f0', part: (p, q) => (p[1] < -395 && q[1] < -395 && p[0] > 15 && p[0] < 112 ? 'glass' : null), foot: '#eceeed', lobby: { glass: [[19.1, -407.0], [22.7, -408.3], [25.4, -410.1], [27.4, -413.0], [28.3, -415.4]], stone: [[28.3, -415.4], [25.4, -418.2]], tall: 6.6 } },
};
FACES['Nanyang Business School at Wee Cho Yaw Plaza'] = { wall: 'gaia', part: (p, q) => (p[1] > -298 && q[1] > -298 && Math.abs(p[0] - q[0]) > 8 ? 'slits' : null) };
// Buildings without a name, by a point inside them.
const AT = [
  [885, 752, { wall: 'hall', tint: '#f4f3f2', cars: '#8b83b4' }],                 // Nanyang Meadows: violet lower walls above open parking
  [873, 754, { wall: 'hall', tint: '#f4f3f2', cars: '#8b83b4' }],
  [343, 73, { wall: 'hall', tint: '#8ea9b6' }],                                                    // Tan Lark Sye Walk: blue-grey flats
  [726, 1172, { wall: 'corrugated', tint: '#8fa592' }],                                            // sheds behind a green metal fence
];
const inside = (r, x, y) => { let odd = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) odd = !odd; return odd; };
export const face = (b) => AT.find(([x, y]) => inside(b.rings[0], x, y))?.[2] ?? FACES[b.name] ?? null;

// One storey of wall on a 256 x 256 picture, 4 m wide. pane draws glass, lines draws upright bars.
export const PATTERNS = {
  panels(g, pane, lines) {                     // metal panels, wide blue windows under a dark ledge
    g.strokeStyle = 'rgba(50,60,72,.3)'; g.lineWidth = 2; for (const y of [0, 64, 192]) for (const x of [0, 128]) g.strokeRect(x, y, 128, y === 64 ? 128 : 64);
    pane(52, 76, 152, 104, '#4f86c0', '#1f3a5c'); lines([100, 152], 4, 76, 104, '#28323b'); g.fillStyle = '#3c444b'; g.fillRect(44, 64, 168, 12);
  },
  ribbons(g, pane, lines) {                    // grey metal panels, one long dark blue window all along
    g.strokeStyle = 'rgba(50,60,72,.28)'; g.lineWidth = 2; for (const y of [0, 180]) for (const x of [0, 128]) g.strokeRect(x, y, 128, 76);
    pane(0, 84, 256, 92, '#3f6f9c', '#1f3548'); lines([62, 126, 190, 254], 4, 84, 92, '#2b353e'); g.fillStyle = '#c3c8cc'; g.fillRect(0, 74, 256, 9);
  },
  redframe(g, pane, lines) {                   // white frame, pairs of windows and dark red panels
    pane(18, 70, 220, 112, '#7d8f9c', '#3a4751'); lines([18, 72, 126, 180, 230], 8, 70, 112, '#f3f3f1');
    g.fillStyle = '#a2322d'; g.fillRect(80, 70, 46, 112); g.fillRect(188, 126, 42, 56); g.fillStyle = 'rgba(40,50,60,.18)'; g.fillRect(0, 182, 256, 7);
  },
  recessed(g, pane) {                          // big pale panels over a dark band set deep in the wall
    g.strokeStyle = 'rgba(60,72,90,.28)'; g.lineWidth = 2; for (const y of [0, 48]) for (const x of [0, 64, 128, 192]) g.strokeRect(x, y, 64, 48);
    pane(0, 100, 256, 112, '#2a3540', '#46586a'); g.fillStyle = '#b9c2c9'; g.fillRect(0, 176, 256, 5); g.fillRect(0, 196, 256, 5);
  },
  squares(g, pane) {                           // white wall, small square windows in deep blue
    g.fillStyle = 'rgba(60,70,80,.12)'; g.fillRect(0, 0, 256, 3);
    for (const x of [28, 156]) { pane(x, 88, 74, 76, '#3b78b4', '#1f4468'); g.fillStyle = '#e8ecef'; g.fillRect(x + 35, 88, 4, 76); g.fillRect(x, 124, 74, 4); }
  },
  corrugated(g, pane, lines) { g.fillStyle = 'rgba(30,50,38,.35)'; for (let x = 0; x < 256; x += 16) g.fillRect(x, 0, 6, 256); },
  slats(g, pane, lines) {                      // brown slats between pale timber uprights
    g.fillStyle = '#6f5a3d'; g.fillRect(0, 0, 256, 256); g.fillStyle = 'rgba(30,22,12,.6)'; for (let y = 6; y < 256; y += 21) g.fillRect(0, y, 256, 9);
    lines([0, 128], 8, 0, 256, '#6d6258');
  },
  greenband(g, pane, lines) {                  // plain cream walls with a band of green glass
    pane(20, 84, 216, 76, '#4f8d80', '#234a42'); lines([72, 126, 180], 5, 84, 76, '#e9ece6'); g.fillStyle = 'rgba(60,50,40,.12)'; g.fillRect(0, 0, 256, 3);
  },
  shutters(g) {                                // roller shutters
    g.fillStyle = '#b9b19f'; g.fillRect(0, 0, 256, 256); g.fillStyle = 'rgba(60,50,35,.35)'; for (let y = 0; y < 256; y += 14) g.fillRect(0, y, 256, 4);
  },
  vents(g) { g.fillStyle = '#d6d6d1'; g.fillRect(0, 0, 256, 256); g.fillStyle = 'rgba(70,76,80,.6)'; for (let y = 60; y < 200; y += 12) g.fillRect(8, y, 240, 6); },
  piers(g, pane) {                             // cream concrete, one small dark window between tall piers
    g.fillStyle = 'rgba(70,58,38,.16)'; g.fillRect(0, 0, 256, 5); g.fillRect(0, 210, 256, 4);
    pane(86, 84, 84, 92, '#4c5a63', '#28323a'); g.fillStyle = '#dfe2dd'; g.fillRect(126, 84, 4, 92); g.fillRect(86, 118, 84, 3);
  },
};

// Parts that stick out of the walls: fins, overhanging roofs, columns under a raised floor, porches.
export function facadeParts(b, f, { kit, CYL, land, addWalls, walls, bucket, color, grow, arch }) {
  const ring = b.rings[0], sides = ring.map((p, i) => { const q = ring[(i + 1) % ring.length], dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 1; return { p, len, u: dx / len, v: dy / len, a: Math.atan2(dy, dx) }; });
  const along = (every, out, draw) => { for (const s of sides) { const n = Math.floor(s.len / every); for (let k = 0; k <= n && n > 0; k++) { const t = (k / n) * s.len; draw(s.p[0] + s.u * t + s.v * out, s.p[1] + s.v * t - s.u * out, s); } } };
  if (f.fins) { const [c, every, wide, deep] = f.fins; along(every, deep / 2, (x, y, s) => { const foot = land(x, y); kit.box(c, x, y, foot - 0.3, wide, deep, b.top - foot, s.a); }); }
  if (f.eaves) for (const s of sides) if (s.len > 4) { const m = s.len / 2; kit.box(f.eaves, s.p[0] + s.u * m + s.v * 1, s.p[1] + s.v * m - s.u * 1, b.top + 0.9, s.len + 1.6, 2.4, 0.3, s.a); }
  if (f.lift) {                                // glass set back in the shade on the ground floor, round columns in front
    addWalls(walls.shops ??= bucket(), b.rings.map((r) => grow(r, 0.1)), b.low, (x, y) => land(x, y) + f.lift, color('#8d9aa3'));
    along(8, 0.5, (x, y) => { const foot = land(x, y); kit.add(CYL, '#dfe3e6', x, y, foot + f.lift / 2, 0.55, f.lift + 0.4, 0.55); });
  }
  if (f.garage) {                              // shutters at road level, a band of vents above, tall columns in front
    addWalls(walls.vents ??= bucket(), b.rings.map((r) => grow(r, 0.08)), b.low, (x, y) => land(x, y) + 7.6, color('#ffffff'), { storey: 3.6 });
    addWalls(walls.shutters ??= bucket(), b.rings.map((r) => grow(r, 0.14)), b.low, (x, y) => land(x, y) + 3.8, color('#ffffff'));
    along(8, 0.4, (x, y) => { const foot = land(x, y); kit.box('#dddcd6', x, y, foot - 0.3, 0.9, 0.9, b.top - foot, 0.785); });
  }
  if (f.rings) {                               // two bands of dark windows round the drum, narrow slots in the tall wall above them
    const inner = b.rings.map((r) => grow(r, 0.06));
    for (const [low, high, out] of [[8.6, 7.1, 0.06], [6, 4.9, 0.06]]) addWalls(walls.shops ??= bucket(), out ? inner : b.rings, b.top - low, b.top - high, color('#7c7a74'));
    for (const s of sides) { const m = s.len / 2, x = s.p[0] + s.u * m, y = s.p[1] + s.v * m; for (const [h, tall, out] of [[4.9, 4.9, 1], [7.1, 1, 0.8]]) kit.box('#f1f2f1', x + (s.v * out) / 2, y - (s.u * out) / 2, b.top - h, s.len + 0.3, out, tall, s.a); if (s.len > 3) kit.box('#3f5a70', x + s.v * 1.02, y - s.u * 1.02, b.top - 3.4, 0.7, 0.1, 2.1, s.a); }
  }
  if (f.lobby && !b.over) {                    // glass doors under the round overhang, a dark stone wall beside them
    const strip = (c, pts, out, part) => pts.slice(1).forEach((q, i) => { const p = pts[i], dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy), m = [(p[0] + q[0]) / 2 - (dy / len) * -out, (p[1] + q[1]) / 2 + (dx / len) * -out], foot = land(...m); part(m, len, Math.atan2(dy, dx), foot, c); });
    strip('#4d5f60', f.lobby.glass, 0.4, (m, len, turn, foot, c) => { kit.box(c, m[0], m[1], foot, len + 0.2, 0.2, f.lobby.tall, turn); for (const h of [0.1, 2.6, 4.6]) kit.box('#d5dbd9', m[0], m[1], foot + h, len + 0.2, 0.28, 0.1, turn); for (const k of [-1 / 3, 0, 1 / 3]) kit.box('#d5dbd9', m[0] + Math.cos(turn) * len * k, m[1] + Math.sin(turn) * len * k, foot, 0.1, 0.28, f.lobby.tall, turn); });
    strip('#6e6268', f.lobby.stone, 0, (m, len, turn, foot, c) => kit.box(c, m[0], m[1], foot, len, 0.6, f.lobby.tall, turn));
  }
  if (f.strip) {                               // plain walls, one long dark window under a wide grey roof edge
    addWalls(walls.shops ??= bucket(), b.rings.map((r) => grow(r, 0.08)), b.top - 3.4, b.top - 2, color('#5b6064'));
    for (const s of sides) if (s.len > 6) kit.box('#6f7778', s.p[0] + s.u * s.len / 2 + s.v * 0.5, s.p[1] + s.v * s.len / 2 - s.u * 0.5, b.top - 1.5, s.len + 1, 1.2, 1.9, s.a);
  }
  if (f.doors) for (const s of sides) {        // brown roller doors along the north side, a dark red roof edge above
    const y = s.p[1] + s.v * s.len / 2, x = s.p[0] + s.u * s.len / 2; if (y < f.doors || s.len < 12 || Math.abs(s.u) < 0.6) continue;
    const foot = land(x, y), n = Math.max(1, Math.round(s.len / 11)), w = s.len / n;
    for (let k = 0; k < n; k++) { const t = (k + 0.5) * w, p = [s.p[0] + s.u * t + s.v * 0.15, s.p[1] + s.v * t - s.u * 0.15]; for (let j = 0; j < 5; j++) kit.box(j % 2 ? '#857a6f' : '#91867b', ...p, foot + j * 1.1, w - 0.7, 0.25, 1.08, s.a); }
    kit.box('#7d3142', x + s.v * 0.5, y - s.u * 0.5, b.top - 1.8, s.len, 1, 2, s.a);
  }
  if (f.cars) {                                // open parking on the ground floor: a dark gap behind white piers
    addWalls(walls.plain ??= bucket(), b.rings.map((r) => grow(r, 0.1)), (x, y) => land(x, y) + 3, (x, y) => land(x, y) + 6.4, color(f.cars));
    addWalls(walls.plain ??= bucket(), b.rings.map((r) => grow(r, 0.12)), b.low, (x, y) => land(x, y) + 3, color('#3c3b3a'));
    along(8, 0.4, (x, y, s) => { const foot = land(x, y); kit.box('#f4f3f2', x, y, foot - 0.3, 0.9, 1.1, b.top - foot, s.a); });
  }
  if (f.decks) {                               // two open decks at the foot, timber columns up to the roof
    addWalls(walls.shops ??= bucket(), b.rings.map((r) => grow(r, 0.12)), b.low, (x, y) => land(x, y) + 7.2, color('#6d6a62'));
    for (const s of sides) if (s.len > 3) for (const h of [3.6, 7]) kit.bar('#d9ccb2', [s.p[0] + s.v * 0.9, s.p[1] - s.u * 0.9, land(...s.p) + h], [s.p[0] + s.u * s.len + s.v * 0.9, s.p[1] + s.v * s.len - s.u * 0.9, land(s.p[0] + s.u * s.len, s.p[1] + s.v * s.len) + h], 1.7, null, 0.9);
    along(7, 1.3, (x, y, s) => { const foot = land(x, y); kit.box('#b59a74', x, y, foot - 0.3, 0.5, 0.9, arch(x, y) - foot, s.a); });
  }
  if (f.podium) {                              // grey wall, dark band of windows and a black ledge under the glass
    addWalls(walls.plain ??= bucket(), b.rings.map((r) => grow(r, 0.18)), b.low, (x, y) => land(x, y) + 3.4, color('#a9adb0'));
    addWalls(walls.shops ??= bucket(), b.rings.map((r) => grow(r, 0.12)), b.low, (x, y) => land(x, y) + 6.4, color('#5d666c'));
    for (const s of sides) if (s.len > 3) { const m = s.len / 2, x = s.p[0] + s.u * m, y = s.p[1] + s.v * m; if (Math.abs(land(...s.p) - land(s.p[0] + s.u * s.len, s.p[1] + s.v * s.len)) < 1.2) kit.box('#2b2e30', x + s.v * 0.8, y - s.u * 0.8, land(x, y) + 6.3, s.len, 1.8, 0.4, s.a); }
  }
}
