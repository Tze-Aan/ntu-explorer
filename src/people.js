// Draws everyone on campus except the player (see hero.js), from a few shared shapes.
import * as THREE from '../vendor/three.module.min.js';
import { PHONE } from './config.js';
import { fadeNear } from './looks.js';

const SIGHT = 220;                         // people further than this from the player are too small to see
const cap = (r, l) => new THREE.CapsuleGeometry(r, l, PHONE ? 3 : 4, PHONE ? 8 : 10);
// Each part: shape, which outfit colour it uses, where it hangs from, and how it swings.
const PARTS = [
  { geo: cap(0.095, 0.6).translate(0, -0.36, 0), color: 'legs', at: [0.1, 0.86, 0], swing: 1 },
  { geo: cap(0.095, 0.6).translate(0, -0.36, 0), color: 'legs', at: [-0.1, 0.86, 0], swing: -1 },
  { geo: new THREE.BoxGeometry(0.17, 0.11, 0.3).translate(0, -0.8, -0.05), color: 'shoes', at: [0.1, 0.86, 0], swing: 1 },
  { geo: new THREE.BoxGeometry(0.17, 0.11, 0.3).translate(0, -0.8, -0.05), color: 'shoes', at: [-0.1, 0.86, 0], swing: -1 },
  { geo: cap(0.21, 0.32).scale(1, 1, 0.72), color: 'top', at: [0, 1.13, 0] },
  { geo: cap(0.065, 0.46).translate(0, -0.25, 0), color: 'skin', at: [0.27, 1.36, 0], swing: -0.8, lean: 0.12 },
  { geo: cap(0.065, 0.46).translate(0, -0.25, 0), color: 'skin', at: [-0.27, 1.36, 0], swing: 0.8, lean: -0.12 },
  { geo: cap(0.09, 0.12).translate(0, -0.1, 0), color: 'top', at: [0.27, 1.36, 0], swing: -0.8, lean: 0.12 },
  { geo: cap(0.09, 0.12).translate(0, -0.1, 0), color: 'top', at: [-0.27, 1.36, 0], swing: 0.8, lean: -0.12 },
  { geo: new THREE.SphereGeometry(0.175, 18, 14).scale(0.95, 1.1, 1), color: 'skin', at: [0, 1.63, 0] },
  { geo: new THREE.SphereGeometry(0.2, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.56).rotateX(0.42), color: 'hair', at: [0, 1.66, 0.012] },
  { geo: new THREE.SphereGeometry(0.02, 8, 6).scale(1, 1.35, 0.5), color: 'face', at: [0.06, 1.645, -0.168] },
  { geo: new THREE.SphereGeometry(0.02, 8, 6).scale(1, 1.35, 0.5), color: 'face', at: [-0.06, 1.645, -0.168] },
  { geo: new THREE.TorusGeometry(0.036, 0.007, 5, 8, Math.PI).rotateZ(Math.PI), color: 'face', at: [0, 1.575, -0.168] },
  { geo: new THREE.BoxGeometry(0.33, 0.42, 0.17), color: 'bag', at: [0, 1.17, 0.22] },
];
const ARM = PARTS.findIndex((p) => p.color === 'skin' && p.swing), TORSO = PARTS.findIndex((p) => p.color === 'top'), LOWER = new THREE.Matrix4().makeTranslation(...PARTS[TORSO].at.map((v) => -v));

export class People {
  constructor(scene, outfits) {
    this.meshes = PARTS.map((p) => {
      const m = new THREE.InstancedMesh(p.geo, fadeNear(new THREE.MeshLambertMaterial()), outfits.length);
      m.castShadow = p.color !== 'face'; m.frustumCulled = false;
      outfits.forEach((o, i) => m.setColorAt(i, new THREE.Color(o[p.color] ?? '#221a17')));
      m.userData = { poses: new Float32Array(outfits.length * 16), colors: m.instanceColor.array.slice() };
      scene.add(m);
      return m;
    });
    this.at = outfits.map(() => [0, -1e6]); this.bare = outfits.map((o) => !o.bag);          // some carry no bag
    this.body = new THREE.Object3D();
    this.part = new THREE.Object3D();
    this.body.add(this.part);
  }

