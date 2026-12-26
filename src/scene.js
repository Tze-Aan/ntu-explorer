// Talking with students, played like a cutscene: the camera cuts to whoever speaks, and you choose what to say.
// Also the speech bubbles over people you walk past.
import * as THREE from '../vendor/three.module.min.js';

const $ = (id) => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const SPEED = 48;                          // letters a second
const touch = matchMedia('(pointer: coarse)').matches, focus = (b) => { if (!touch) b.focus({ preventScroll: true }); };

export class Scene {
  // on: { sound, secrets, go, closed }
  constructor(life, on) {
    Object.assign(this, { life, on }); this.box = $('scene'); this.told = new Set(); this.weight = 0; this.to = new THREE.PerspectiveCamera();
    $('scene-next').onclick = () => this.next(); $('scene-bye').onclick = () => this.box.close();
    this.box.onclick = (e) => { if (e.target === this.box) this.next(); };         // a tap anywhere else goes on, too
    this.box.onclose = () => this.end();
    addEventListener('keydown', (e) => {
      if (!this.open || e.repeat) return;
      if (e.code === 'KeyE' || (['Enter', 'Space'].includes(e.code) && !e.target.matches?.('button'))) { this.next(); e.preventDefault(); }
      const n = /^Digit([1-9])$/.exec(e.code); if (n) $('scene-choices').children[n[1] - 1]?.click();
    });
  }
  get open() { return this.box.open; }

