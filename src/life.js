// Campus life: students with a name, a course and things they care about. They walk to places that make sense for
// the time of day in Singapore, stop to talk with each other, pass on news, and visit profs.
// All of it goes on across the whole campus, whether or not the player is near.
import { turn, outfit } from './people.js';
import { singapore, teaching, nextTerm, niceDate } from './time.js';
import { fingerprint } from './campus.js';
import { START } from './config.js';

const NEAR = 240;                          // people further away than this are not drawn, so they skip the fine steps
const CIRCLE = 0.95, SEATS = 5;            // people stand in circles of this radius to talk
const ROAD = Math.fround(1.9);              // see COST in campus.js
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const spread = (a, b) => a + Math.random() * (b - a);
const near = (a, b, d) => Math.abs(a.x - b.x) < d && Math.abs(a.y - b.y) < d && Math.abs(a.z - b.z) < 2.5 && Math.hypot(a.x - b.x, a.y - b.y) < d;
const store = (key, value) => { try { if (value === undefined) return JSON.parse(localStorage.getItem(key)); localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ } return null; };

export async function loadLife(campus, guide, shows) {
  const get = async (f) => { const r = await fetch(new URL(`../data/${f}.json`, import.meta.url)); if (!r.ok) throw new Error(`${f}.json did not load (${r.status})`); return r.json(); };
  const [students, talk, walks] = await Promise.all(['students', 'chatter', 'walks'].map(get));
  return new Life(campus, guide, shows, students, talk, walks);
}

export class Life {
  constructor(campus, guide, shows, students, talk, walks) {
    Object.assign(this, { campus, guide, shows, students, talk }); this.clock = 0; this.recent = []; this.weather = null;
    this.met = new Set(store('explorer-met') ?? []);
    this.build(walks.map === fingerprint(campus) ? walks.walks : this.oldWalks());
    this.list = students.names.map((name, i) => {
      const kind = students.kinds[i % students.kinds.length], year = kind.id === 'freshie' ? 1 : kind.id === 'senior' ? 4 : 1 + ((i * 7) % 4);
      return { i, id: name, name, kind, year, course: students.courses[(i * 5 + 3) % students.courses.length], heard: new Map(), speed: 1.25 + (i % 6) * 0.11, side: 0.3 + (i % 4) * 0.13, voice: 210 + ((i * 53) % 190), heading: 0, going: 0, stride: 0, goal: null };
    });
    for (const n of [...talk.news, ...talk.secrets]) for (let k = 0; k < 3; k++) pick(this.list).heard.set(n.id, null);
    for (const s of this.list) this.settle(s);
    this.skip(400);                          // so that people are already in the middle of their day when you arrive
  }

