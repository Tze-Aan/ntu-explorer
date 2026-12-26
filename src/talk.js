// Conversations with stall owners and profs. Answers come from the data files, so nobody says anything we did not check.
import { today, status, singapore } from './time.js';

import * as THREE from '../vendor/three.module.min.js';

const $ = (id) => document.getElementById(id);
const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text }, props);
const list = (rows) => { const u = el('ul', ''); u.append(...rows.map((r) => el('li', r))); return u; };
const lower = (s) => s[0].toLowerCase() + s.slice(1);

// What each person can be asked: [question, answer]. An answer is text, or a list of text and page elements.
function topics(t, guide) {
  if (t.role === 'prof') {
    if (!t.code) return [['What do you do?', () => t.about], ['What is a normal day like?', () => t.day], ['Do you teach?', () => t.teach], [t.ask, () => t.join]];
    return [
      ['What is it about?', () => t.about],
      ['Which topics?', () => ['We cover:', list(t.topics)]],
      ['What will I be able to do?', () => t.learn],
      ['AUs and semester?', () => t.load],
      ['Any tips?', () => t.tip],
      ['What else do you do?', () => t.beyond],
    ];
  }
  if (t.role === 'stall') {
    const menu = () => {
      const m = el('table', '');
      for (const [dish, price] of t.menu) { const r = m.insertRow(); r.insertCell().textContent = dish; r.insertCell().textContent = `$${price.toFixed(2)}`; }
      return ['Here is a sample menu:', m];
    };
    const cheap = [...t.menu].sort((a, b) => a[1] - b[1]);
    return [
      ['What do you sell?', menu],
      ['Anything under $4?', () => { const c = cheap.filter((m) => m[1] < 4); return c.length ? ['On the sample menu, yes:', list(c.map(([d, p]) => `${d}, $${p.toFixed(2)}`))] : 'Not on the sample menu.'; }],
      ['When are you open?', () => { const h = today(guide.food.find((f) => f.id === 'south-spine-food-court').hours); return h === null ? "I don't know today's hours." : h === 'closed' ? 'The food court is closed today.' : `The food court is open ${h} today. Each stall may keep its own hours.`; }],
    ];
  }
  const diet = [t.halal, t.muslim, t.veg].filter(Boolean);
  return [
    ['What do you sell?', () => `${t.what}. I don't have the menu or prices yet, so check the board at the shop.`],
    ['When are you open?', () => { const h = today(t.hours), now = status(t.hours, singapore()); return h === null ? `${now.text}.` : h === 'closed' ? `We're closed today. ${now.text === 'Closed' ? '' : `${now.text}.`}` : `Today: ${h}. ${now.text}.`; }],
    ['Halal or vegetarian?', () => (diet.length ? `NTU's directory lists us as: ${diet.map((d, i) => (i ? lower(d) : d)).join(', ')}.` : "NTU's directory doesn't list us as halal certified or with vegetarian options. Ask at the counter to be sure.")],
    ...(t.area ? [['Where exactly are you?', () => `${t.area}. My exact spot isn't on this map yet.`]] : []),
  ];
}

const hello = (t) => (t.role === 'prof' && !t.code ? `Hello! I'm ${t.name}. Do you have a minute? I have exactly one.` : t.role === 'prof' ? `Hello! I teach ${t.code}, ${t.title}. What would you like to know?`
  : t.role === 'stall' ? 'Hello! What would you like to eat today?' : `Hi, welcome to ${t.name}!`);
const note = (t) => (t.role === 'prof' && !t.code ? 'A made-up prof.' : t.role === 'prof' ? 'Made-up prof and small talk. Module details from NTU,' : t.role === 'stall' ? 'Sample stall: the food and prices are made up until we collect the real ones.' : "Hours and dietary information from NTU's outlet directory,");

export class Talk {
  constructor(guide) {
    this.guide = guide; this.box = $('talk');
    $('talk-close').onclick = () => this.box.close();
    this.box.onclick = (e) => { if (e.target === this.box) this.box.close(); };
  }
  get open() { return this.box.open; }
  start(t) {
    const { guide } = this;
    $('talk-name').textContent = t.role === 'prof' ? `[${t.code ?? t.tag}] ${t.name}` : t.role === 'stall' ? t.name : `Staff at ${t.name}`;
    const say = (answer) => { $('talk-say').replaceChildren(...[answer].flat().map((a) => (typeof a === 'string' ? el('p', a) : a))); $('talk-say').scrollTop = 0; };
    say(hello(t));
    $('talk-ask').replaceChildren(...topics(t, guide).map(([q, answer]) => {
      const b = el('button', q); b.onclick = () => { say(answer()); b.classList.add('asked'); }; return b;
    }));
    $('talk-note').textContent = t.role === 'stall' || (t.role === 'prof' && !t.code) ? note(t) : `${note(t)} ${t.checked ?? guide.checked}.`;
    if (t.link) $('talk-note').append(' ', el('a', 'Module page', { href: t.link, target: '_blank', rel: 'noopener' }));
    this.with = guide.keeper(t);
    if (!this.box.open) this.box.showModal();
  }
  // Moves the camera over the player's shoulder while they talk, and back afterwards. Call after the camera has been placed.
  look(dt, camera, player, campus) {
    this.close = this.close ?? 0; this.close += ((this.open ? 1 : 0) - this.close) * (1 - Math.exp(-dt * 7));
    const k = this.with, w = this.close;
    if (w < 0.01 || !k) { if (camera.view?.enabled) camera.clearViewOffset(); return; }
    const d = Math.hypot(player.x - k.x, player.y - k.y), far = d > 0.5, dx = far ? (player.x - k.x) / d : Math.sin(k.home), dy = far ? (player.y - k.y) / d : Math.cos(k.home);
    const back = Math.min(d + 0.9, 3.4, campus.clearDistance(k.x, k.y, k.z, dx, dy, 4) - 0.3), side = d < back ? 0.75 : 0;
    this.to ??= new THREE.PerspectiveCamera();
    this.to.position.set(k.x + dx * back - dy * side, k.z + 1.75, -(k.y + dy * back + dx * side));
    this.to.lookAt(k.x, k.z + 1.35, -k.y);
    camera.position.lerp(this.to.position, w); camera.quaternion.slerp(this.to.quaternion, w);
    // Keep the person clear of the sheet, which covers the bottom, or the right on a phone held sideways.
    const low = innerHeight < 500;
    camera.setViewOffset(innerWidth, innerHeight, low ? innerWidth * 0.26 * w : 0, low ? 0 : innerHeight * 0.23 * w, innerWidth, innerHeight);
  }
}