  // heading 0 is north, turning clockwise. effort is 0 when still and 1 at a run.
  // act, if given, sets the body for moves other than walking: { pitch, roll, arms: [right, left], legs: [right, left] }.
  // It can also have out: [right, left], how far the arms are lifted sideways, and only: 'legs', for someone inside a costume.
  pose(i, x, y, height, heading, stride, effort, act) {
    this.at[i] = height < -500 ? [0, -1e6] : [x, y];              // far below the ground means not there
    this.body.position.set(x, height + Math.abs(Math.sin(stride)) * 0.05 * effort, -y);
    this.body.rotation.set(act?.pitch ?? -0.1 * effort, -heading, act?.roll ?? 0, 'YXZ');
    this.body.updateMatrixWorld();
    PARTS.forEach((p, k) => {
      if (p.color === 'bag' && this.bare[i]) return;                 // stays zero, so it is not drawn
      this.part.position.set(...p.at);
      const leg = p.color === 'legs' || p.color === 'shoes';
      if (act?.only === 'legs' && !leg) { this.meshes[k].userData.poses.fill(0, i * 16, i * 16 + 16); return; }
      const limb = act && p.swing && (leg ? act.legs : act.arms)[p.at[0] > 0 ? 0 : 1];
      this.part.rotation.set(limb ?? (p.swing ?? 0) * Math.sin(stride) * 0.95 * effort, 0, (p.lean ?? 0) + (act?.out && p.lean ? Math.sign(p.lean) * act.out[p.lean > 0 ? 0 : 1] : 0));
      this.part.updateMatrixWorld();
      this.part.matrixWorld.toArray(this.meshes[k].userData.poses, i * 16);
    });
  }
  // Where someone's arm (0 is the right one) or body is, to put things in their hands or on them.
  limb(i, side, m) { return m.fromArray(this.meshes[ARM + side].userData.poses, i * 16); }
  torso(i, m) { return m.fromArray(this.meshes[TORSO].userData.poses, i * 16).multiply(LOWER); }
  watch(x, y) { this.from = [x, y]; }             // where the player is
  // Call once everyone is posed. Only the people close enough to see are drawn.
  commit() {
    const [px, py] = this.from, close = [];
    this.at.forEach(([x, y], i) => { if (Math.hypot(x - px, y - py) < SIGHT) close.push(i); });
    const same = close.length === this.close?.length && close.every((i, n) => i === this.close[n]);
    this.close = close;
    for (const m of this.meshes) {
      const { poses, colors } = m.userData;
      close.forEach((i, n) => {
        for (let k = 0; k < 16; k++) m.instanceMatrix.array[n * 16 + k] = poses[i * 16 + k];
        if (!same) for (let k = 0; k < 3; k++) m.instanceColor.array[n * 3 + k] = colors[i * 3 + k];
      });
      m.count = close.length; m.instanceMatrix.needsUpdate = true;
      if (!same) m.instanceColor.needsUpdate = true;
    }
  }
}

const pick = (list, i) => list[i % list.length];
export const PLAYER_OUTFIT = { skin: '#e2ae86', hair: '#2a211d', legs: '#4a4038', shoes: '#ffffff' };       // his shirt is in settings.js
export const outfit = (i) => ({
  skin: pick(['#e8b991', '#c98e62', '#8d5a3a', '#f0c9a4', '#a9714a'], i * 3 + 1),
  hair: pick(['#1f1a18', '#2b2320', '#4a3020', '#191919'], i),
  top: pick(['#f4efe3', '#3d7ea6', '#f2b51d', '#4c9a6a', '#8d6fb0', '#e07a5f', '#33415c'], i * 5 + 2),
  legs: pick(['#33415c', '#5a6068', '#c9b48f', '#22262b'], i),
  shoes: pick(['#ffffff', '#333333', '#c94c3a'], i),
  bag: pick(['#33415c', '#22262b', '#7a4b32', '#4c9a6a', '#b0b5ba'], i * 2),
});

// Students who stroll back and forth between places, so the campus feels lived in.
export class Strollers {
  constructor(lines, people, firstIndex, campus) {
    this.campus = campus;
    this.people = people;
    this.list = lines.map((pts, i) => {
      const len = [0];
      for (let k = 1; k < pts.length; k++) len.push(len[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
      const total = len.at(-1);
      return { i: firstIndex + i, pts, len, total, at: (total * ((i * 0.37) % 1)), dir: i % 2 ? 1 : -1, speed: 1.3 + (i % 5) * 0.12, side: ((i % 3) - 1) * 0.7, heading: 0, k: 1 };
    });
  }
  update(dt) {
    for (const s of this.list) {
      s.at += s.dir * s.speed * dt;
      if (s.at > s.total) { s.at = s.total; s.dir = -1; }
      if (s.at < 0) { s.at = 0; s.dir = 1; }
      while (s.k < s.len.length - 1 && s.len[s.k] < s.at) s.k++;
      while (s.k > 1 && s.len[s.k - 1] > s.at) s.k--;
      const a = s.pts[s.k - 1], b = s.pts[s.k], l = s.len[s.k] - s.len[s.k - 1] || 1, t = (s.at - s.len[s.k - 1]) / l;
      const dx = (b[0] - a[0]) / l, dy = (b[1] - a[1]) / l;
      s.heading = turn(s.heading, Math.atan2(dx * s.dir, dy * s.dir), dt * 5);
      const x = a[0] + dx * l * t + dy * s.side, y = a[1] + dy * l * t - dx * s.side;
      const z = this.campus.height(x, y, a[2] + (b[2] - a[2]) * t + 0.4);
      s.z = s.z === undefined ? z : s.z + (z - s.z) * Math.min(1, dt * 9);
      s.x = x; s.y = y;
      this.people.pose(s.i, x, y, s.z, s.heading, s.at * 2.3, 0.45);
    }
  }
}

// Turns angle a towards b by at most the given amount, the short way round.
export function turn(a, b, max) {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + Math.max(-max, Math.min(max, d));
}
