// The groups that perform on campus: who stands where, how they move and what they carry. Their names are in data/shows.json.
// Everyone is made up. The kinds of groups are the kinds NTU really has.
import * as THREE from '../vendor/three.module.min.js';

const { PI, sin, cos, abs, floor, min, max } = Math;
const wave = (b, beats = 2, shift = 0) => sin((b / beats + shift) * PI * 2);
const smooth = (t) => { const k = max(0, min(1, t)); return k * k * (3 - 2 * k); };
const mod = (a, n) => ((a % n) + n) % n;

// A pose. arms and legs: how far forward, [right, left]. out: how far the arms are lifted sideways. turn: away from the
// audience. lift: metres off the ground. pitch: below zero bows forward. flip: turns head over heels around the hips.
const pose = (p = {}) => ({ u: 0, v: 0, turn: 0, lift: 0, pitch: 0, roll: 0, flip: 0, arms: [0, 0], out: [0, 0], legs: [0, 0], ...p });
const mix = (a, b, k) => {
  const m = (x, y) => (Array.isArray(x) ? x.map((q, i) => m(q, y[i])) : typeof x === 'number' ? x + (y - x) * k : x);
  return Object.fromEntries(Object.keys(a).map((n) => [n, m(a[n], b[n])]));
};
// Goes through a list of poses, a new one every so many beats, and gets there quickly, like a dancer hitting a beat.
function steps(list, b, every = 1, quick = 0.45) {
  const n = b / every, i = floor(n);
  return mix(pose(list[mod(i - 1, list.length)]), pose(list[mod(i, list.length)]), smooth((n - i) / quick));
}
const mirror = (p) => ({ ...p, turn: -(p.turn ?? 0), roll: -(p.roll ?? 0), arms: [...(p.arms ?? [0, 0])].reverse(), out: [...(p.out ?? [0, 0])].reverse(), legs: [...(p.legs ?? [0, 0])].reverse() });
const SKIN = ['#e8b991', '#c98e62', '#8d5a3a', '#f0c9a4', '#a9714a'], HAIR = ['#1f1a18', '#2b2320', '#4a3020', '#191919'];
const wear = (top, legs, shoes) => (k) => ({ skin: SKIN[(k * 3 + 1) % 5], hair: HAIR[k % 4], top: [top].flat()[k % [top].flat().length], legs: [legs].flat()[k % [legs].flat().length], shoes, bag: null });

// ---- Things they carry, wear and play. Several coloured shapes joined into one. ----
export function shape(...list) {
  const pos = [], nor = [], col = [], c = new THREE.Color();
  for (const [geo, color] of list) {
    const g = geo.index ? geo.toNonIndexed() : geo; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); c.set(color);
    for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r, c.g, c.b);
  }
  const out = new THREE.BufferGeometry();
  for (const [name, a] of [['position', pos], ['normal', nor], ['color', col]]) out.setAttribute(name, new THREE.Float32BufferAttribute(a, 3));
  return out;
}
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const tube = (r1, r2, h, x = 0, y = 0, z = 0, n = 14) => new THREE.CylinderGeometry(r1, r2, h, n).translate(x, y, z);
const ball = (r, x = 0, y = 0, z = 0) => new THREE.SphereGeometry(r, 14, 10).translate(x, y, z);

// Seen from the player's side: x to the right, y up, z backwards.
const guitar = (wood, long = 0.62) => shape(
  [tube(0.17, 0.17, 0.09).rotateX(PI / 2).translate(0.13, 0, 0), wood], [tube(0.13, 0.13, 0.09).rotateX(PI / 2).translate(-0.07, 0.01, 0), wood],
  [tube(0.05, 0.05, 0.02).rotateX(PI / 2).translate(-0.02, 0, -0.045), '#241812'], [box(long, 0.045, 0.03, -0.15 - long / 2, 0.02, -0.03), '#4a3020'], [box(0.13, 0.075, 0.03, -0.2 - long, 0.02, -0.03), '#241812']);
