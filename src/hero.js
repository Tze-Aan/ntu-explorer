// Orbie, the player's character: bends knees and elbows, blends smoothly from one move to the next,
// and wears the NUT shirt.
import * as THREE from '../vendor/three.module.min.js';
import { PHONE } from './config.js';
import { PLAYER_OUTFIT } from './people.js';
import { settings, SHIRTS, onChange } from './settings.js';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const HIP = 0.9, SHOULDER = 1.36, SILK = '#f6c445', N = PHONE ? 12 : 18;
const lambert = (o) => new THREE.MeshLambertMaterial(o);
const REST = { pitch: 0, roll: 0, arms: [[0, 0], [0, 0]], legs: [[0, 0], [0, 0]] };

export class Hero {
  constructor(scene) {
    const o = PLAYER_OUTFIT, skin = lambert({ color: o.skin }), cloth = this.cloth = lambert({ color: '#14285c' }), legs = lambert({ color: o.legs }), shoes = lambert({ color: o.shoes }), hair = lambert({ color: o.hair });
    const add = (to, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; to.add(m); return m; };
    const limb = (r1, r2, l) => new THREE.CapsuleGeometry((r1 + r2) / 2, l, 3, N - 4).translate(0, -l / 2, 0);
    const joint = (to, x, y, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); to.add(g); return g; };
    this.root = new THREE.Group(); this.root.rotation.order = 'YXZ'; scene.add(this.root);
    this.body = joint(this.root, 0, HIP);                       // everything turns about the hips
    const y = (h) => h - HIP;

    // The shirt: a loose tee, wider at the hem. Its front points to -z.
    const tee = new THREE.LatheGeometry([[0.205, 0.83], [0.212, 0.84], [0.2, 1.05], [0.2, 1.25], [0.185, 1.35], [0.13, 1.42], [0.075, 1.45], [0.07, 1.43]].map(([r, h]) => new THREE.Vector2(r, y(h))), N + 6).scale(1.08, 1, 0.74);
    cloth.side = THREE.DoubleSide; add(this.body, tee, cloth);
    const front = 1.75, print = new THREE.CylinderGeometry(0.203, 0.203, 0.15, 14, 1, true, Math.PI - front / 2, front).scale(1.08, 1, 0.76);
    this.canvas = document.createElement('canvas'); this.canvas.width = 512; this.canvas.height = 216;
    this.map = new THREE.CanvasTexture(this.canvas); this.map.colorSpace = THREE.SRGBColorSpace; this.map.anisotropy = 4;
    this.print = add(this.body, print, lambert({ map: this.map, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }), 0, y(1.21)); this.print.castShadow = false;
    add(this.body, new THREE.SphereGeometry(0.19, N, 8).scale(1, 0.5, 0.72), legs, 0, y(0.87));

    // Head
    const head = this.head = joint(this.body, 0, y(1.47));
    add(head, new THREE.CylinderGeometry(0.055, 0.06, 0.1, 10), skin);
    add(head, new THREE.SphereGeometry(0.172, N, 14).scale(0.95, 1.1, 1), skin, 0, 0.18);
    add(head, new THREE.SphereGeometry(0.196, N, 10, 0, Math.PI * 2, 0, Math.PI * 0.54).rotateX(0.5), hair, 0, 0.215, 0.014);
    const dark = new THREE.MeshBasicMaterial({ color: '#221a17' });
    for (const s of [-1, 1]) {
      add(head, new THREE.SphereGeometry(0.021, 8, 8).scale(1, 1.35, 0.5), dark, s * 0.06, 0.185, -0.165).castShadow = false;
      add(head, new THREE.SphereGeometry(0.035, 8, 6), skin, s * 0.163, 0.17, 0);
    }
    add(head, new THREE.TorusGeometry(0.036, 0.007, 6, 10, Math.PI).rotateZ(Math.PI), dark, 0, 0.115, -0.166).castShadow = false;

    // Arms and legs, right side first. Each is an upper part, a lower part and a hand or a shoe.
    this.arms = [1, -1].map((s) => {
      const upper = joint(this.body, s * 0.235, y(SHOULDER)); upper.rotation.order = 'ZXY';
      add(upper, new THREE.CylinderGeometry(0.072, 0.098, 0.23, N - 4).translate(0, -0.09, 0), cloth); add(upper, new THREE.SphereGeometry(0.076, 10, 8), cloth);
      add(upper, limb(0.052, 0.048, 0.27), skin);
      const lower = joint(upper, 0, -0.28); add(lower, limb(0.046, 0.04, 0.22), skin);
      const hand = add(lower, new THREE.SphereGeometry(0.056, 10, 8), skin, 0, -0.27);
      return { upper, lower, hand, s };
    });
    this.legs = [1, -1].map((s) => {
      const upper = joint(this.body, s * 0.095, y(0.86)); add(upper, limb(0.092, 0.084, 0.34), legs);
      const lower = joint(upper, 0, -0.4); add(lower, limb(0.078, 0.066, 0.3), legs);
      add(lower, new THREE.BoxGeometry(0.13, 0.1, 0.28), shoes, 0, -0.4, -0.05);
      return { upper, lower, s };
    });

    // A golden scarf that streams out behind at speed.
    const gold = lambert({ color: SILK, emissive: SILK, emissiveIntensity: 0.25 }); this.tails = [];
    add(this.body, new THREE.TorusGeometry(0.105, 0.042, 8, 16).rotateX(Math.PI / 2), gold, 0, y(1.45));
    let end = this.body, at = [0.05, y(1.45), 0.11];
    for (let i = 0; i < 3; i++) { const t = add(end, new THREE.BoxGeometry(0.12 - i * 0.015, 0.022, 0.25).translate(0, 0, 0.115), gold, ...at); this.tails.push(t); end = t; at = [0, 0, 0.23]; }