  // found: who is there, from life.close().
  start({ group, circle, lead }, player) {
    const { life } = this, lines = life.students;
    Object.assign(this, { group, circle, lead, player, queue: [], used: new Set(), wide: true, seat: null, then: null });
    if (circle) {
      this.seat = circle.seats.filter((s) => !circle.members.some((m) => m.seat === s)).sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y))[0];
      if (!circle.chat) life.begin(circle);
    } else if (Math.hypot(lead.x - player.x, lead.y - player.y) < 1.3) {
      const away = Math.atan2(player.x - lead.x, player.y - lead.y), at = [lead.x + Math.sin(away) * 1.4, lead.y + Math.cos(away) * 1.4], z = life.campus.stroll(player.x, player.y, player.floor, ...at);
      if (z !== null) this.seat = { x: at[0], y: at[1], z };
    }
    for (const s of group) { s.held = player; if (s.circle) s.circle.held = true; }
    const again = group.map((s) => life.meet(s)).some(Boolean), chat = circle?.chat;
    this.topics = lead.kind.topics.slice().sort(() => Math.random() - 0.5).slice(0, circle ? 1 : 2);
    if (chat) {
      const about = life.talk.about[chat.script.topic], other = group.find((s) => s !== chat.who) ?? lead;
      this.tell(other, again && Math.random() < 0.5 ? pick(lines.again) : pick(lines.join).replace('{about}', about));
      for (const l of chat.script.lines.slice(Math.max(0, chat.line))) { const s = life.say(chat, l); this.tell(s.who, s.text); }
      this.then = () => this.choose((chat.script.replies ?? []).map(([mine, reply, secret]) => [mine, () => { const s = life.say(chat, reply); this.tell(s.who, s.text); this.unlock(secret); }]), true);
    } else this.tell(lead, again ? pick(lines.again) : pick(lead.kind.hi));
    this.box.showModal(); if (touch) this.box.focus(); this.next();
  }
  tell(who, text) { this.queue.push({ who, text: this.life.fill(text) }); }
  unlock(secret) { if (secret) this.found = secret; }

  next() {
    if (this.beat && this.shown < this.beat.text.length) { this.shown = this.beat.text.length; this.draw(); return; }
    const beat = this.queue.shift();
    if (!beat) {
      if ($('scene-choices').childElementCount) return;            // waiting for an answer
      if (this.over) { this.box.close(); return; }
      const { then } = this; this.then = null; (then ?? (() => this.menu()))(); return;
    }
    if (this.beat && beat.who !== this.beat.who) this.wide = false;
    this.beat = beat; this.shown = still ? beat.text.length : 0; this.cut = true; this.since = 0;
    const { who } = beat, me = who === this.player;
    $('scene-name').textContent = me ? 'You' : who.name; $('scene-about').textContent = me ? '' : `${this.life.describe(who)}. ${who.kind.about}.`;
    $('scene-read').textContent = beat.text; $('scene-choices').replaceChildren(); $('scene-next').hidden = false; focus($('scene-next'));
    this.draw();
  }
  draw() {
    const { text } = this.beat, n = Math.floor(this.shown);
    $('scene-text').replaceChildren(text.slice(0, n), Object.assign(document.createElement('i'), { textContent: text.slice(n) }));
    // The choices come up with the last line, so there is no extra tap.
    if (n >= text.length && !this.queue.length && !this.over && !$('scene-choices').childElementCount) this.next();
  }
  // options: [what you say, what happens]
  choose(options, more) {
    const list = more ? [...options, ['Anyway…', () => this.menu(), true]] : options;
    $('scene-next').hidden = true;
    $('scene-choices').replaceChildren(...list.map(([label, does, quiet]) => {
      const b = document.createElement('button'); b.textContent = label;
      b.onclick = () => { $('scene-choices').replaceChildren(); this.queue = []; if (quiet) does(); else { this.queue.push({ who: this.player, text: label }); does(); this.next(); } };
      return b;
    }));
    focus($('scene-choices').firstElementChild);
  }
  menu() {
    const { life, lead, used } = this, options = [], add = (key, label, does, quiet) => { if (!used.has(key)) options.push([label, () => { used.add(key); does(); }, quiet]); };
    for (const id of this.topics) {
      const t = life.talk.topics[id];
      if (id === this.circle?.chat?.script.topic) continue;
      add(id, t.ask, () => {
        for (const line of t.say) this.tell(lead, line);
        this.then = () => this.choose(t.replies.map(([mine, reply, secret]) => [mine, () => { this.tell(lead, reply); this.unlock(secret); }]), true);
      });
    }
    add('news', 'Heard any news?', () => {
      const who = this.group.find((s) => life.news(s, this.known)?.secret) ?? this.group.find((s) => life.news(s, this.known)) ?? lead, n = life.news(who, this.known);
      this.tell(who, n ? n.text : (Math.random() < 0.6 && life.shows.hint(this.player)?.replace('Live now:', 'There is a show on right now!')) || pick(life.students.nonews).replace('{place}', life.busiest(lead.node)));
      if (n) { this.told.add(n.id); if (n.secret) this.on.secrets.hear(n.id); }
    });
    add('where', 'Where are you heading?', () => {
      const plan = lead.goal ??= life.plan(lead);
      this.tell(lead, plan?.reason ?? "Nowhere. I'm just standing here. It's nice.");
      if (plan) this.then = () => this.choose([['Show me the way there', () => { this.tell(lead, 'Follow the arrows. If you get there first, keep me a seat!'); this.goal = plan.place; this.over = true; }]], true);
    });
    options.push(['Bye!', () => { this.tell(lead, pick(life.students.bye)); this.over = true; }]);
    this.choose(options);
  }
  get known() { return new Set([...this.told, ...this.on.secrets.found, ...this.on.secrets.heard]); }

  end() {
    const { life, circle } = this;
    for (const s of this.group) { s.held = null; s.talking = false; if (s.circle) s.circle.held = false; if (!s.legs) s.until = life.clock + 12 + Math.random() * 30; }
    if (circle) { circle.chat = null; circle.rest = 3; life.gossip(this.group); }
    this.beat = null; this.over = false; $('scene-choices').replaceChildren();
    const { goal, found } = this; this.goal = this.found = null;
    this.on.closed(goal, found);
  }

  // Before people are drawn: who looks where, and the text that types itself.
  update(dt, player) {
    if (!this.open || !this.beat) return;
    const { beat, group } = this, { who, text } = beat; this.since += dt;
    if (this.shown < text.length) {
      const was = this.shown; this.shown = Math.min(text.length, was + dt * SPEED);
      if (who !== player && Math.floor(was / 4) !== Math.floor(this.shown / 4)) this.on.sound.voice(who.voice);
      this.draw();
    }
    if (this.beat !== beat) return;
    const typing = this.shown < text.length;
    for (const s of group) { s.talking = s === who && typing; s.held = who === s ? player : who; }
    // Step into the circle, facing whoever speaks.
    if (this.seat) { const k = 1 - Math.exp(-dt * 7); player.x += (this.seat.x - player.x) * k; player.y += (this.seat.y - player.y) * k; player.floor = this.seat.z; player.z += (this.seat.z - player.z) * k; }
    const face = who === player ? this.lead : who, to = Math.atan2(face.x - player.x, face.y - player.y);
    player.heading += Math.atan2(Math.sin(to - player.heading), Math.cos(to - player.heading)) * (1 - Math.exp(-dt * 8));
    player.pace = 0; player.effort *= Math.exp(-dt * 10);
  }

  // Call after the camera has been placed: takes it over while the scene is on, and hands it back smoothly.
  look(dt, camera, player, campus) {
    this.weight += ((this.open ? 1 : 0) - this.weight) * (1 - Math.exp(-dt * 8));
    if (!this.open && this.weight < 0.01) { this.weight = 0; return; }
    if (this.beat) {
      const { who } = this.beat, all = [...this.group, player], rest = all.filter((s) => s !== who), mid = { x: 0, y: 0 };
      for (const s of this.wide ? all : rest) { mid.x += s.x / (this.wide ? all : rest).length; mid.y += s.y / (this.wide ? all : rest).length; }
      const target = this.wide ? mid : who, z = who.z, tall = innerWidth < innerHeight, crowd = this.group.length > 1, dist = this.wide ? (tall ? 4.6 : 4) : crowd ? (tall ? 1.35 : 1.5) : Math.max(1.1, Math.min(tall ? 2 : 1.8, Math.hypot(who.x - (who === player ? this.lead : player).x, who.y - (who === player ? this.lead : player).y) * 0.85));       // among several people the camera stands inside the circle
      const base = this.wide ? Math.atan2(player.x - mid.x, player.y - mid.y) : Math.atan2((who === player ? this.lead : player).x - who.x, (who === player ? this.lead : player).y - who.y);
      if (this.cut) {                        // a new shot: the side from which nobody stands in front
        this.cut = false; let best = -Infinity;
        for (const a of this.wide ? [0.9, -0.9, 1.5, -1.5] : [0.32, -0.32, 0.6, -0.6]) {
          const dx = Math.sin(base + a), dy = Math.cos(base + a), room = campus.clearDistance(target.x, target.y, z, dx, dy, dist + 0.4) - 0.4;
          const clear = this.wide ? 1 : Math.min(1, ...rest.map((s) => { const along = (s.x - who.x) * dx + (s.y - who.y) * dy; return along < 0.2 ? 1 : Math.abs((s.x - who.x) * dy - (s.y - who.y) * dx); }));
          const score = Math.min(room, dist) + clear * 2 - Math.abs(a) * 0.2;
          if (score > best) { best = score; this.angle = a; this.room = Math.max(0.9, Math.min(room, dist)); }
        }
      }
      const a = base + this.angle, d = this.room * (still ? 1 : 1 - Math.min(0.08, this.since * 0.012));
      this.to.position.set(target.x + Math.sin(a) * d, z + (this.wide ? 2.1 : 1.62), -(target.y + Math.cos(a) * d));
      this.to.lookAt(target.x, z + (this.wide ? 1.1 : 1.45), -target.y);
    }
    const w = this.weight > 0.97 ? 1 : this.weight;
    camera.position.lerp(this.to.position, w); camera.quaternion.slerp(this.to.quaternion, w);
    const low = innerHeight < 500;           // the words cover the bottom, so the picture moves up
    camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * (low ? 0.22 : 0.15) * w, innerWidth, innerHeight);
  }
}