const fan = () => {
  const g = new THREE.CircleGeometry(0.42, 12, 0.15, PI - 0.3), b = new THREE.CircleGeometry(0.42, 12, 0.15, PI - 0.3).rotateY(PI);
  const rim = new THREE.RingGeometry(0.36, 0.43, 12, 1, 0.15, PI - 0.3), r2 = rim.clone().rotateY(PI);
  return shape([g, '#f29bb0'], [b, '#f29bb0'], [rim.translate(0, 0, 0.006), '#fff3df'], [r2.translate(0, 0, -0.006), '#fff3df']).rotateX(PI).translate(0, -0.03, 0);
};
const skirt = (color, trim, low = 0.34, wide = 0.42) => shape([new THREE.CylinderGeometry(0.19, wide, 1 - low, 16, 1, true).translate(0, (1 + low) / 2, 0), color], [new THREE.CylinderGeometry(wide * 0.985, wide + 0.02, 0.07, 16, 1, true).translate(0, low + 0.02, 0), trim]);
const bigDrum = () => shape([tube(0.34, 0.34, 0.5, 0, 0.72), '#c8201f'], [tube(0.31, 0.31, 0.54, 0, 0.72), '#f2e3c2'], [tube(0.355, 0.355, 0.05, 0, 0.9), '#e0a92e'], [tube(0.355, 0.355, 0.05, 0, 0.54), '#e0a92e'],
  ...[0, 1, 2].map((i) => [box(0.06, 0.52, 0.06, sin(i * 2.1) * 0.27, 0.24, cos(i * 2.1) * 0.27), '#5b3a22']));
const kit = () => shape([tube(0.3, 0.3, 0.4).rotateX(PI / 2).translate(0, 0.32, -0.2), '#b3261e'], [tube(0.27, 0.27, 0.42).rotateX(PI / 2).translate(0, 0.32, -0.2), '#f4efe3'], [tube(0.17, 0.17, 0.15, -0.36, 0.62, 0), '#d9d9d9'], [tube(0.19, 0.19, 0.26, 0.42, 0.5, 0.05), '#b3261e'],
  [tube(0.13, 0.13, 0.16, -0.14, 0.78, -0.22), '#b3261e'], [tube(0.13, 0.13, 0.16, 0.16, 0.78, -0.22), '#b3261e'], [tube(0.22, 0.22, 0.012, -0.55, 1.02, -0.2), '#d9b23c'], [tube(0.24, 0.24, 0.012, 0.52, 1.1, -0.25), '#d9b23c'],
  [tube(0.012, 0.012, 1, -0.55, 0.5, -0.2, 6), '#888'], [tube(0.012, 0.012, 1.1, 0.52, 0.55, -0.25, 6), '#888'], [tube(0.17, 0.17, 0.1, 0, 0.45, 0.5), '#222'], [tube(0.03, 0.03, 0.42, 0, 0.2, 0.5, 6), '#888']);
