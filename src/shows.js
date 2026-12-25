// Shows around campus: the schedule, the stages, the performers and their audience, and the "What's on" list.
// The schedule follows the real clock, so everyone who plays at the same moment sees the same show.
import * as THREE from '../vendor/three.module.min.js';
import { PHONE } from './config.js';
import { fadeNear } from './looks.js';
import { outfit, turn } from './people.js';
import { ACTS, clapping, pose, lionHead, lionCloth, shape } from './acts.js';
import { Music, bpm } from './music.js';

export const SLOT = 180, ARRIVE = 25, LEAVE = 20;      // seconds: a new act every 3 minutes, with time to walk on and off
const APART = 45;                                      // each stage starts this much after the one before, so something is always on
const SIGHT = 200, CROWD = PHONE ? 7 : 10, KEY = 'explorer-shows';
const { sin, cos, PI, hypot, floor, max, min } = Math;
const $ = (id) => document.getElementById(id);
const left = (s) => (s < 60 ? `${max(5, Math.ceil(s / 5) * 5)} s` : `${Math.round(s / 60)} min`);

export async function loadShows(campus) {
  const r = await fetch(new URL('../data/shows.json', import.meta.url)); if (!r.ok) throw new Error(`shows.json did not load (${r.status})`);
  return new Shows(campus, await r.json());
}

export class Shows {
  constructor(campus, { stages, acts }) {
    this.campus = campus; this.acts = acts; this.ahead = 0;            // ahead: seconds to move the clock, handy when testing
    try { this.seen = new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]').filter((id) => acts.some((a) => a.id === id))); } catch { this.seen = new Set(); }
    this.stages = stages.map((s, i) => {
      const [x, y, z] = s.pos, at = campus.nearestWalkable(x, y, z), f = s.face * PI / 180;
      const stage = { ...s, i, x: at.x, y: at.y, z: at.z, f, watched: 0 };
      const front = this.spot(stage, 0, 5.4), shows = this;
      // The place in the guide: right in front, where the audience leaves a gap.
      stage.place = { id: s.id, name: s.name, kind: 'Show', role: 'stage', close: 1.3, face: f + PI, ...campus.nearestWalkable(front.x, front.y, front.z), get info() { return shows.info(stage); } };
      campus.addWalls([this.xy(stage, -1.9, -3), this.xy(stage, 1.9, -3)], stage.z - 1, stage.z + 2.9);
      for (const u of [-2.6, 2.6]) { const [px, py] = this.xy(stage, u, -2.7); campus.addSolid({ x: px, y: py, r: 0.4, low: stage.z - 1, high: stage.z + 1.4 }); }
      stage.crowd = [];
      for (let k = 0; k < 40 && stage.crowd.length < CROWD; k++) {
        const a = (k % 2 ? 1 : -1) * (0.24 + (k % 10 >> 1) * 0.2 + floor(k / 10) * 0.06), d = 5.1 + floor(k / 10) * 0.95 + ((k * 7) % 5) * 0.1, p = this.spot(stage, sin(a) * d, cos(a) * d);
        const [cx, cy] = campus.collide(p.x, p.y, p.z, 0.4);
        if (Math.abs(p.z - stage.z) < 1.4 && campus.costAt(p.x, p.y, p.z) && hypot(cx - p.x, cy - p.y) < 0.05 && hypot(p.x - stage.place.x, p.y - stage.place.y) > 1.3) stage.crowd.push({ ...p, home: Math.atan2(stage.x - p.x, stage.y - p.y), heading: 0, k });
      }
      return stage;
    });
    this.places = this.stages.map((s) => s.place);
    this.cast = Object.fromEntries(acts.map((a) => [a.id, { ...a, act: ACTS[a.id], bpm: bpm(a.id) }]));
  }

