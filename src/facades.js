// How the walls of the school and office buildings look, drawn by eye after Street View.
// data/checked.json says which of them were compared with a photo and what is still open.
// Numbers are metres on the map: x east, y north.
const long = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 14;
export const FACES = {
  'Research Techno Plaza': { wall: 'panels', tint: '#d9dde1', eaves: '#8d9296', part: (p, q) => (p[0] < -205 && q[0] < -205 && Math.min(p[1], q[1]) < -260 && Math.max(p[1], q[1]) > -240 ? 'glass' : null) },
  'SIMTECH Valley Block': { wall: 'redframe', tint: '#f3f3f1', part: (p, q) => (Math.min(p[1], q[1]) > 380 && Math.abs(p[0] - q[0]) > 12 ? 'corrugated' : null), doors: 380 },
  'Sport Hall': { wall: 'plain', tint: '#f0efec', strip: true, fins: ['#dfe0de', 6, 0.5, 0.7] },
  'Wee Kim Wee School of Communication and Information (WKWSCI)': { wall: 'squares', tint: '#f2f3f3' },
  'School of Biological Sciences': { wall: 'ribbons', tint: '#e1e4e7' },
  'New Innovation Centre': { wall: 'plainband', tint: '#eeefed', ledges: { deep: 0.8, high: 1.5 }, lift: 4.4 },
  'School of Chemical and Biomedical Engineering (SCBE - CBE)': { wall: 'recessed', tint: '#dfe3e8', lift: 4.6, part: (p, q) => (Math.max(p[0], q[0]) < -274 && Math.max(p[1], q[1]) < -22 && !long(p, q) ? 'curtain' : null) },      // a round corner of dark glass
  'Lee Kong Chian School of Medicine (Yunan Campus)': { podium: true, wall: 'steelglass', tint: '#f4f6f7' },
  'The Wave Sport Hall': { wall: 'slats', tint: '#e9e4dc', decks: true },
  'South Spine, road end': { wall: 'lkc', tint: '#e3e3df' },
  'South Spine, road side': { wall: 'slab', tint: '#eeeeea', garage: true },
  'Hall 4, round block': { wall: 'plain', tint: '#f3f4f3', rings: true },
  'Nanyang Executive Center': { wall: 'greenband', tint: '#f3efe6', rounds: [[798.6, 655.3, 5.4], [799.2, 626.9, 5.2]], porches: [{ at: [796.3, 641], wide: 15, deep: 7.6, tall: 4.6, turn: 90, glass: true, sign: 'NANYANG EXECUTIVE CENTRE' }], lobby: { glass: [[792.2, 636], [792.2, 646]], stone: [], tall: 3.6 } },
  'Nanyang Auditorium': { band: { from: 7.4, to: 10.6, below: -11, wall: 'vents' } },
  'Graduate Hall 2': { wall: 'frames', tint: '#c9cbcb' },
  'NTU Administration Building': { part: (p, q) => (Math.min(p[0], q[0]) < -45 && Math.max(p[0], q[0]) < 0 && long(p, q) ? 'glass' : null), porches: [{ at: [-21.6, -100], wide: 28, deep: 5.4, tall: 4, turn: 45 }] },
  'School of Humanities and Social Sciences': { wall: 'screens', tint: '#eff1f2', part: (p, q) => (long(p, q) ? null : 'plain') },
  'Nanyang Executive Center, west wing': { wall: 'plain', tint: '#f3efe6' },
  'Nanyang Executive Center, front wing': { wall: 'plain', tint: '#f3efe6' },
  'Nanyang Executive Center, round hall': { wall: 'plain', tint: '#f3efe6' },
  'Nanyang Executive Center, terrace': { wall: 'greenband', tint: '#f3efe6' },
  'Campus Club House, restaurant': { wall: 'shops', tint: '#5b6064' },
  'Campus Club House': { wall: 'wide', tint: '#ece6d8', porches: [{ at: [735.5, 577.5], wide: 13, deep: 12, tall: 5.2, turn: -42, thick: 1.5, color: '#b9b7b0', round: 0.55 }] },
  'University Health Service': { wall: 'hall', tint: '#f4f3ee' },
  'Nanyang Playhouse': { wall: 'piers', tint: '#efe0c4' },
  '12 Nanyang Hill': { wall: 'plain', tint: '#efe9da' },
  'Student Services Centre': { wall: 'panels', tint: '#eef0f1', part: (p, q) => (Math.min(p[1], q[1]) > -14 && Math.abs(p[0] - q[0]) > 12 ? 'glass' : null),
    blocks: [[251.6, 0.35, 12, 1.2, 23, 11.7], [231.8, -7, 1.4, 6, 23, 11.7]], porches: [{ at: [233.6, -3.2], wide: 25, deep: 6.4, tall: 4, turn: 11.7, thick: 1.3 }] },
  'BLK 5 (Physical Education)': { wall: 'piers', tint: '#efe8d8', part: (p, q) => (p[1] > 515 && q[1] > 515 ? 'plain' : null), fins: ['#efe8d8', 5, 0.9, 1.3] },
  // Nanyang House: long dark windows between yellow ledges and posts on the side towards Nanyang Hill
  'Nanyang House': { part: (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (Math.min(p[1], q[1]) > 498 && Math.max(p[0], q[0]) < 648) return 'plain'; return l > 5 && (p[0] - q[0]) / l < -0.5 ? 'yellow' : null; }, awning: '#8f9496' },
  'Block 54': { part: (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return l > 7 && l < 14 ? 'plain' : null; } },
  'BLK 7 (Science)': { wall: 'piers', tint: '#efe8d8', fins: ['#efe8d8', 5, 0.7, 0.9] },
  'BLK 3 (Arts)': { wall: 'piers', tint: '#efe8d8', fins: ['#efe8d8', 5, 0.7, 0.9] },
  'BLK 2 (Education)': { wall: 'piers', tint: '#efe8d8', fins: ['#efe8d8', 5, 0.7, 0.9] },
  'BLK 1 (Administration)': { wall: 'piers', tint: '#efe8d8', fins: ['#efe8d8', 5, 0.7, 0.9] },
  // The long curved side towards Nanyang Link is blue glass above a white ground floor.
  'School of Physical and Mathematical Sciences': { soffit: true, tint: '#f1f2f0', part: (p, q) => (p[0] < 18 && p[1] < -378 && q[1] < -402 || p[0] < 10 && q[0] < 18 && p[1] < -409 ? 'squares' : p[1] < -395 && q[1] < -395 && p[0] > 15 && p[0] < 100 ? 'skyglass' : p[0] > 70 && p[0] < 78 && q[0] < 45 && q[1] > -330 ? 'curtain' : p[0] < 34 && p[1] > -330 && q[0] < 0 ? 'slatglass' : p[0] > 104 && p[1] < -440 ? (long(p, q) ? 'wide' : 'plain') : null), foot: '#eceeed', lobby: { glass: [[19.1, -407.0], [22.7, -408.3], [25.4, -410.1], [27.4, -413.0], [28.3, -415.4]], stone: [[28.3, -415.4], [25.4, -418.2]], tall: 6.6 } },
};
FACES['Nanyang Business School at Wee Cho Yaw Plaza'] = { wall: 'gaia', part: (p, q) => (Math.abs(p[0] - q[0]) <= 8 ? null : p[1] > -298 && q[1] > -298 ? 'slits' : Math.max(p[1], q[1]) < -455 && q[0] - p[0] > 12 ? 'plain' : null) };
// The first school blocks, N1 to N4 and S1 to S4: open corridors behind long white ledges on every floor of the long sides.
const LEDGES = { tint: '#eff1f2', ledges: true, part: (p, q) => (long(p, q) ? 'corridor' : 'plain') };
for (const name of ['School of Mechnical and Aerospace Engineering', 'College of Computing and Data Science', 'School of Civil and Environmental Engineering', 'Asian School of the Environment',
  'School of Chemical and Biomedical Engineering (SCBE - BIE)', 'School of Electrical and Electronic Engineering (S1)', 'School of Electrical and Electronic Engineering (S2)', 'S2.1', 'S2.2',
  'S. Rajaratnam School of International Studies (S4)', 'Nanyang Business School (S3)']) FACES[name] = LEDGES;