const keys = () => shape([box(1.05, 0.09, 0.3, 0, 0.98), '#1d1d22'], [box(0.98, 0.02, 0.15, 0, 1.03, 0.06), '#ffffff'], [box(0.04, 0.96, 0.04, -0.38, 0.48), '#555'], [box(0.04, 0.96, 0.04, 0.38, 0.48), '#555']);
const micStand = () => shape([tube(0.012, 0.012, 1.42, 0, 0.71, 0, 6), '#444'], [tube(0.14, 0.14, 0.02, 0, 0.01), '#333'], [ball(0.045, 0, 1.46, 0.03), '#222']);
const stool = () => shape([tube(0.17, 0.17, 0.06, 0, 0.4), '#8a5a33'], ...[0, 1, 2, 3].map((i) => [box(0.035, 0.4, 0.035, i % 2 ? 0.11 : -0.11, 0.2, i > 1 ? 0.11 : -0.11), '#5b3a22']));
const staff = () => shape([tube(0.018, 0.018, 1.9, 0, 0, 0, 6).rotateX(PI / 2), '#c79a5b']);
const stick = () => shape([tube(0.013, 0.013, 0.36, 0, 0, 0, 6).rotateX(PI / 2).translate(0, 0, -0.16), '#d8b27a']);
const rebana = () => shape([tube(0.2, 0.15, 0.12).rotateX(PI / 2), '#8a5a33'], [tube(0.185, 0.185, 0.13).rotateX(PI / 2), '#f2e3c2']);
const lionHead = () => shape([ball(0.46).scale(1, 0.82, 0.95), '#d8322a'], [ball(0.4, 0, -0.1, -0.12).scale(1.05, 0.6, 1.05), '#f2b51d'], [box(0.6, 0.07, 0.3, 0, -0.3, -0.36), '#ffffff'], [box(0.5, 0.05, 0.26, 0, -0.24, -0.36), '#7a1410'],
  [ball(0.13, 0.2, 0.12, -0.36), '#ffffff'], [ball(0.13, -0.2, 0.12, -0.36), '#ffffff'], [ball(0.07, 0.2, 0.12, -0.45), '#191919'], [ball(0.07, -0.2, 0.12, -0.45), '#191919'], [box(0.3, 0.06, 0.09, 0.2, 0.28, -0.36), '#ffffff'], [box(0.3, 0.06, 0.09, -0.2, 0.28, -0.36), '#ffffff'],
  [ball(0.08, 0, -0.03, -0.52), '#2c8a4b'], [new THREE.ConeGeometry(0.09, 0.3, 10).rotateX(0.35).translate(0, 0.48, -0.1), '#f2b51d'], [ball(0.13, 0.42, 0.22, 0.05).scale(1, 1.2, 0.6), '#f2b51d'], [ball(0.13, -0.42, 0.22, 0.05).scale(1, 1.2, 0.6), '#f2b51d'], [tube(0.47, 0.5, 0.12, 0, 0, 0, 16).rotateX(PI / 2).scale(1, 0.85, 1).translate(0, -0.03, 0.27), '#fff3df']);
const lionCloth = (color, trim) => { const arch = (r, d, z) => new THREE.CylinderGeometry(r, r, d, 12, 1, true, -PI / 2 - 0.25, PI + 0.5).rotateX(PI / 2).rotateZ(PI).translate(0, 0, z); return shape([arch(0.4, 0.36, 0), color], [arch(0.425, 0.08, 0.13), trim]); };