  // ---- Schedule ----
  now() { return Date.now() / 1000 + this.ahead; }
  // What a stage does now, or `later` shows from now.
  at(stage, later = 0, now = this.now()) {
    const t = now - stage.i * APART, n = floor(t / SLOT), a = this.acts[(((n + later + stage.i * 3) % this.acts.length) + this.acts.length) % this.acts.length], into = t - n * SLOT, from = later * SLOT + ARRIVE - into;
    return { stage, act: a, n: n + later, into, wait: from, rest: from + SLOT - ARRIVE - LEAVE, on: !later && into >= ARRIVE && into < SLOT - LEAVE };
  }
  programme(count = 12) {
    const now = this.now(), list = this.stages.flatMap((s) => [0, 1, 2, 3].map((l) => this.at(s, l, now))).filter((s) => s.rest > 0).sort((a, b) => a.wait - b.wait);
    const on = list.filter((s) => s.on).reverse(); return { on, next: list.filter((s) => !s.on).slice(0, count) };
  }
  info(stage) {
    const s = [0, 1].map((l) => this.at(stage, l)).find((q) => q.rest > 0);
    return `${s.on ? 'On now' : `In ${left(s.wait)}`}: ${s.act.name} (${s.act.what}). A new show starts here every ${SLOT / 60} minutes.`;
  }
  // One line about a show that has a while to go, for players who are just roaming.
  hint(player) {
    const s = this.programme().on.filter((q) => q.rest > 30).sort((a, b) => hypot(a.stage.x - player.x, a.stage.y - player.y) - hypot(b.stage.x - player.x, b.stage.y - player.y))[0];
    return s ? `Live now: ${s.act.name} (${s.act.what}) at ${s.stage.name}.` : null;
  }

  // ---- Places on a stage. u is to the performers' right, v towards the audience. ----
  xy(s, u, v) { return [s.x + sin(s.f) * v + cos(s.f) * u, s.y + cos(s.f) * v - sin(s.f) * u]; }
  spot(s, u, v) { const [x, y] = this.xy(s, u, v); return { x, y, z: this.campus.height(x, y, s.z + 0.8) }; }