// Speech bubbles for what people say around you. Plain page elements, so the letters stay sharp on a phone.
export class Bubbles {
  constructor() { this.box = $('bubbles'); this.pool = Array.from({ length: 3 }, () => { const b = document.createElement('p'); b.hidden = true; b.append(document.createElement('b'), document.createElement('span')); this.box.append(b); return b; }); this.v = new THREE.Vector3(); }
  update(list, camera, campus) {
    const eye = { x: camera.position.x, y: -camera.position.z, z: camera.position.y }, used = [];
    const ready = list.map((s) => ({ ...s, d: Math.hypot(s.who.x - eye.x, s.who.y - eye.y) })).sort((a, b) => a.d - b.d);
    for (const { who, text, d } of ready) {
      if (used.length === this.pool.length) break;
      this.v.set(who.x, who.z + 2, -who.y).project(camera);
      const x = (this.v.x * 0.5 + 0.5) * innerWidth, y = (0.5 - this.v.y * 0.5) * innerHeight;
      if (this.v.z > 1 || x < 20 || x > innerWidth - 20 || y < 60 || y > innerHeight - 40 || used.some((u) => Math.abs(u[0] - x) < 200 && Math.abs(u[1] - y) < 84)) continue;
      if (campus.clearDistance(eye.x, eye.y, who.z, (who.x - eye.x) / d, (who.y - eye.y) / d, d) < d - 0.6) continue;       // behind a wall
      const b = this.pool[used.length], half = Math.min(112, innerWidth / 2 - 8);
      used.push([x, y]); b.hidden = false; b.style.opacity = Math.min(1, (18 - d) / 4);
      if (b.lastChild.textContent !== text) { b.firstChild.textContent = who.name; b.lastChild.textContent = text; }
      b.style.transform = `translate(${Math.max(half, Math.min(innerWidth - half, x))}px, ${y}px) translate(-50%, -100%)`;
    }
    for (let i = used.length; i < this.pool.length; i++) this.pool[i].hidden = true;
  }
}