  // ---- The places people go to and the walks between them ----
  oldWalks() {                               // from the map itself, for when walks.json was made for another map
    const at = ([x, y, z]) => this.campus.places.map((p) => [Math.hypot(p.x - x, p.y - y) + Math.abs(p.z - z), p.id]).sort((a, b) => a[0] - b[0])[0];
    return this.campus.strolls.map((pts) => ({ a: at(pts[0]), b: at(pts.at(-1)), pts })).filter((w) => w.a[0] < 20 && w.b[0] < 20 && w.a[1] !== w.b[1]).map((w) => ({ a: w.a[1], b: w.b[1], pts: w.pts }));
  }
  build(walks) {
    const nodes = this.nodes = new Map();
    const node = (id) => {
      const place = this.campus.places.find((p) => p.id === id) ?? this.guide.profs.find((p) => p.id === id);
      if (place && !nodes.has(id)) nodes.set(id, { id, place, links: [], circles: null, prof: place.role === 'prof' ? this.guide.keeper(place) : null });
      return nodes.get(id);
    };
    // Nobody walks across a stage.
    const clear = ({ pts }) => !this.shows.stages.some((s) => pts.some((p, i) => { const q = pts[i - 1] ?? p, dx = p[0] - q[0], dy = p[1] - q[1], t = Math.max(0, Math.min(1, ((s.x - q[0]) * dx + (s.y - q[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.abs(p[2] - s.z) < 3 && Math.hypot(q[0] + dx * t - s.x, q[1] + dy * t - s.y) < 6; }));
    for (const { a, b, pts } of walks.filter(clear)) {
      const from = node(a), to = node(b);
      if (!from || !to) continue;
      const len = [0]; for (let k = 1; k < pts.length; k++) len.push(len[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
      const back = pts.slice().reverse(), total = len.at(-1);
      from.links.push({ to, pts, len }); to.links.push({ to: from, pts: back, len: len.map((l) => total - l).reverse() });
    }
    // The shortest way from everywhere to everywhere, once and for all.
    for (const start of nodes.values()) {
      start.far = new Map([[start, 0]]); start.via = new Map();
      const todo = [start];
      while (todo.length) {
        todo.sort((p, q) => start.far.get(q) - start.far.get(p)); const n = todo.pop();
        if (n.prof && n !== start) continue;           // nobody walks through a prof
        for (const l of n.links) { const d = start.far.get(n) + l.len.at(-1); if (d < (start.far.get(l.to) ?? Infinity)) { start.far.set(l.to, d); start.via.set(l.to, { from: n, link: l }); if (!todo.includes(l.to)) todo.push(l.to); } }
      }
    }
  }
  way(from, to) { const legs = []; for (let n = to; n !== from;) { const v = from.via.get(n); if (!v) return null; legs.unshift(v.link); n = v.from; } return legs; }
  // Free spots near a place where a few people can stand in a circle and still leave the way clear.
  circles(node) {
    if (node.circles) return node.circles;
    const { campus } = this, { x, y, z } = node.place, out = node.circles = [];
    if (node.prof) {                         // beside the spot where you would stand yourself
      const k = node.prof, a = Math.atan2(x - k.x, y - k.y);
      const spot = [0.6, -0.6, 0].map((s) => ({ x: k.x + Math.sin(a + s) * 1.5, y: k.y + Math.cos(a + s) * 1.5, z })).find((p) => campus.stroll(x, y, z, p.x, p.y) !== null) ?? { x, y, z };
      out.push({ x: k.x, y: k.y, z, seats: [spot], members: [], prof: { name: k.target.name, prof: k.target, keeper: k, voice: 130, get x() { return k.x; }, get y() { return k.y; }, get z() { return k.z; }, get heading() { return k.heading; } } });
      return out;
    }
    // On a path or a plaza if there is room, otherwise on the grass beside it.
    for (const ground of [1.4, 2.3]) for (let r = 3.5; r < (out.length ? 13 : 24) && out.length < 3; r += 1.6) for (let a = 0; a < 9 && out.length < 3; a++) {
      const cx = x + Math.sin(a * 2.4 + r) * r, cy = y + Math.cos(a * 2.4 + r) * r, cost = campus.costAt(cx, cy, z);
      if (node.id === START && Math.hypot(cx - x - 3, cy - y + 4) < 4.5) continue;            // where the player begins
      if (!cost || cost > ground || cost === ROAD || out.some((c) => Math.hypot(c.x - cx, c.y - cy) < 5.5) || this.shows.stages.some((s) => Math.hypot(s.x - cx, s.y - cy) < 11) || this.guide.keepers.some((k) => Math.hypot(k.x - cx, k.y - cy) < 3.2 && Math.abs(k.z - z) < 3)) continue;
      const h = campus.stroll(x, y, z, cx, cy);
      if (h === null) continue;
      const seats = Array.from({ length: SEATS }, (_, k) => { const t = (k / SEATS) * Math.PI * 2 + a; return { x: cx + Math.sin(t) * CIRCLE, y: cy + Math.cos(t) * CIRCLE, z: h }; });
      if (seats.every((s) => campus.costAt(s.x, s.y, h) && Math.abs((s.z = campus.height(s.x, s.y, h + 0.3)) - h) < 0.35 && Math.hypot(...campus.collide(s.x, s.y, h, 0.4).map((v, i) => v - [s.x, s.y][i])) < 0.05)) out.push({ x: cx, y: cy, z: h, seats, members: [] });
    }
    return out;
  }

  // ---- What people decide to do ----
  get time() { const t = singapore(); return { ...t, hour: t.mins / 60, term: teaching(t.date) }; }
  wish(kind, { hour: h, term, day }) {       // how much people want to be at a kind of place at this hour
    const lesson = term && day < 5 && h >= 8 && h < 18;
    switch (kind) {
      case 'Eat': return h > 11 && h < 14 ? 8 : h > 17.5 && h < 21 ? 7 : h > 7 && h < 10 ? 4 : 2;
      case 'Learn': return lesson ? 6 : 1.5;
      case 'Study': return h > 9 && h < 23 ? 5 : 1;
      case 'Live': return h > 21 || h < 7 ? 6 : 2;
      case 'Play': return h > 16 && h < 21 ? 4 : 1;
      case 'Help': return h > 9 && h < 17 ? 1.5 : 0.4;
      case 'Prof': return h > 8 && h < 22 ? 1.2 : 0.4;
      default: return 1.8;
    }
  }
  plan(s) {                                  // where to go next, and why
    const t = this.time, options = [...s.node.far].filter(([n]) => n !== s.node && !(n.prof && this.circles(n)[0].members.length)).map(([n, d]) => [n, this.wish(n.place.kind, t) / (1 + (d / 170) ** 2)]);
    let r = Math.random() * options.reduce((sum, o) => sum + o[1], 0);
    const to = (options.find((o) => (r -= o[1]) < 0) ?? options[0])?.[0];
    if (!to) return null;
    const { why } = this.students, { kind, name } = to.place, taught = this.guide.profs.filter((p) => p.code);
    const reason = pick(kind === 'Learn' && t.term && t.hour > 8 && t.hour < 18 ? why.class : why[kind] ?? why.Visit).replace('{place}', name).replace('{code}', pick(taught).code);
    const term = !t.term && nextTerm(t.date);
    return { node: to, place: to.place, reason: (term && Math.random() < 0.5 ? pick(why.break).replace('{term}', niceDate(term)) : '') + reason };
  }
  settle(s) {                                // the first spot of the day
    const homes = [...this.nodes.values()].filter((n) => !n.prof), t = this.time;
    let r = Math.random() * homes.reduce((sum, n) => sum + this.wish(n.place.kind, t), 0);
    s.node = homes.find((n) => (r -= this.wish(n.place.kind, t)) < 0) ?? homes[0];
    Object.assign(s, { x: s.node.place.x, y: s.node.place.y, z: s.node.place.z });
    this.arrive(s);
  }
  leave(s) {
    const plan = s.goal ?? this.plan(s);
    if (s.circle) s.circle.members = s.circle.members.filter((m) => m !== s);
    const legs = plan && this.way(s.node, plan.node);
    if (!legs) { s.until = this.clock + 30; return; }
    const p = s.node.place, first = { pts: [[s.x, s.y, s.z], [p.x, p.y, p.z]], len: [0, Math.max(0.1, Math.hypot(s.x - p.x, s.y - p.y))], to: s.node, plain: true };
    Object.assign(s, { goal: plan, circle: null, seat: null, legs: [first, ...legs], at: 0, k: 1 });
  }
  arrive(s) {
    s.goal = null; s.legs = null;
    const free = this.circles(s.node).filter((c) => c.members.length < Math.min(4, c.seats.length));
    const c = free.sort((a, b) => (b.members.length % 4) - (a.members.length % 4) + (Math.random() - 0.5))[0];
    if (!c) { s.goal = this.plan(s); this.leave(s); return; }
    c.members.push(s); s.circle = c;
    s.seat = c.seats.filter((q) => !c.members.some((m) => m !== s && m.seat === q)).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0];
    s.legs = [{ pts: [[s.x, s.y, s.z], [s.seat.x, s.seat.y, s.seat.z]], len: [0, Math.max(0.1, Math.hypot(s.x - s.seat.x, s.y - s.seat.y))], to: s.node, plain: true, last: true }]; s.at = 0; s.k = 1;
  }

  // ---- Conversations between students ----
  fits(when, t = this.time) {
    const wet = /rain|shower/i.test(this.weather ?? '');
    return !when || when === (t.term ? 'term' : 'break') || (when === 'night' && (t.hour > 19 || t.hour < 4)) || (this.weather && when === (wet ? 'rain' : 'dry'));
  }
  begin(c) {
    const cast = c.members.filter((m) => !m.legs), all = c.prof ? this.talk.consults : this.talk.chats.filter((x) => this.fits(x.when) && (cast.length > 2 || !x.lines.some((l) => l[0] === 'C')));
    const fresh = all.filter((x) => !this.recent.includes(x)), pool = fresh.length ? fresh : all;
    const liked = pool.filter((x) => cast.some((m) => m.kind.topics.includes(x.topic)));
    const script = pick(liked.length && Math.random() < 0.75 ? liked : pool);
    this.recent = [script, ...this.recent].slice(0, 14);
    // Whoever cares about the topic opens the conversation.
    const order = cast.slice().sort((a, b) => b.kind.topics.includes(script.topic) - a.kind.topics.includes(script.topic));
    c.chat = { script, cast: { A: order[0], B: order[1], C: order[2], P: c.prof }, line: -1, until: 0 };
  }
  say(chat, line) { return { who: chat.cast[line[0]] ?? chat.cast.A, text: this.fill(line.slice(2)) }; }
  fill(text) {
    const wet = /rain|shower/i.test(this.weather ?? ''), t = this.time, term = nextTerm(t.date);
    return text.replace('{forecast}', this.weather ?? 'Rain').replace('{term}', term ? niceDate(term) : 'soon')
      .replace('{weather}', this.weather ? `The forecast for our side of the island says ${this.weather.toLowerCase()}.${wet ? ' So stay under the linkways.' : ''}` : 'Warm, with a chance of sudden rain. Same as every day.');
  }
  converse(c, dt) {
    const here = c.members.filter((m) => !m.legs);
    if (c.held) return;
    if (here.length + (c.prof ? 1 : 0) < 2) { c.chat = null; c.rest = 2; return; }
    if (!c.chat) { if ((c.rest = (c.rest ?? 1) - dt) < 0) this.begin(c); return; }
    const { chat } = c;
    if (this.clock < chat.until) return;
    chat.line++;
    if (chat.line >= chat.script.lines.length || !Object.values(chat.cast).every((m) => !m || m.prof || here.includes(m))) {
      if (chat.line >= chat.script.lines.length) this.gossip(here);
      c.chat = null; c.rest = spread(3, 8); return;
    }
    Object.assign(chat, this.say(chat, chat.script.lines[chat.line])); chat.until = this.clock + 1.7 + chat.text.length * 0.05;
  }
  gossip(group) {                            // now and then someone passes on a thing that a friend has not heard yet, and old news is forgotten
    for (const s of group) if (s.heard.size > 3 && Math.random() < 0.5) s.heard.delete([...s.heard.keys()][0]);
    for (const s of group) for (const o of group) if (Math.random() < 0.4) {
      const fresh = o === s ? [] : [...s.heard.keys()].filter((id) => !o.heard.has(id));
      if (fresh.length) o.heard.set(pick(fresh), { name: s.name, place: s.node.place.name });
    }
  }
  // People around a flying player see it, and will tell others about it.
  sighting(player, place) {
    if (this.clock < (this.seen ?? 0)) return;
    this.seen = this.clock + 4;
    for (const s of this.list) if (Math.hypot(s.x - player.x, s.y - player.y) < 50 && !s.heard.has('swing')) { s.heard.set('swing', null); this.flew = place; s.shout = { text: pick(['Did you see that?!', 'Whoa!', 'Is that person flying?']), until: this.clock + 3 }; }
  }

  // ---- Every moment ----
  // eye: whoever is watching. player: null while the title is showing.
  update(dt, eye, player) {
    this.clock += dt;
    for (const n of this.nodes.values()) for (const c of n.circles ?? []) {
      if (c.members.length) this.converse(c, dt); else c.chat = null;
      if (n.prof) { n.prof.guest = c.members.find((m) => !m.legs) ?? null; n.prof.speaking = !!c.chat?.who?.prof; }
    }
    for (const s of this.list) {
      const close = this.people && Math.hypot(s.x - eye.x, s.y - eye.y) < NEAR;
      let act = null, effort = 0;
      if (s.legs && !s.held) {
        const wait = player && close && this.inTheWay(s, player, dt);
        if (wait) s.heading = turn(s.heading, s.going, dt * 5); else { this.walk(s, dt, close); effort = 0.45; }
      } else if (s.held) {
        const to = s.held; s.heading = turn(s.heading, Math.atan2(to.x - s.x, to.y - s.y), dt * 6); act = s.talking ? this.gesture(s) : null;
      } else {
        const chat = s.circle?.chat, who = chat?.who, to = who && who !== s ? who : s.circle ?? s;
        s.heading = turn(s.heading, Math.atan2(to.x - s.x, to.y - s.y), dt * 4);
        if (who === s) act = this.gesture(s); else if (!chat && s.circle?.members.length === 1 && !s.circle.prof) act = { pitch: 0.06, roll: 0, arms: [1.05, 0.05], legs: [0, 0] };      // looking at a phone
        if (this.clock > (s.until ??= this.clock + spread(100, 380)) && !chat && !s.circle?.held) { s.until = undefined; this.leave(s); }
      }
      if (!this.people) continue;
      if (close) this.people.pose(this.first + s.i, s.x, s.y, s.z, s.heading, s.stride, effort, act); else this.people.at[this.first + s.i] = [s.x, s.y];
    }
    if (player) this.greet(player);
  }
  gesture(s) { const t = this.clock * 5 + s.i; return { pitch: Math.sin(t * 0.7) * 0.03, roll: 0, arms: [0.55 + Math.sin(t) * 0.35, 0.3 + Math.sin(t * 0.8 + 2) * 0.25], legs: [0, 0] }; }
  walk(s, dt, close) {
    const leg = s.legs[0], total = leg.len.at(-1);
    s.at += s.speed * dt; s.stride += s.speed * dt * 2.3;
    if (s.at >= total) {
      s.at -= total; s.k = 1; s.node = leg.to; s.legs.shift();
      if (leg.last) { s.legs = null; s.x = s.seat.x; s.y = s.seat.y; s.z = s.seat.z; s.until = undefined; return; }
      if (!s.legs.length) { this.arrive(s); return; }
      return;
    }
    while (s.k < leg.len.length - 1 && leg.len[s.k] < s.at) s.k++;
    const a = leg.pts[s.k - 1], b = leg.pts[s.k], l = leg.len[s.k] - leg.len[s.k - 1] || 1, t = (s.at - leg.len[s.k - 1]) / l, dx = (b[0] - a[0]) / l, dy = (b[1] - a[1]) / l;
    const side = leg.plain ? 0 : s.side, x = a[0] + dx * l * t - dy * side, y = a[1] + dy * l * t + dx * side, z = a[2] + (b[2] - a[2]) * t;      // people keep left, as on Singapore's pavements
    s.going = Math.atan2(dx, dy);
    if (!close) { s.x = x; s.y = y; s.z = z; s.heading = s.going; return; }
    const k = Math.min(1, dt * 6); s.x += (x - s.x) * k; s.y += (y - s.y) * k;
    s.heading = turn(s.heading, s.going, dt * 5);
    const h = this.campus.height(s.x, s.y, z + 0.4); s.z += (h - s.z) * Math.min(1, dt * 9);
  }
  // Someone walking stops for a moment when the player stands right in front of them.
  inTheWay(s, player, dt) {
    const dx = player.x - s.x, dy = player.y - s.y, d = Math.hypot(dx, dy);
    const ahead = d < 1.3 && Math.abs(player.z - s.z) < 1.5 && (dx * Math.sin(s.heading) + dy * Math.cos(s.heading)) > d * 0.5;
    s.stuck = ahead ? (s.stuck ?? 0) + dt : Math.max(0, (s.stuck ?? 0) - dt * 0.5);
    if (ahead && s.stuck > 0.5 && !(s.shout?.until > this.clock - 8)) s.shout = { text: pick(this.students.excuse), until: this.clock + 2 };
    return ahead && s.stuck < 2.5;
  }
  greet(player) {                            // two people who pass each other say hello
    if (this.clock < (this.nextHello ?? 0)) return;
    this.nextHello = this.clock + 0.4;
    const by = this.list.filter((s) => s.legs && !s.held && !(s.shout?.until > this.clock - 40) && near(s, player, 16));
    for (const a of by) for (const b of by) if (a !== b && near(a, b, 2.6) && Math.cos(a.heading - b.heading) < -0.3) {
      a.shout = { text: pick(this.students.hellos).replace('{name}', b.name), until: this.clock + 2.4 }; b.shout = { text: pick(this.students.back), from: this.clock + 1.1, until: this.clock + 3.4 };
      this.nextHello = this.clock + 9; return;
    }
  }
  // Plays the day forward quickly, for example after you come back from another app.
  skip(seconds) {
    const { people } = this; this.people = null;
    for (let t = 0; t < seconds; t += 0.5) this.update(0.5, { x: 1e6, y: 1e6 }, null);
    this.people = people;
  }

  // ---- For the player ----
  outfits() { return this.list.map((s) => outfit(s.i)); }
  seat(people, first) { this.people = people; this.first = first; }
  // The conversation or the person close enough to talk to.
  close(player) {
    const at = { x: player.x, y: player.y, z: player.floor };
    let best = null, most = 2.4;
    for (const s of this.list) if (near(s, at, 3.4)) {
      const c = s.circle;
      if (c?.prof) continue;                 // the prof has their own Talk button
      const d = Math.hypot(s.x - at.x, s.y - at.y) - (c?.chat ? 1 : 0);
      if (d < most) { most = d; best = s; }
    }
    if (!best) return null;
    const c = best.circle, group = c && !best.legs ? c.members.filter((m) => !m.legs) : [best];
    return { group, circle: group.length > 1 ? c : null, lead: best };
  }
  describe(s) { return `Year ${s.year}, ${s.course}`; }
  // Everything being said near the player: [{ who, text }].
  heardBy(player) {
    const out = [], c = this.clock;
    for (const n of this.nodes.values()) for (const g of n.circles ?? []) if (g.chat?.text && !g.held && near(g, player, 15)) out.push({ who: g.chat.who, text: g.chat.text });
    for (const s of this.list) if (s.shout && c < s.shout.until && c >= (s.shout.from ?? 0) && near(s, player, 20)) out.push({ who: s, text: s.shout.text });
    return out;
  }
  meet(s) { const again = this.met.has(s.id); this.met.add(s.id); store('explorer-met', [...this.met]); return again; }
  // Something this person has heard, with where they got it from. Secrets you do not know yet come first.
  news(s, known) {
    const { news, secrets } = this.talk, ids = [...s.heard.keys()].filter((id) => !known.has(id)), secret = ids.map((id) => secrets.find((x) => x.id === id)).find(Boolean);
    const id = secret?.id ?? ids[0];
    if (!id) return null;
    const from = s.heard.get(id), text = secret ? secret.clue : id === 'swing' ? this.talk.swing.replace('{place}', this.flew ?? 'the roofs') : news.find((n) => n.id === id).text;
    return { id, secret, text: `${from ? `${from.name} told me at ${from.place} that` : id === 'swing' ? 'I saw it myself:' : 'You did not hear it from me, but'} ${text}.` };
  }
  busiest(not) {
    const count = new Map(); for (const s of this.list) if (!s.legs && s.node !== not && !s.node.prof) count.set(s.node, (count.get(s.node) ?? 0) + 1);
    return ([...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? [...this.nodes.values()][0]).place.name;
  }
}

// The real two-hour forecast for the area around campus, from data.gov.sg. The game works without it.
export async function forecast() {
  try {
    const r = await fetch('https://api-open.data.gov.sg/v2/real-time/api/two-hr-forecast', { credentials: 'omit', referrerPolicy: 'no-referrer' });
    const text = (await r.json()).data.items[0].forecasts.find((f) => f.area === 'Jalan Bahar').forecast;
    return /^[A-Za-z ()-]{3,40}$/.test(text) ? text.replace(/ \((day|night)\)/i, '') : null;
  } catch { return null; }
}