  outfits() {
    return [...this.stages.flatMap((s, i) => s.crowd.map((c) => outfit(c.k * 5 + i * 11 + 2))), ...Object.values(this.cast).flatMap(({ act }) => Array.from({ length: act.n }, (_, k) => act.wear(k)))];
  }
  seat(scene, people, first) {
    this.people = people;
    for (const s of this.stages) { for (const c of s.crowd) { c.i = first++; c.heading = c.home; people.pose(c.i, c.x, c.y, c.z, c.home, 0, 0); } this.build(scene, s); }
    const paint = fadeNear(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    for (const c of Object.values(this.cast)) {
      c.first = first; first += c.act.n; c.group = new THREE.Group(); c.group.visible = false; scene.add(c.group); this.hide(c, true);
      const add = (geo, n) => { const m = new THREE.InstancedMesh(geo, paint, n); m.castShadow = true; m.frustumCulled = false; c.group.add(m); return m; };
      c.props = (c.act.props ?? []).map((p) => { const who = p.who ?? Array.from({ length: c.act.n }, (_, k) => k); return { ...p, who, mesh: add(p.geo(), who.length) }; });
      if (c.id === 'lions') { c.heads = add(lionHead(), 2); c.cloth = [add(lionCloth('#d8322a', '#f2b51d'), 7), add(lionCloth('#e8a21a', '#fff3df'), 7)]; }
    }
  }
  // The backdrop with the name of the act on it, and two speakers.
  build(scene, s) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; s.board = c;
    s.map = new THREE.CanvasTexture(c); s.map.colorSpace = THREE.SRGBColorSpace; s.map.anisotropy = 4;
    const g = new THREE.Group(), box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), back = 3;
    const frame = [[box(3.9, 1.95, 0.05, 0, 1.85, back), '#101c3e']];
    for (const x of [-1.9, 1.9]) frame.push([box(0.07, 2.85, 0.07, x, 1.42, back), '#3a4152'], [box(0.1, 0.06, 0.9, x, 0.03, back), '#3a4152']);
    for (const x of [-2.6, 2.6]) { frame.push([box(0.5, 1.25, 0.42, x, 0.63, 2.7), '#23262d']); for (const [y, r] of [[0.42, 0.18], [0.9, 0.11]]) frame.push([new THREE.CylinderGeometry(r, r, 0.03, 16).rotateX(PI / 2).translate(x, y, 2.48), '#5a606c']); }
    const solid = new THREE.Mesh(shape(...frame), new THREE.MeshLambertMaterial({ vertexColors: true })); solid.castShadow = solid.receiveShadow = true;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(3.76, 1.88).rotateY(PI).translate(0, 1.85, back - 0.035), new THREE.MeshLambertMaterial({ map: s.map, emissive: '#ffffff', emissiveMap: s.map, emissiveIntensity: 0.25 }));
    g.add(solid, face); g.position.set(s.x, s.z, -s.y); g.rotation.y = -s.f; scene.add(g);
  }
  paint(s, now) {
    const show = this.at(s, 0, now), next = this.at(s, 1, now), after = show.into >= SLOT - LEAVE, key = `${show.n}${after}`;
    if (s.painted === key) return; s.painted = key;
    const g = s.board.getContext('2d'), fit = (text, y, size, weight, color) => { do g.font = `${weight} ${size}px Overpass, Arial, sans-serif`; while (g.measureText(text).width > 920 && (size -= 4)); g.fillStyle = color; g.fillText(text, 512, y); };
    g.fillStyle = '#16264f'; g.fillRect(0, 0, 1024, 512); g.fillStyle = '#d8322a'; g.fillRect(0, 0, 1024, 26); g.fillStyle = '#f2b51d'; g.fillRect(0, 26, 1024, 10);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const { act } = after ? next : show; if (after) fit('Up next', 110, 50, 700, '#ffffff');
    fit(act.name, 230, 132, 900, '#ffffff'); fit(act.what, 340, 68, 700, '#f2b51d'); if (!after) fit(`Next: ${next.act.name}`, 445, 44, 400, '#c7d0e8');
    s.map.needsUpdate = true;
  }

  // The way performers walk on and off, worked out the first time it is needed.
  way(s) {
    if (s.way) return s.way;
    const to = this.campus.places.find((p) => p.id === s.from), pts = (to && this.campus.findPath({ x: s.x, y: s.y, z: s.z, floor: s.z }, to)) || [[s.x, s.y, s.z]], len = [0];
    for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return (s.way = { pts, len, total: min(34, len.at(-1)) });
  }
  along(w, d) {
    let i = 1; while (i < w.len.length - 1 && w.len[i] < d) i++;
    const a = w.pts[i - 1], b = w.pts[i] ?? a, k = (d - w.len[i - 1]) / ((w.len[i] - w.len[i - 1]) || 1);
    return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, z: a[2] + (b[2] - a[2]) * k, heading: Math.atan2(b[0] - a[0], b[1] - a[1]) };
  }

  hide(c, now) { if (!now && !c.shown) return; c.shown = false; c.group.visible = false; for (let k = 0; k < c.act.n; k++) this.people.pose(c.first + k, 0, 0, -1000, 0, 0, 0); }

  // Everyone on one stage. t: seconds since the slot began.
  perform(s, c, t) {
    const { act, first } = c, { people, campus } = this, b = max(0, t - ARRIVE) * c.bpm / 60, begin = act.start.bind(act), w = this.way(s);
    c.shown = c.group.visible = true;
    const leaving = t > SLOT - LEAVE, walking = t < ARRIVE || leaving;
    let anyone = false;
    for (let k = 0; k < act.n; k++) {
      const i = first + k;
      if (!walking) {
        const p = act.move(k, b), ease = max(0, 1 - (t - ARRIVE) / 0.8), [u0, v0] = begin(k), u = p.u + (u0 - p.u) * ease, v = p.v + (v0 - p.v) * ease;
        const heading = s.f + p.turn, over = p.flip ? 0.95 * sin(p.flip) : 0, [x, y] = this.xy(s, u, v), z = campus.height(x, y, s.z + 0.8);
        people.pose(i, x + sin(heading) * over, y + cos(heading) * over, z + p.lift + (p.flip ? 0.95 * (1 - cos(p.flip)) : 0), heading, 0, 0, { ...p, pitch: p.pitch + p.flip });
        anyone = true;
      } else {
        // In a line, one after the other. The last steps lead from the path to their own spot.
        const go = leaving ? (t - (SLOT - LEAVE) - 3.5 - k * 0.45) * 2.4 : (ARRIVE - 1 - (act.n - k) * 0.45 - t) * 2.1, [u, v] = begin(k), spot = this.spot(s, u, v), bow = leaving && go < 0;
        if (go > w.total) { people.pose(i, 0, 0, -1000, 0, 0, 0); continue; }
        anyone = true;
        if (go <= 0) people.pose(i, spot.x, spot.y, spot.z, s.f, 0, 0, pose({ pitch: bow && t - (SLOT - LEAVE) < 2.6 ? -0.75 * sin((t - (SLOT - LEAVE)) / 2.6 * PI) : 0 }));
        else {
          const p = this.along(w, go), near = min(1, go / 4), x = spot.x + (p.x - spot.x) * near, y = spot.y + (p.y - spot.y) * near, at = this.along(w, 4);
          const out = near < 1 ? Math.atan2(at.x - spot.x, at.y - spot.y) : p.heading;
          people.pose(i, x, y, campus.height(x, y, (near < 1 ? s.z : p.z) + 0.8), out + (leaving ? 0 : PI), go * 2.3, 0.45);
        }
      }
    }
    if (!anyone) { this.hide(c); return; }
    // The things they carry follow their hands and bodies. Drums and stools stand ready on the stage.
    this.m ??= new THREE.Matrix4(); this.o ??= new THREE.Object3D(); const { m, o } = this;
    for (const p of c.props) {
      p.who.forEach((k, j) => {
        if (p.ground) {
          const [u, v] = begin(k), face = act.n && !walking ? act.move(k, 0).turn : 0, spot = this.spot(s, u + sin(face) * p.ground[1] + p.ground[0], v + cos(face) * p.ground[1]);
          o.position.set(spot.x, spot.z, -spot.y); o.rotation.set(0, -(s.f + face), 0); o.updateMatrix(); m.copy(o.matrix);
        } else if (p.hand !== undefined) people.limb(first + k, p.hand, m).multiply(this.palm ??= new THREE.Matrix4().makeTranslation(0, -0.53, 0));
        else people.torso(first + k, m).multiply(new THREE.Matrix4().makeTranslation(...(p.body ?? [0, 0, 0])));
        p.mesh.setMatrixAt(j, m);
      });
      p.mesh.instanceMatrix.needsUpdate = true;
    }
    if (c.heads) this.lions(s, c, walking ? 0 : b, walking);
  }
  lions(s, c, b, away) {
    const { o } = this;
    c.heads.visible = true;
    for (const i of [0, 1]) {
      const l = c.act.lion(i, b), f = s.f + l.turn, [x, y] = this.xy(s, l.u, l.v), z = this.campus.height(x, y, s.z + 0.8), low = away ? -0.62 : 0;       // between shows the lions sleep on the ground
      const put = (mesh, n, d, h, pitch, side = 0) => { o.position.set(x + sin(f) * d + cos(f) * side, z + h, -(y + cos(f) * d - sin(f) * side)); o.rotation.set(pitch, -f, 0, 'YXZ'); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); };
      const nod = away ? 0 : l.nod, head = 1.42 + l.rear * 0.55 + nod * 0.07 + low;
      put(c.heads, i, 0.85, head, 0.1 + l.rear * 0.4 + nod * 0.16, l.sway * 0.08);
      for (let q = 0; q < 7; q++) { const k = q / 6, h = 1.0 + (head - 1.22) * (1 - k) ** 1.6 + (away ? low * k : sin(b * PI * 2 - q * 0.9) * 0.035); put(c.cloth[i], q, 0.56 - k * 1.62, h, l.rear * 0.4 * (1 - k), (away ? 0 : sin(b * PI / 2 - q * 0.6)) * 0.07); }
      c.cloth[i].instanceMatrix.needsUpdate = true;
    }
    c.heads.instanceMatrix.needsUpdate = true;
  }

  // Call once a frame. watching: the player is on foot and could be in the audience.
  update(dt, player, watching) {
    const now = this.now(), used = new Set();
    this.close = null; let loud = 0, tune = null;
    for (const s of this.stages) {
      const d = hypot(s.x - player.x, s.y - player.y), far = d > SIGHT, show = this.at(s, 0, now), c = this.cast[show.act.id];
      if (far) { if (!s.far) for (const p of s.crowd) this.people.pose(p.i, 0, 0, -1000, 0, 0, 0); s.far = true; continue; }
      s.far = false; this.paint(s, now); used.add(c); this.perform(s, c, show.into);
      const b = (show.into - ARRIVE) * c.bpm / 60, over = show.into - (SLOT - LEAVE), party = this.cheered === s && now < this.until;
      for (const p of s.crowd) {
        // Watching, clapping along, chatting to a neighbour between shows.
        const chat = !show.on && (over < 0 || over > 7), to = chat ? p.home + (p.k % 2 ? 1.1 : -1.1) * (p.k % 3 ? 1 : 0.2) : p.home;
        p.heading = turn(p.heading, to, dt * 2.5);
        const hands = party || (over >= 0 && over < 7) ? pose({ arms: [2.7 + sin(now * 9 + p.k) * 0.25, 2.7 + sin(now * 9 + p.k + 1) * 0.25], out: [0.15, 0.15], lift: p.k % 2 ? 0.12 * Math.abs(sin(now * 6 + p.k)) : 0 })
          : show.on && (p.k + floor(b / 16)) % 3 === 0 ? clapping(b) : pose({ roll: show.on ? sin(b * PI / 2 + p.k) * 0.03 : 0, arms: chat && p.k % 3 === 0 ? [0.9 + sin(now * 3 + p.k) * 0.3, 0.1] : [0.05, 0.05] });
        this.people.pose(p.i, p.x, p.y, p.z, p.heading, 0, 0, hands);
      }
      const high = Math.abs(player.z - s.z), near = max(0, 1 - hypot(d, high * 2) / 60) ** 1.7;
      if (near > loud && show.on) { loud = near; tune = [c.id, show.into - ARRIVE]; }
      if (over >= 0 && over < 6 && near > 0.1 && this.sound?.on) { this.claps = (this.claps ?? 0) - dt; if (this.claps < 0) { this.claps = 0.035; this.sound.puff(1100 + Math.random() * 900, 800, 0.07, 0.16 * near, 1.3); } }
      if (watching && d < 11 && high < 2.5 && show.on) {
        this.close = show;
        if (s.watching !== show.n) { s.watching = show.n; s.watched = 0; }
        s.watched += dt; if (s.watched > 12) this.mark(show.act.id);
      }
    }
    for (const c of Object.values(this.cast)) if (!used.has(c)) this.hide(c);
    this.music?.update(tune?.[0] ?? null, tune?.[1] ?? 0, loud);
  }
  hear(sound) { this.sound = sound; this.music = new Music(sound); }
  mark(id) {
    if (this.seen.has(id)) return; this.seen.add(id);
    try { localStorage.setItem(KEY, JSON.stringify([...this.seen])); } catch { /* private mode */ }
    const n = this.seen.size, all = this.acts.length; this.news = n === all ? `You've seen all ${all} groups. Campus superfan!` : `${n} of ${all} groups seen.`;
  }
  // The player cheers, and the crowd joins in.
  cheer() {
    const { close } = this; if (!close) return;
    this.cheered = close.stage; this.until = this.now() + 4; close.stage.cheers = close.n; this.mark(close.act.id);
    for (let i = 0; i < 14; i++) setTimeout(() => this.sound?.puff(900 + Math.random() * 1400, 700, 0.12, 0.2, 1.1), i * 70 + Math.random() * 60);
  }
  get cheering() { return this.now() < (this.until ?? 0) ? { pitch: 0, roll: 0, arms: [[2.75 + sin(this.now() * 9) * 0.25, 0.25], [2.75 + sin(this.now() * 9 + 1) * 0.25, 0.25]], legs: [[0, 0], [0, 0]] } : null; }
  // What the panel at the bottom says when you stand in front of a show.
  get panel() {
    const c = this.close; if (!c || c.stage.cheers === c.n) return null;
    return { cheer: true, action: 'Cheer', name: c.act.name, line: `${c.act.what}, ${left(c.rest)} to go` };
  }
}