// ---- The moves. k: which performer, b: beats since the start, n: how many they are. ----
const clapping = (b, k = 0) => { const c = 0.32 * abs(sin(b * PI)); return pose({ arms: [1.25, 1.25], out: [-0.42 + c, -0.42 + c], roll: wave(b, 4) * 0.05, lift: 0.03 * abs(sin(b * PI + k)) }); };
const KPOP = [
  { arms: [2.8, 0], out: [0.3, 0.7], legs: [0.3, -0.3], roll: 0.12 }, { arms: [1.4, 1.4], out: [0.5, -0.4], turn: 0.4, legs: [0, 0.35] }, { arms: [0, 2.8], out: [0.7, 0.3], legs: [-0.3, 0.3], roll: -0.12 }, { arms: [1.4, 1.4], out: [-0.4, 0.5], turn: -0.4, legs: [0.35, 0] },
  { out: [1.5, 1.5], lift: 0.16, legs: [0.25, -0.25] }, { arms: [1.9, 1.9], out: [-0.35, -0.35], pitch: -0.22 }, { out: [2.6, 2.6], turn: PI }, { arms: [0.5, 0.5], out: [0.8, 0.8], turn: PI * 2, legs: [0.2, -0.2] },
];
const V = [[0, 1.5], [-1.2, 0.6], [1.2, 0.6], [-2.4, -0.4], [2.4, -0.4], [0, -0.9]], LINES = [[-1.3, 1.1], [0, 1.1], [1.3, 1.1], [-2, -0.6], [0, -0.7], [2, -0.6]];
const BELLS = [
  { arms: [0, 1.5], out: [1.5, 0], legs: [0.45, 0], roll: 0.1 }, { arms: [1.5, 0], out: [0, 1.5], legs: [0, 0.45], roll: -0.1 }, { arms: [2.7, 2.7], out: [-0.3, -0.3], turn: 0.5 }, { arms: [0.6, 0.6], out: [1.1, 1.1], legs: [0.6, -0.1], turn: 0 },
  { out: [2.2, 0.9], legs: [0.3, 0], turn: -0.6 }, { out: [0.9, 2.2], legs: [0, 0.3], turn: 0.6 }, { out: [1.5, 1.5], turn: PI }, { arms: [1.3, 1.3], out: [-0.35, -0.35], turn: PI * 2 },
];
const FORMS = [
  { arms: [1.55, 0], out: [0, 1.5], legs: [0.75, -0.6], lift: -0.13, turn: 0.7 }, { arms: [0, 1.55], out: [1.5, 0], legs: [-0.6, 0.75], lift: -0.13, turn: -0.7 }, { arms: [2.7, 0.4], out: [0.1, 0.6], legs: [1.4, 0] }, { out: [1.5, 1.5], legs: [0.9, -0.9], lift: -0.25, turn: PI / 2 },
  { arms: [1.5, 1.5], lift: 0.55, legs: [1.6, -0.4] }, { arms: [0.4, 2.6], out: [0.5, 0.2], legs: [-0.5, 0.9], lift: -0.16, turn: PI }, { out: [2.4, 0.6], legs: [0.4, -0.4], turn: PI * 2 }, { arms: [1.35, 1.35], out: [-0.4, -0.4] },
];
const seated = { legs: [1.45, 1.45], lift: -0.72 };