    this.act = structuredClone(REST); this.blend = 0; this.flow = 0; this.dip = 0; this.v = new THREE.Vector3();
    this.dress(); onChange(() => this.dress()); document.fonts?.ready.then(() => this.dress());
  }

  // Prints the shirt: NUT in outlined varsity letters, with a small SINGAPORE down the right.
  dress() {
    const [cloth, ink] = SHIRTS[settings.shirt], g = this.canvas.getContext('2d');
    this.cloth.color.set(cloth);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 512, 216); g.lineJoin = 'miter';
    const LETTERS = [                       // corners on a grid 12 wide and 14 high
      [[0, 0], [4.4, 0], [8, 7.2], [8, 3], [6.8, 3], [6.8, 0], [12, 0], [12, 3], [11, 3], [11, 14], [7.8, 14], [4, 6.6], [4, 11], [5.2, 11], [5.2, 14], [0, 14], [0, 11], [1, 11], [1, 3], [0, 3]],
      [[0, 0], [5.2, 0], [5.2, 3], [4.2, 3], [4.2, 10], [5, 11], [7, 11], [7.8, 10], [7.8, 3], [6.8, 3], [6.8, 0], [12, 0], [12, 3], [11, 3], [11, 11.4], [8.6, 14], [3.4, 14], [1, 11.4], [1, 3], [0, 3]],
      [[0, 0], [12, 0], [12, 4.8], [9, 4.8], [9, 3], [7.6, 3], [7.6, 11], [9, 11], [9, 14], [3, 14], [3, 11], [4.4, 11], [4.4, 3], [3, 3], [3, 4.8], [0, 4.8]],
    ];
    const draw = (f) => LETTERS.forEach((pts, i) => { g.setTransform(10.6, 0, 0, 12.4, 16 + i * 147, 20); g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); f(); });
    draw(() => { g.lineWidth = 2; g.strokeStyle = ink; g.stroke(); });
    draw(() => { g.lineWidth = 1.05; g.strokeStyle = cloth; g.stroke(); g.fillStyle = ink; g.fill(); });
    g.setTransform(0, 1, -1, 0, 472, 107); g.fillStyle = ink; g.font = '900 32px Overpass, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SINGAPORE', 0, 0, 190);
    this.map.needsUpdate = true;
  }

  // act: how to hold the body, or null to walk, run or stand. Arms and legs are [shoulder or hip, elbow or knee], right side first.
  update(dt, p, act) {
    const k = 1 - Math.exp(-dt * 10), a = this.act, to = act ?? REST;
    if (act && this.blend < 0.02) Object.assign(a, structuredClone(act));          // starting a new move: no need to come from the old one
    else if (act) {
      a.pitch += (to.pitch - a.pitch) * k; a.roll += (to.roll - a.roll) * k * 0.6;
      for (const part of ['arms', 'legs']) for (const i of [0, 1]) for (const j of [0, 1]) a[part][i][j] += (to[part][i][j] - a[part][i][j]) * k;
    }
    this.blend += ((act ? 1 : 0) - this.blend) * (1 - Math.exp(-dt * 11));
    this.dip = Math.max(this.dip * Math.exp(-dt * 7), p.dip ?? 0); p.dip = 0;
    const b = this.blend, e = p.effort, dip = this.dip * (1 - b), mix = (walk, other) => walk + (other - walk) * b, breath = still ? 0 : Math.sin(performance.now() / 900) * 0.02 * (1 - e);
    this.root.position.set(p.x, p.z + p.height + (Math.abs(Math.cos(p.stride)) * 0.05 * e - dip * 0.26) * (1 - b), -p.y);
    this.root.rotation.set(0, -p.heading, 0);
    this.body.rotation.set(mix(-0.13 * e - dip * 0.5, a.pitch), 0, mix(0, a.roll));
    this.head.rotation.x = -this.body.rotation.x * 0.6 + breath;
    this.legs.forEach((l, i) => {
      const t = p.stride + (i ? Math.PI : 0), lift = Math.max(0, Math.cos(t));
      l.upper.rotation.x = mix(Math.sin(t) * 0.85 * e + 0.13 * e + dip * 1.35, a.legs[i][0]);
      l.lower.rotation.x = mix(-(0.12 + lift * 1.15) * e - dip * 1.75, a.legs[i][1]);
    });
    this.arms.forEach((m, i) => {
      const t = p.stride + (i ? 0 : Math.PI);
      m.upper.rotation.set(mix(Math.sin(t) * 0.75 * e + breath, a.arms[i][0]), 0, m.s * mix(0.16, 0.08));
      m.lower.rotation.x = mix(0.18 + 0.75 * e, a.arms[i][1]);
    });
    this.flow += ((act ? 1 : e) - this.flow) * Math.min(1, dt * 5);
    const now = performance.now() / 1000;
    this.tails.forEach((m, i) => { m.rotation.x = (i ? 0.25 : 1.05) * (1 - this.flow) + (still ? 0 : Math.sin(now * 11 - i * 1.3) * 0.2 * this.flow); });
    this.root.updateMatrixWorld(true);
  }
  // Where a hand is on the map: x, y and height. 0 is the right hand.
  hand(i) { const v = this.arms[i].hand.getWorldPosition(this.v); return [v.x, -v.z, v.y]; }
}