// The "What's on" list.
export class Programme {
  constructor(shows, on) {
    this.shows = shows; this.on = on; this.box = $('shows');
    $('shows-open').onclick = () => { this.draw(); this.box.showModal(); this.box.scrollTop = 0; };
    $('shows-close').onclick = () => this.box.close();
    this.box.onclick = (e) => { if (e.target === this.box) this.box.close(); };
    setInterval(() => { if (this.box.open) this.draw(); }, 5000);
  }
  draw() {
    const { shows } = this, { on, next } = shows.programme(), me = this.on.player();
    $('shows-seen').textContent = `${shows.seen.size} of ${shows.acts.length} seen`;
    const row = (s) => {
      const li = document.createElement('li'), b = document.createElement('button'), when = document.createElement('span'), more = document.createElement('small');
      when.textContent = s.on ? `${left(s.rest)} left` : `in ${left(s.wait)}`;
      more.textContent = `${s.act.what} · ${s.stage.name}, ${this.on.metres(hypot(s.stage.x - me.x, s.stage.y - me.y)).replace(' ', '\u00a0')}${shows.seen.has(s.act.id) ? ' · Seen' : ''}`;
      b.append(s.act.name, when, more); b.onclick = () => { this.box.close(); this.on.go(s.stage.place); }; li.append(b); return li;
    };
    // Update in place, so that a tap never lands on a row that has just been replaced.
    const key = [...on, ...next].map((s) => s.act.id + s.stage.id + s.on).join();
    const fresh = [on.map(row), next.map(row)], lists = [$('shows-now'), $('shows-next')];
    if (this.key === key) lists.forEach((u, i) => [...u.children].forEach((li, k) => ['span', 'small'].forEach((q) => { li.querySelector(q).textContent = fresh[i][k].querySelector(q).textContent; })));
    else lists.forEach((u, i) => u.replaceChildren(...fresh[i]));
    this.key = key; $('shows-none').hidden = !!on.length;
  }
}