// Block N2 stands on white walls with open parking between them, on the north side.
FACES['Asian School of the Environment'] = { ...LEDGES, stilts: (s) => s.p[1] > 125 && s.len > 14 };
// The academy in the court of S4: two floors of dark glass in white frames below, open corridors above.
// North Hill: grey towers with white uprights in front of dark windows; the narrow sides are plain concrete.
for (const name of ['Blk 19A', 'Blk 19B', 'Blk 20A', 'Blk 20B', 'Blk 21A', 'Blk 21B']) FACES[name] = { wall: 'fingrid', tint: '#d3d8da', part: (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return l < 5.5 ? 'plain' : null; } };
FACES['SAF-NTU Academy'] = { ...LEDGES, glassfoot: 8.2 };
// Buildings without a name, by a point inside them.
const AT = [
  [91, 554, { wall: 'hall', tint: '#f3f1ea', apron: { path: [[60.2, 566.2], [63.4, 569.8], [79.8, 588.3], [84.6, 588.4], [92.2, 597]], tall: 4.8 } }],   // Hall 3: a sandstone wall at the foot of the common block
  [447, 127, { wall: 'wide', tint: '#dfe5e8' }],                                                    // Tan Lark Sye Walk: white and blue-grey, long dark windows
  [327, 28, { wall: 'wide', tint: '#93a1af' }], [345, 72, { wall: 'wide', tint: '#93a1af' }],         // grey flats on Tan Lark Sye Walk
  [185, -202, { wall: 'hall', tint: '#eceeef', part: () => 'plain' }],                              // the plain white block between S3 and the Humanities
  [961, 1188, { wall: 'hall', tint: '#f2f3f1', part: () => 'plain' }], [937, 1172, { wall: 'hall', tint: '#f2f3f1', part: () => 'plain' }],      // low white service houses at the north gate
  [181, -106, LEDGES],                                                                             // Block S3.1
  [344, -34, { wall: 'wide', tint: '#f1efe9' }],                                                   // terrace houses on Tan Lark Sye Walk
  [885, 752, { wall: 'hall', tint: '#f4f3f2', cars: '#8b83b4' }],                 // Nanyang Meadows: violet lower walls above open parking
  [873, 754, { wall: 'hall', tint: '#f4f3f2', cars: '#8b83b4' }],
  [343, 73, { wall: 'hall', tint: '#8ea9b6' }],                                                    // Tan Lark Sye Walk: blue-grey flats
  [134, 826, { wall: 'hall', tint: '#f4efe2', part: (p, q) => (p[0] > 144 && q[0] > 144 && Math.max(p[1], q[1]) > 850 || Math.max(p[1], q[1]) < 827 && Math.min(p[0], q[0]) > 106 ? 'plain' : null) }],                                                  // the low hall between Halls 14 and 15
  [-319, -64.6, { wall: 'curtain', tint: '#8f9aa0' }],                                              // the dark glass front of the medical school under its bridge
  [714, 298, { wall: 'corrugated', tint: '#4f86c0' }], [731, 304, { wall: 'corrugated', tint: '#4f86c0' }],      // blue containers beside the parking at Hall 6
  [726, 1172, { wall: 'corrugated', tint: '#8fa592' }],                                            // sheds behind a green metal fence
];
const LILAC = { wall: 'wide', tint: '#c6b4b6', skirts: '#b4543c' };                                 // Nanyang View, lower end: pale lilac flats
AT.push([652, 753, { wall: 'wide', tint: '#eef0f0', skirts: '#565b61' }], [661, 750, { wall: 'wide', tint: '#eef0f0', skirts: '#565b61' }]);      // the block by the junction is white with dark grey bands
for (const [x, y] of [[629, 754], [638, 750], [652, 784], [660, 788], [666, 794]]) AT.push([x, y, LILAC]);
export const inside = (r, x, y) => { let odd = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) odd = !odd; return odd; };
// Nanyang View: white flats with long dark windows and a tiled ledge over them.
const VIEW = { wall: 'wide', tint: '#f3f3f1', skirts: '#b4543c' };
export const inView = (b) => b.style === 'hall' && !b.name && b.rings[0].every(([x, y]) => x > (y > 793 ? 655 : 680) && x < 830 && y > 730 && y < 865 || x > 650 && x < 716 && y > 650 && y < 732) && b.rings[0].reduce((s, p, i, r) => { const q = r[(i + 1) % r.length]; return s + (p[0] * q[1] - q[0] * p[1]) / 2; }, 0) ** 2 < 200 ** 2;
// The long sides of those flats are plain, with one bay window (src/details.js); the windows are on the short sides.
export const longSide = (b) => {
  let c = 0, s = 0; b.rings[0].forEach((p, i, r) => { const q = r[(i + 1) % r.length], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy); if (l < 5) return; const a = 2 * Math.atan2(dy, dx); c += Math.cos(a) * l ** 3; s += Math.sin(a) * l ** 3; });
  const t = Math.atan2(s, c) / 2; return (p, q) => Math.abs(Math.cos(Math.atan2(q[1] - p[1], q[0] - p[0]) - t)) > 0.8;
};
// Nanyang Heights: cream towers. Tall dark windows with orange between them on the ends of the wings, orange boxes under the small windows.
const HEIGHTS = { wall: 'orangebox', tint: '#f4efe6', ends: [5.8, 9], part: (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return l > 5.8 && l < 9 ? 'plain' : null; } };
const onHeights = (b) => b.style === 'tower' && b.rings[0].every(([x, y]) => x > 510 && x < 725 && y > 545 && y < 715);
export const face = (b) => (onHeights(b) ? HEIGHTS : inView(b) ? { ...VIEW, part: ((long) => (p, q) => (long(p, q) ? 'plain' : null))(longSide(b)) } : null) ?? AT.find(([x, y]) => inside(b.rings[0], x, y))?.[2] ?? FACES[b.name] ?? null;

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
  steelglass(g, pane, lines) {                 // big pale panes that mirror the sky, thin dark joints
    pane(0, 0, 256, 256, '#c3cdd2', '#8d9aa1'); lines([0, 128], 4, 0, 256, '#3f474c'); g.fillStyle = '#3f474c'; g.fillRect(0, 0, 256, 4); g.fillRect(0, 128, 256, 4); g.fillStyle = 'rgba(40,46,50,.22)'; g.fillRect(0, 132, 256, 60);
  },
  skyglass(g, pane) {                          // pale blue panes that mirror the sky, thin white joints
    pane(0, 0, 256, 256, '#8fc3e2', '#5f9cc8'); g.fillStyle = 'rgba(255,255,255,.22)'; for (const [x, y] of [[0, 0], [128, 64], [64, 128], [192, 192]]) g.fillRect(x, y, 64, 64);
    g.fillStyle = 'rgba(232,242,248,.75)'; for (const y of [0, 64, 128, 192]) g.fillRect(0, y, 256, 3); for (const x of [0, 64, 128, 192]) g.fillRect(x, 0, 2, 256); g.fillStyle = '#3f6f92'; g.fillRect(0, 250, 256, 6);
  },
  curtain(g, pane) {                           // dark blue glass, a thin silver rail every metre
    pane(0, 0, 256, 256, '#3d6f86', '#1d3c4c'); g.fillStyle = '#c4ccd0'; for (const y of [0, 64, 128, 192]) g.fillRect(0, y, 256, 5); g.fillStyle = 'rgba(200,210,214,.45)'; for (const x of [0, 128]) g.fillRect(x, 0, 3, 256);
  },
  screens(g, pane, lines) {                    // dark upright screens between white floor edges
    pane(0, 50, 256, 170, '#46525c', '#262f37'); lines(Array.from({ length: 16 }, (_, i) => i * 16 + 4), 5, 50, 170, '#7b868e'); g.fillStyle = 'rgba(30,38,44,.55)'; g.fillRect(0, 220, 256, 4);
  },
  sandstone(g) {                               // rough blocks in yellow and brown
    g.fillStyle = '#b59668'; g.fillRect(0, 0, 256, 256); const c = ['#d9bd8b', '#c9a56c', '#e2cda3', '#bf945c', '#d3b07a', '#cfa983'];
    for (let y = 0, r = 0; y < 256; y += 21, r++) for (let x = -(r % 2) * 22, k = 0; x < 256; k++) { const w = 34 + ((r * 7 + k * 13) % 5) * 9; g.fillStyle = c[(r * 5 + k * 3) % 6]; g.fillRect(x + 1.5, y + 1.5, w - 3, 18); x += w; }
  },
  plainband(g, pane, lines) {                  // dark windows under each floor's panels
    pane(0, 20, 256, 100, '#4b6478', '#26343f'); lines([60, 124, 188, 252], 5, 20, 100, '#d5d9da');
  },
  wide(g, pane, lines) {                       // plain wall, long dark windows in white frames
    pane(22, 82, 212, 96, '#3f4c56', '#222b32'); lines([22, 74, 126, 178, 230], 5, 82, 96, '#d9dddd'); g.fillStyle = 'rgba(60,70,80,.14)'; g.fillRect(0, 214, 256, 5);
  },
  orangebox(g, pane) {                         // small dark windows with an orange box under each, dark floor lines
    for (const x of [30, 158]) { pane(x, 70, 68, 72, '#46535e', '#20282e'); g.fillStyle = '#d9763f'; g.fillRect(x - 5, 142, 78, 26); g.fillStyle = '#e9ebea'; g.fillRect(x + 20, 146, 34, 20); }
    g.fillStyle = 'rgba(60,50,40,.14)'; g.fillRect(0, 226, 256, 4);
  },
  yellow(g, pane, lines) {                     // dark windows between yellow posts, a sloping yellow ledge above
    pane(0, 78, 256, 100, '#3c4349', '#20262a'); lines([42, 84, 170, 212], 3, 78, 100, '#6c7478'); g.fillStyle = '#e5cf7a'; g.fillRect(0, 54, 256, 26); g.fillStyle = 'rgba(90,70,10,.35)'; g.fillRect(0, 78, 256, 4);
    lines([0, 128], 9, 54, 150, '#dcbf55');
  },
  stilts(g) {                                  // a white wall, a grey vent, then a dark open bay
    g.fillStyle = '#25292c'; g.fillRect(124, 40, 132, 216); g.fillStyle = '#c3c7c8'; g.fillRect(180, 40, 14, 216); g.fillStyle = '#7b8286'; for (let y = 60; y < 130; y += 10) g.fillRect(70, y, 44, 5);
  },
  small(g, pane) {                             // plain wall, small square windows in brown frames, two by two
    g.fillStyle = 'rgba(60,50,40,.13)'; g.fillRect(0, 0, 256, 4);
    for (const x of [26, 92, 178]) { g.fillStyle = '#8b6a45'; g.fillRect(x, 92, 50, 54); pane(x + 5, 97, 40, 44, '#4f5c64', '#262d31'); g.fillStyle = '#8b6a45'; g.fillRect(x + 23, 97, 3, 44); }
  },
  slatglass(g, pane, lines) {                  // blue glass behind rows of thin white slats, white uprights
    pane(0, 0, 256, 256, '#7d9fb0', '#3d5a6a'); g.fillStyle = '#f1f3f3'; for (let y = 14; y < 226; y += 17) g.fillRect(0, y, 256, 7); g.fillRect(0, 226, 256, 30); lines([0, 128], 9, 0, 256, '#f1f3f3');
  },
  fingrid(g, pane, lines) {                    // grey tower: white uprights, dark windows set back above a pale ledge
    g.fillStyle = 'rgba(70,78,84,.55)'; g.fillRect(0, 0, 256, 256);
    for (const x of [14, 142]) { pane(x, 34, 100, 128, '#4d5f68', '#232c31'); g.fillStyle = '#aeb6b9'; g.fillRect(x, 168, 100, 44); g.fillStyle = '#5b666b'; g.fillRect(x + 48, 34, 4, 128); }
    g.fillStyle = '#f1f3f3'; for (const x of [0, 120, 246]) g.fillRect(x, 0, x === 120 ? 16 : 10, 256); g.fillStyle = '#d5dadb'; g.fillRect(0, 222, 256, 22);
  },
  frames(g, pane, lines) {                     // grey concrete frames, green windows deep inside them
    g.fillStyle = '#8d8f8f'; g.fillRect(12, 26, 104, 206); g.fillRect(140, 26, 104, 206); g.fillStyle = 'rgba(20,22,24,.4)'; g.fillRect(12, 26, 104, 30); g.fillRect(140, 26, 104, 30); g.fillRect(12, 26, 20, 206); g.fillRect(140, 26, 20, 206);
    pane(48, 74, 58, 110, '#5d7f72', '#24382f'); pane(176, 74, 58, 110, '#5d7f72', '#24382f'); lines([75, 203], 4, 74, 110, '#eef0ef');
  },
  corridor(g, pane, lines) {                   // the back wall of an open corridor, in the shade of the floor above
    g.fillStyle = '#a9afb1'; g.fillRect(0, 0, 256, 256); const dark = g.createLinearGradient(0, 0, 0, 150); dark.addColorStop(0, 'rgba(18,24,30,.8)'); dark.addColorStop(1, 'rgba(18,24,30,.15)');
    pane(14, 60, 132, 90, '#4e6270', '#2a3840'); lines([56, 100], 4, 60, 90, '#d9dddd'); g.fillStyle = '#6d7478'; g.fillRect(176, 52, 56, 204); g.fillStyle = dark; g.fillRect(0, 0, 256, 150);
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
export function facadeParts(b, f, { kit, CYL, land, addWalls, walls, bucket, color, grow, arch, campus }) {
  const ring = b.rings[0], sides = ring.map((p, i) => { const q = ring[(i + 1) % ring.length], dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 1; return { p, len, u: dx / len, v: dy / len, a: Math.atan2(dy, dx) }; });
  const along = (every, out, draw) => { for (const s of sides) { const n = Math.floor(s.len / every); for (let k = 0; k <= n && n > 0; k++) { const t = (k / n) * s.len; draw(s.p[0] + s.u * t + s.v * out, s.p[1] + s.v * t - s.u * out, s); } } };
  const deep = f.ledges?.deep ?? 1.5, rail = f.ledges?.high ?? 1.05;
  if (f.ledges) for (const s of sides) {       // a floor edge and a chest-high white wall in front of every corridor
    if (s.len <= 14) continue;
    const n = Math.ceil(s.len / 2), at = (t, out) => [s.p[0] + s.u * t + s.v * out, s.p[1] + s.v * t - s.u * out];
    const free = (t, low, high) => [0.4, 1.8].every((out) => { const [x, y] = at(t, out); return land(x, y) < low && !campus.floorsAt(x, y).some((i) => { const h = campus.heightOn(i, x, y); return h > low - 0.3 && h < high; }) && !campus.buildingAt?.(x, y); });
    for (let h = b.top; h > b.low; h -= 4.3) {
      const roof = h === b.top, low = h - (roof ? 1 : 0.45), high = h + (roof ? 0.9 : rail); let from = null;
      for (let k = 0; k <= n; k++) {
        const ok = k < n && free(((k + 0.5) / n) * s.len, low - 2.4, high);
        if (ok && from === null) from = (k / n) * s.len;
        if (ok || from === null) continue;
        const to = (k / n) * s.len; if (to - from > 3) kit.box('#f4f5f4', ...at((from + to) / 2, deep / 2), low, to - from, deep, high - low, s.a);
        from = null;
      }
    }
  }
  if (f.ends) for (const s of sides) if (s.len > f.ends[0] && s.len < f.ends[1]) {       // one tall dark window on every floor, orange and a steel shade between them
    const at = (u, v) => [s.p[0] + s.u * (s.len / 2 + u) + s.v * v, s.p[1] + s.v * (s.len / 2 + u) - s.u * v], foot = Math.max(land(...at(0, 0.5)), b.low) + 0.8;
    for (let h = b.top - 3.5; h > foot; h -= 3.3) {
      kit.box('#2f3940', ...at(0, 0.05), h, 2.8, 0.16, 2.6, s.a); kit.box('#d9824f', ...at(0, 0.05), h + 2.6, 2.8, 0.18, 0.7, s.a); kit.box('#8c9498', ...at(0, 0.45), h + 2.55, 3.1, 0.8, 0.06, s.a);
      for (const u of [-0.47, 0.47]) kit.box('#69747b', ...at(u, 0.14), h, 0.05, 0.04, 2.6, s.a); kit.box('#69747b', ...at(0, 0.14), h + 1.5, 2.8, 0.04, 0.05, s.a);
    }
  }
  if (f.glassfoot) addWalls(walls.curtain ??= bucket(), b.rings.map((r) => grow(r, 0.1)), b.low, (x, y) => land(x, y) + f.glassfoot, color('#7d868c'));
  if (f.stilts) for (const s of sides) if (f.stilts(s)) {
    const q = [s.p[0] + s.u * s.len, s.p[1] + s.v * s.len], n = Math.ceil(s.len / 12), at = (k) => [s.p[0] + (q[0] - s.p[0]) * k / n + s.v * 0.12, s.p[1] + (q[1] - s.p[1]) * k / n - s.u * 0.12];
    for (let k = 0; k < n; k++) { const foot = Math.min(land(...at(k)), land(...at(k + 1))); addWalls(walls.stilts ??= bucket(), [[at(k), at(k + 1)]], foot - 0.3, foot + 4.6, color('#eceeee'), { storey: 4.6, from: foot + 4.6 }); }
  }
  if (f.awning) for (const s of sides) if (s.len > 5 && s.u > 0.5) kit.box(f.awning, s.p[0] + s.u * s.len / 2 + s.v * 0.8, s.p[1] + s.v * s.len / 2 - s.u * 0.8, b.top - 8.9, s.len, 1.6, 0.3, s.a);
  if (f.skirts) for (const s of sides) if (s.len > (f.ledge ?? 5)) for (let h = b.top - 3.3; h > land(...s.p) + 2; h -= 3.3) kit.box(f.skirts, s.p[0] + s.u * s.len / 2 + s.v * 0.3, s.p[1] + s.v * s.len / 2 - s.u * 0.3, h - 0.1, s.len - (f.ledge ? 0 : 1), f.ledge ? 1.1 : 0.6, f.ledge ? 0.5 : 0.3, s.a);
  if (f.band) for (const s of sides) {         // a band of louvres and a floor edge high up on the side above the road
    const foot = (x, y) => land(x, y); if (s.len < 6 || land(...s.p) > f.band.below) continue;
    const q = [s.p[0] + s.u * s.len, s.p[1] + s.v * s.len], base = Math.max(foot(...s.p), foot(...q)), m = s.len / 2, mid = (out) => [s.p[0] + s.u * m + s.v * out, s.p[1] + s.v * m - s.u * out];
    addWalls(walls[f.band.wall] ??= bucket(), [[[s.p[0] + s.v * 0.3, s.p[1] - s.u * 0.3], [q[0] + s.v * 0.3, q[1] - s.u * 0.3]]], base + f.band.from, base + f.band.to, color('#c9ced0'));
    for (const h of [f.band.from - 0.4, f.band.to]) kit.box('#eceeed', ...mid(0.4), base + h, s.len + 0.6, 0.8, 0.4, s.a);
    const n = Math.max(1, Math.round(s.len / 5)); for (let k = 0; k <= n; k++) { const t = (k / n) * s.len; kit.box('#eceeed', s.p[0] + s.u * t + s.v * 0.35, s.p[1] + s.v * t - s.u * 0.35, base + f.band.from, 0.6, 0.7, f.band.to - f.band.from, s.a); }
  }
  if (f.apron) { const line = f.apron.path, back = [...line].reverse(); addWalls(walls.sandstone ??= bucket(), [[...line, ...back.slice(1, -1)]], (x, y) => land(x, y) - 0.5, (x, y) => land(x, y) + f.apron.tall, color('#ffffff')); }
  if (f.apron) f.apron.path.slice(1).forEach((q, i) => { const p = f.apron.path[i], x = (p[0] + q[0]) / 2, y = (p[1] + q[1]) / 2; kit.box('#efe9da', x, y, Math.max(land(...p), land(...q)) + f.apron.tall - 0.1, Math.hypot(q[0] - p[0], q[1] - p[1]) + 0.3, 0.7, 0.35, Math.atan2(q[1] - p[1], q[0] - p[0])); });
  for (const [x, y, r] of f.rounds ?? []) { const foot = land(x, y); for (const h of [8.6, 12.7, 16.8]) kit.add(CYL, '#a3b0b0', x, y, foot + h, r + 1, 0.12, r + 1); }      // steel sun shades round the towers
  for (const [x, y, wide, deep, tall, turn] of f.blocks ?? []) kit.box('#f0f2f3', x, y, land(x, y) - 0.5, wide, deep, tall + 0.5, (turn * Math.PI) / 180);      // plain white corners
  if (!b.over) for (const m of f.porches ?? []) {   // a flat roof on posts in front of the door
    const a = (m.turn * Math.PI) / 180, foot = land(...m.at), at = (u, v) => [m.at[0] + Math.cos(a) * u - Math.sin(a) * v, m.at[1] + Math.sin(a) * u + Math.cos(a) * v];
    kit.box(m.color ?? (m.glass ? '#a9cfc9' : '#e9ecec'), ...m.at, foot + m.tall, m.wide, m.deep, m.thick ?? 0.18, a);
    const n = Math.max(2, Math.round(m.wide / 5)); for (let k = 0; k <= n; k++) { const u = (k / n - 0.5) * (m.wide - 0.6); kit.box('#dfe3e2', ...at(u, 0), foot + m.tall - 0.25, 0.22, m.deep, 0.28, a); if (!(m.glass || m.round) || k === 0 || k === n) for (const v of [-0.42, 0.42]) kit.add(CYL, '#eef0ef', ...at(u, v * m.deep), foot + m.tall / 2, m.round ?? 0.14, m.tall, m.round ?? 0.14); }
  }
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