export const ACTS = {
  kpop: {
    n: 6, wear: wear(['#ff5fa2', '#22d3c5', '#ffffff'], ['#1c1c22', '#e9e9f2'], '#ffffff'),
    move(k, b) { const f = floor(b / 16) % 2, to = [V, LINES], t = smooth((b % 16) / 3), a = to[1 - f][k], c = to[f][k], p = steps(KPOP, b + (floor(b / 32) % 2 && k % 2 ? 4 : 0)); p.u += a[0] + (c[0] - a[0]) * t; p.v += a[1] + (c[1] - a[1]) * t; p.lift += 0.04 * abs(sin(b * PI)); return p; },
    start: (k) => V[k],
  },
  drums: {
    n: 6, wear: wear('#1c1c1e', '#1c1c1e', '#c8201f'), props: [{ geo: bigDrum, ground: [0, 0.55] }, { geo: stick, hand: 0 }, { geo: stick, hand: 1 }],
    start: (k) => [((k % 3) - 1) * 1.9 + (k > 2 ? 0.4 : -0.4), k > 2 ? -1.2 : 0.7],
    move(k, b) {
      const [u, v] = this.start(k), part = floor(b / 8) % 4, t = part === 2 ? b - k * 0.33 : b, hit = (q) => 0.75 + 1.75 * max(0, sin(q * PI)) ** 1.5;
      if (part === 3 && b % 8 > 6) return pose({ u, v, arms: [2.8, 2.8], out: [0.35, 0.35] });
      const p = pose({ u, v, arms: [hit(t), hit(t + 1)], legs: [0.4, -0.4], lift: -0.06, pitch: -0.08 });
      return part === 1 ? { ...p, arms: [hit(t * 2) * 0.8, hit(t * 2 + 1) * 0.8], turn: wave(b, 8) * 0.25 } : p;
    },
  },
  guitars: {
    n: 5, wear: wear(['#8fa58a', '#d9b48f', '#6f86a8', '#c97b63', '#efe6d2'], ['#33415c', '#5a4a3c'], '#6b4a33'),
    props: [{ geo: () => guitar('#c98a45', 0.42), body: [0.04, 1.08, -0.27] }, { geo: stool, ground: [0, -0.02] }],
    start: (k) => [(k - 2) * 1.3, -abs(k - 2) * -0.28 - 0.2],
    move(k, b) { const [u, v] = this.start(k); return pose({ u, v, ...seated, lift: -0.42, legs: [1.15, 1.0], turn: (2 - k) * 0.16, arms: [0.85 + wave(b, 1) * 0.16, 1.15], out: [-0.25, 0.35 + wave(floor(b / 2), 5) * 0.1], roll: wave(b, 4) * 0.05, pitch: -0.05 }); },
  },
  lions: {
    n: 6, wear: (k) => (k < 4 ? wear('#d8322a', k < 2 ? '#d8322a' : '#e8a21a', '#ffffff')(k) : wear('#d8322a', '#1c1c1e', '#ffffff')(k)),
    props: [{ geo: bigDrum, who: [4], ground: [0, 0.55] }, { geo: stick, who: [4], hand: 0 }, { geo: stick, who: [4], hand: 1 }, { geo: () => shape([tube(0.16, 0.16, 0.02).rotateZ(PI / 2), '#e0b13a']), who: [5], hand: 0 }, { geo: () => shape([tube(0.16, 0.16, 0.02).rotateZ(PI / 2), '#e0b13a']), who: [5], hand: 1 }],
    start: (k) => (k < 4 ? [(k < 2 ? -1.5 : 1.5), k % 2 ? -0.3 : 1] : [k === 4 ? -0.6 : 0.8, -1.9]),
    // Where a lion is, which way it looks, and how far it stands up.
    lion(i, b) { const s = i ? -1 : 1, w = b / 16 * PI * 2, rear = max(0, sin(b / 8 * PI * 2 + i * PI)) ** 6; return { u: -s * 1.55 + sin(w) * 0.55, v: 0.45 + sin(w * 2 + i) * 0.45, turn: sin(w + i * PI) * 0.75, rear, nod: wave(b, 1 + (floor(b / 8) % 2), i * 0.3), sway: wave(b, 4, i * 0.5) }; },
    move(k, b) {
      if (k === 4) return pose({ u: -0.6, v: -1.9, arms: [0.8 + 1.5 * max(0, sin(b * PI)), 0.8 + 1.5 * max(0, sin((b + 1) * PI))] });
      if (k === 5) { const c = 0.45 * abs(sin(b * PI)); return pose({ u: 0.8, v: -1.9, arms: [1.4, 1.4], out: [-0.3 + c, -0.3 + c] }); }
      const l = this.lion(k >> 1, b), back = k % 2, d = back ? -0.6 : 0.6, s = wave(b, 1, back * 0.5) * 0.45;
      return pose({ u: l.u + sin(l.turn) * d, v: l.v + cos(l.turn) * d, turn: l.turn, lift: back ? 0 : l.rear * 0.55 + abs(sin(b * PI)) * 0.05, legs: !back && l.rear > 0.2 ? [0.9 * l.rear, 0.5 * l.rear] : [s, -s], only: 'legs' });
    },
  },
  voices: {
    n: 5, wear: wear(['#7c3f8f', '#3d7ea6', '#d9a441', '#4c9a6a', '#c94c5a'], '#22262b', '#ffffff'),
    props: [{ geo: () => shape([tube(0.022, 0.016, 0.17).rotateX(-0.4).translate(0, 0.05, -0.03), '#222'], [ball(0.036, 0, 0.14, -0.07), '#777']), hand: 0 }],
    start: (k) => [(k - 2) * 1.05, abs(k - 2) * 0.3 - 0.1],
    move(k, b) { const [u, v] = this.start(k), s = steps([{ u: 0.18, roll: -0.07 }, { u: -0.18, roll: 0.07 }], b, 2, 0.7), lead = k === floor(b / 16) % 5 ? smooth((b % 16) / 2) : 0; return pose({ u: u + s.u, v: v + lead * 0.7, roll: s.roll, turn: (2 - k) * 0.12, arms: [2.05, lead ? 1.1 + wave(b, 4) * 0.4 : 0.25 + 0.2 * abs(sin(b * PI))], out: [-0.42, lead * 0.6 + 0.05], legs: [0.05, -0.05] }); },
  },
  breaking: {
    n: 5, wear: wear(['#e07a5f', '#2f3e46', '#f2b51d', '#ffffff', '#3d7ea6'], ['#22262b', '#5a6068'], '#ffffff'),
    start: (k) => [sin((k - 2) * 0.62) * 2.7, 0.9 - cos((k - 2) * 0.62) * 2.4],
    move(k, b) {
      const [u, v] = this.start(k), turnOf = floor(b / 16), q = b % 16;
      const wait = { ...clapping(b, k), u, v, turn: -(k - 2) * 0.5 };
      if (turnOf % 5 !== k) return pose(wait);
      const to = smooth(q / 2) * (1 - smooth((q - 14) / 2)), place = { u: u * (1 - to), v: v * (1 - to) + 0.7 * to };
      if (q < 2 || q > 14) return pose({ ...place, legs: [wave(b, 1) * 0.6, -wave(b, 1) * 0.6], arms: [-wave(b, 1) * 0.6, wave(b, 1) * 0.6] });
      const x = q - 2;
      if (x < 4) { const s = wave(b, 2); return pose({ ...place, legs: [max(0, s) * 0.95, max(0, -s) * 0.95], arms: [s > 0 ? 1.4 : 0, s > 0 ? 0 : 1.4], out: [0.8, 0.8], turn: s * 0.4, lift: 0.07 * abs(s) }); }      // top rock
      const kind = turnOf % 4, y = x - 4;                                                              // eight beats of the big move
      if (kind === 0) return pose({ ...place, flip: PI, lift: 0.02, turn: y * 2.6, legs: [0.7, -0.7], out: [2.4, 2.4] });                                    // head spin
      if (kind === 1) return pose({ ...place, flip: PI / 2, lift: -0.62, turn: y * 2.9, legs: [1.3 + wave(b, 1) * 0.4, 0.9 - wave(b, 1) * 0.4], out: [1.2, 1.2] });    // back spin
      if (kind === 2) { const j = (y % 2) / 2; return pose({ ...place, flip: smooth((j - 0.2) / 0.6) * PI * 2, lift: 1 * sin(max(0, min(1, (j - 0.1) / 0.8)) * PI), arms: [2.6, 2.6], legs: j > 0.2 && j < 0.8 ? [1.4, 1.4] : [0, 0] }); }      // back flips
      return pose({ ...place, flip: PI * 0.92, lift: 0.02, turn: floor(y / 2) * 1.3, legs: [1.2, -0.5], out: [2.7, 1.9] });                       // a freeze, held and changed
    },
  },
  fans: {
    n: 6, wear: wear('#fbe3e6', '#fbe3e6', '#f29bb0'), props: [{ geo: fan, hand: 0 }, { geo: fan, hand: 1 }, { geo: () => skirt('#f6c3cd', '#d95f7c', 0.12, 0.46), body: [0, 0, 0] }],
    start: (k) => [sin(k * PI / 3) * 1.7, cos(k * PI / 3) * 1.4],
    move(k, b) {
      const part = floor(b / 16) % 2, t = b / 16 * PI, c = k * PI / 3 + (floor(b / 32) * 16 + min(16, b % 32)) / 16 * PI, s = b / 8 * PI * 2 + (part ? k * PI / 3 : 0);
      return pose({ u: sin(c) * 1.8, v: cos(c) * 1.35, turn: part ? wave(b, 16) * 0.5 : wave(b, 8) * 0.35, arms: [0.5 + sin(s) * 0.5, 0.5 + sin(s + PI) * 0.5], out: [1.5 + sin(s) * 1.05, 1.5 + (part ? sin(s) : -sin(s)) * 1.05], roll: sin(t * 2) * 0.09, legs: [sin(b * PI / 2) * 0.12, -sin(b * PI / 2) * 0.12] });
    },
  },
  band: {
    n: 5, wear: wear(['#22262b', '#b3261e', '#e9e2cf', '#33415c', '#4c9a6a'], ['#33415c', '#1c1c1e'], '#ffffff'),
    props: [{ geo: micStand, who: [0], ground: [0, 0.36] }, { geo: () => guitar('#b3261e'), who: [1], body: [0.04, 1.03, -0.25] }, { geo: () => guitar('#24407a', 0.8), who: [2], body: [0.04, 1.0, -0.25] }, { geo: kit, who: [3], ground: [0, 0.5] }, { geo: stick, who: [3], hand: 0 }, { geo: stick, who: [3], hand: 1 }, { geo: keys, who: [4], ground: [0, 0.45] }],
    start: (k) => [[0, 1.3], [-1.6, 0.7], [1.6, 0.7], [0.1, -1.3], [2.5, -0.7]][k],
    move(k, b) {
      const [u, v] = this.start(k), nod = 0.03 * abs(sin(b * PI));
      if (k === 0) return pose({ u, v, arms: [1.75, floor(b / 8) % 2 ? 2.5 + wave(b, 2) * 0.2 : 0.5], out: [-0.35, 0.4], roll: wave(b, 4) * 0.07, lift: nod, legs: [0.1, -0.1] });
      if (k === 3) return pose({ u, v, ...seated, lift: -0.42, legs: [1.2, 1.2], arms: [1.05 + 0.6 * max(0, wave(b, 1)), 1.05 + 0.9 * max(0, wave(b, 2, 0.25))], out: [0.2, 0.05] });
      if (k === 4) return pose({ u, v, turn: -0.45, arms: [1.2 + wave(b, 1) * 0.1, 1.2 - wave(b, 1) * 0.1], out: [wave(b, 4) * 0.2, wave(b, 4, 0.2) * 0.2], lift: nod });
      return pose({ u, v: v + wave(b, 8) * 0.15, turn: k === 1 ? 0.25 : -0.25, arms: [0.8 + wave(b, 0.5) * 0.18, 1.1], out: [-0.25, 0.4], roll: wave(b, 4, k * 0.2) * 0.08, pitch: 0.06 + wave(b, 2) * 0.06, legs: [0.25, -0.25], lift: nod - 0.03 });
    },
  },
  wushu: {
    n: 5, wear: wear(['#f4efe3', '#c8201f'], ['#f4efe3', '#c8201f'], '#ffffff'), props: [{ geo: staff, who: [1, 3], hand: 0 }],
    start: (k) => [(k - 2) * 1.35, k % 2 ? -0.7 : 0.6],
    move(k, b) { const [u, v] = this.start(k), p = steps(FORMS, b + (floor(b / 32) % 2 ? k * 0.5 : 0), 2, 0.4), j = p.lift > 0 ? p.lift : 0; p.u += u; p.v += v; p.lift += j ? 0.1 : 0; return p; },
  },
  swing: {
    n: 6, wear: (k) => (k % 2 ? wear(['#c94c3a', '#d9a441', '#3d7ea6'], '#f0c9a4', '#c94c3a')(k) : wear(['#f4efe3', '#cfd8e6', '#e9e2cf'], '#4a3f35', '#3a2a20')(k)),
    props: [{ geo: () => skirt('#c94c3a', '#ffffff', 0.52, 0.4), who: [1] }, { geo: () => skirt('#d9a441', '#ffffff', 0.52, 0.4), who: [3] }, { geo: () => skirt('#3d7ea6', '#ffffff', 0.52, 0.4), who: [5] }],
    start: (k) => [((k >> 1) - 1) * 2.1 + (k % 2 ? 0.4 : -0.4), (k >> 1) === 1 ? 0.8 : -0.4],
    move(k, b) {
      const c = k >> 1, s = k % 2 ? 1 : -1, part = floor(b / 8) % 4, spin = part === 1 ? smooth((b % 8) / 8) * PI * 2 : part === 3 ? -smooth((b % 8) / 8) * PI * 2 : 0;
      const near = 0.42 + 0.22 * max(0, wave(b, 8, c * 0.2)), w = PI / 2 + spin, kick = wave(b, 2, k % 2 ? 0.5 : 0);
      const twirl = part === 2 && k % 2 ? smooth((b % 8) / 4) * PI * 2 : 0;
      return pose({ u: (c - 1) * 2.1 + sin(w) * s * near, v: (c === 1 ? 0.8 : -0.4) + cos(w) * s * near, turn: w + (s > 0 ? PI : 0) + twirl, arms: twirl && b % 8 < 4 ? [2.9, 0.2] : [1.25, 1.25], out: [-0.05, -0.05], legs: [max(0, kick) * 0.8, max(0, -kick) * 0.8], lift: 0.07 * abs(sin(b * PI)), roll: wave(b, 2) * 0.05 });
    },
  },
  dikir: {
    n: 9, wear: (k) => ({ ...wear(k < 7 ? '#0f7a6b' : '#e0a92e', '#14413b', '#222222')(k), hair: '#17171a' }), props: [{ geo: rebana, who: [8], body: [0, 0.98, -0.34] }],
    start: (k) => (k < 7 ? [k < 4 ? (k - 1.5) * 0.85 : (k - 5) * 0.85, k < 4 ? -0.5 : 0.5] : [k === 7 ? -2.2 : 2.2, 0.2]),
    move(k, b) {
      const [u, v] = this.start(k), c = 0.4 * abs(sin(b * PI));
      if (k === 7) return pose({ u, v, turn: 0.5, arms: [1.9, 0.7 + wave(b, 4) * 0.5], out: [-0.4, 0.4], roll: wave(b, 4) * 0.08 });
      if (k === 8) return pose({ u, v, turn: -0.4, ...seated, arms: [1 + 0.4 * max(0, sin(b * PI * 2)), 1.1], out: [-0.35, -0.25] });
      const p = steps([{ out: [1.5, 0.1], roll: -0.2 }, { arms: [1.3, 1.3], out: [-0.4, -0.4] }, { out: [0.1, 1.5], roll: 0.2 }, { arms: [2.6, 2.6], out: [-0.15, -0.15] }], b + (floor(b / 16) % 2 && k > 3 ? 1 : 0));
      const clap = floor(b / 8) % 2 ? pose({ arms: [1.3, 1.3], out: [-0.45 + c, -0.45 + c], roll: wave(b, 4) * 0.16 }) : p;
      return { ...clap, u, v, ...seated };
    },
  },
  bells: {
    n: 5, wear: wear(['#e07b16', '#b3245f', '#1f8a70'], ['#b3245f', '#e0a92e', '#e07b16'], '#c98e62'), props: [{ geo: () => skirt('#e0a92e', '#b3245f', 0.3, 0.4) }],
    start: (k) => [[0, 1.2], [-1.4, 0.4], [1.4, 0.4], [-2.4, -0.7], [2.4, -0.7]][k],
    move(k, b) { const [u, v] = this.start(k), q = b + (floor(b / 16) % 2 ? abs(u) * 0.35 : 0), p = steps(BELLS, q, 1, 0.35), t = max(0, sin(b * PI * 2)) * 0.22; const m = u > 0.1 ? pose(mirror(p)) : p; m.u += u; m.v += v; if (m.turn === 0 || abs(m.turn) < 0.7) m.legs = [m.legs[0] + (floor(b * 2) % 2 ? t : 0), m.legs[1] + (floor(b * 2) % 2 ? 0 : t)]; return m; },
  },
};
export { clapping, pose, lionHead, lionCloth };
