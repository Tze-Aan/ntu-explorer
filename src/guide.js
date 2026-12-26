// Everything the guide can take you to: places, food outlets, study spots, class venues and people to talk to.
import * as THREE from '../vendor/three.module.min.js';
import { facing } from './world.js';
import { fadeNear } from './looks.js';
import { turn, outfit } from './people.js';
import { status, singapore, teaching } from './time.js';

const plain = (s) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/([A-Z])0+(?=\d)/g, '$1');      // "lhn-tr+01" and "LHN TR1" are the same room
const LEVEL = 4.3;

// Other words people type for the same thing. Add yours here: [what they type, what the data calls it].
const SAME = [
  [/\b(mc ?ds?|macs|maccas|mcdonalds|macdonalds?)\b/g, 'mcdonald'], [/\b(canteen|can|fc)\s*(\d+)\b/g, 'food court $2'], [/\b(bbt|boba)\b/g, 'bubble tea'], [/\b(sbux|starbs)\b/g, 'starbucks'],
  [/\b(loo|wc|restrooms?|washrooms?|bathrooms?)\b/g, 'toilet'], [/\b(bank|cash|atms|withdraw\w*)\b/g, 'atm'], [/\b(fitness|workout)\b/g, 'gym'], [/\b(doctor|dental|uhs|health)\b/g, 'clinic'],
  [/\b(musollahs?|musollas?|surau|pray|praying)\b/g, 'prayer'], [/\b(printers?|printing|photocop\w*|scan\w*)\b/g, 'print'], [/\b(convenience( store)?|7-?11|7-?eleven)\b/g, 'cheers'],
  [/\blwn\b/g, 'lee wee nam'], [/\blkc\b/g, 'lee kong chian'], [/\btct\b/g, 'tan chin tuan'], [/\blhs\b|\binnovation hub\b/g, 'hive'], [/\blhn\b/g, 'the arc'], [/\bnbs\b/g, 'gaia'], [/\bwkw(sci)?\b/g, 'communication'],
];
const simple = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’]/g, '');
// Whether a text has a word in it. Numbers must match whole ("1" is not "14"), and short words only at the start of a word.
const has = (text, word) => (word.length > 3 ? text.includes(word) : new RegExp(`(^|[^a-z0-9])${word.replace(/[^a-z0-9]/g, '\\$&')}${/^\d+$/.test(word) ? '(?!\\d)' : ''}`).test(text));

export async function loadGuide(campus) {
  const get = async (f) => { const r = await fetch(new URL(`../data/${f}.json`, import.meta.url)); if (!r.ok) throw new Error(`${f}.json did not load (${r.status})`); return r.json(); };
  const [food, study, venues, stalls, profs, services] = await Promise.all(['food', 'study', 'venues', 'stalls', 'profs', 'services'].map(get));
  return new Guide(campus, food, study, venues, stalls, profs, services);
}

export class Guide {
  constructor(campus, food, study, venues, stalls, profs, services) {
    this.campus = campus; this.venues = venues; this.checked = food.checked;
    this.keepers = [];                       // people who stand still and can be talked to
    const shop = (label) => campus.shops.find((s) => s.label === label);
    const at = (o) => { const p = o.place && campus.places.find((q) => q.id === o.place), [x, y, z] = o.pos ?? [p.x, p.y, p.z]; return campus.nearestWalkable(x, y, z); };

    this.food = food.list.map((o) => {
      const t = { ...o, kind: 'Eat', role: 'food', info: `${o.what}.${o.area ? ` ${o.area}.` : ''}` };
      return this.staff(t, o.shop ? shop(o.shop) : null, o.shop ? null : at(o));
    });
    this.stalls = stalls.map((o) => this.staff({ ...o, kind: 'Eat', role: 'stall', info: 'A sample stall with sample prices, until the real ones are collected.' }, shop(o.shop)));
    this.profs = profs.list.map((o) => this.staff({ ...o, kind: 'Prof', role: 'prof', checked: profs.checked, info: o.code ? `${o.code} ${o.title}. A made-up prof with real module information.` : `${o.title}. A made-up prof.` }, null, at(o)));
    this.study = study.list.map((o) => {
      const place = campus.places.find((p) => p.id === o.place), extra = { what: o.what, area: o.area, quiet: o.quiet, hours: o.hours, note: o.note, print: o.print };
      if (place) return Object.assign(place, extra);
      const p = at(o); return { id: o.id, name: o.name, kind: 'Study', x: p.x, y: p.y, z: p.z, info: `${o.what}. ${o.area}.${o.quiet ? ` ${o.quiet}.` : ''}`, ...extra };
    });
    this.services = services.list.map(({ pos, ...o }) => { const p = campus.nearestWalkable(...pos); return { ...o, kind: 'Help', x: p.x, y: p.y, z: p.z }; });
    this.all = [...campus.places, ...this.services, ...this.food, ...this.stalls, ...this.study.filter((s) => !campus.places.includes(s)), ...this.profs];
  }

  // Puts someone in front of a shop, or on free ground near a point.
  staff(t, shop, near) {
    const { campus } = this;
    let p, heading = 0;
    if (shop) {
      const [nx, ny] = facing(shop); heading = Math.atan2(nx, ny);
      p = { x: shop.x + nx * 1.1, y: shop.y + ny * 1.1, z: campus.height(shop.x + nx * 1.1, shop.y + ny * 1.1, shop.z + 0.3) };
      const front = campus.nearestWalkable(shop.x + nx * 2.6, shop.y + ny * 2.6, shop.z);
      Object.assign(t, { x: front.x, y: front.y, z: front.z });
      const d = Math.hypot(p.x - front.x, p.y - front.y), k = Math.abs(p.z - front.z) > 1 ? 0 : Math.min(1, 2.8 / d);      // never out of reach, or on another floor
      p = { x: front.x + (p.x - front.x) * k, y: front.y + (p.y - front.y) * k, z: k ? p.z : front.z };
    } else {
      p = this.freeSpot(near); heading = Math.atan2(near.x - p.x, near.y - p.y);
      // Stop a little in front of them, on the side you are likely to come from.
      const [x, y] = [p.x + Math.sin(heading) * 2, p.y + Math.cos(heading) * 2], free = campus.costAt(x, y, p.z) && Math.abs(campus.height(x, y, p.z + 0.5) - p.z) < 0.6;
      Object.assign(t, free ? { x, y, z: campus.height(x, y, p.z + 0.5) } : p);
    }
    t.close = 0.9;                           // walk right up to them
    campus.addSolid({ x: p.x, y: p.y, r: 0.3, low: p.z, high: p.z + 1.7 });
    this.keepers.push({ target: t, ...p, home: heading, heading });
    return t;
  }
  freeSpot({ x, y, z }) {
    const { campus } = this;
    for (let r = 3; r < 30; r += 1.5) for (let a = 0; a < 12; a++) {
      const px = x + Math.sin(a * 2.4 + r) * r, py = y + Math.cos(a * 2.4 + r) * r;
      if (!campus.costAt(px, py, z)) continue;
      const h = campus.height(px, py, z + 0.5), [cx, cy] = campus.collide(px, py, h, 0.6);
      if (Math.abs(h - z) < 1.2 && Math.hypot(cx - px, cy - py) < 0.05 && this.keepers.every((k) => Math.hypot(k.x - px, k.y - py) > 3.5 || Math.abs(k.z - h) > 3)) return { x: px, y: py, z: h };
    }
    return { x, y, z };
  }

  // ---- People ----
  outfits() {
    return this.keepers.map(({ target: t }, i) => ({ ...outfit(i * 7 + 3), ...(t.role === 'prof' ? { top: '#f4efe3', legs: '#33415c' } : { top: '#d8322a', legs: '#22262b' }), bag: null }));
  }
  seat(scene, people, first) {
    this.people = people; this.first = first;
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 128; c.height = 112;       // a speech bubble over everyone you can talk to
    g.fillStyle = '#fff'; g.beginPath(); g.roundRect(4, 4, 120, 80, 26); g.moveTo(48, 80); g.lineTo(64, 108); g.lineTo(80, 80); g.fill();
    g.fillStyle = '#d8322a'; for (const x of [36, 64, 92]) { g.beginPath(); g.arc(x, 44, 9, 0, 7); g.fill(); }
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    const material = fadeNear(new THREE.SpriteMaterial({ map }), 1.8);
    const colors = { Research: '#7fe0ff', 'Hall Life': '#9df07f', Admin: '#ffb38a' };
    this.keepers.forEach((k, i) => {
      people.pose(first + i, k.x, k.y, k.z, k.heading, 0, 0);
      k.bubble = new THREE.Sprite(material); k.bubble.scale.set(0.5, 0.44, 1); k.bubble.position.set(k.x, k.z + 2.2, -k.y); k.bubble.visible = false; scene.add(k.bubble);
      if (k.target.role !== 'prof') return;
      // Profs have their name over their head instead, with the module they teach or what else they do.
      const tag = `[${k.target.code ?? k.target.tag}]`, plate = document.createElement('canvas'), p = plate.getContext('2d'), font = '700 44px Overpass, Arial, sans-serif';
      p.font = font; const gap = p.measureText(`${tag} `).width; plate.width = Math.ceil(gap + p.measureText(k.target.name).width + 40); plate.height = 68;
      p.font = font; p.fillStyle = 'rgb(12 18 38 / .72)'; p.beginPath(); p.roundRect(0, 0, plate.width, 68, 10); p.fill();
      p.textBaseline = 'middle'; p.fillStyle = colors[k.target.tag] ?? '#ffd24a'; p.fillText(tag, 20, 38); p.fillStyle = '#fff'; p.fillText(k.target.name, 20 + gap, 38);
      const face = new THREE.CanvasTexture(plate); face.colorSpace = THREE.SRGBColorSpace;
      k.bubble.material = new THREE.SpriteMaterial({ map: face, fog: false }); k.wide = plate.width / 68; k.bubble.center.set(0.5, 0); k.bubble.position.y = k.z + 1.98;
    });
  }
  // People turn towards you when you come close, and wave.
  update(dt, player, talking) {
    const now = performance.now() / 1000;
    this.keepers.forEach((k, i) => {
      const d = Math.hypot(k.x - player.x, k.y - player.y), close = (d < 6 || k === talking) && Math.abs(k.z - player.z) < 2.5;
      k.bubble.visible = d < (k.wide ? 45 : 30) && !talking && Math.abs(k.z - player.z) < 7;
      if (k.wide && k.bubble.visible) { const tall = Math.max(0.24, Math.min(0.75, (d + 4) * 0.028)); k.bubble.scale.set(tall * k.wide, tall, 1); }       // far away it grows a little, so that it can still be read
      const { guest } = k;                     // a student who has come to ask something
      if (!close && !k.awake && !guest) return;
      const to = close ? Math.atan2(player.x - k.x, player.y - k.y) : guest ? Math.atan2(guest.x - k.x, guest.y - k.y) : k.home;
      k.heading = turn(k.heading, to, dt * 4); k.awake = close || Math.abs(Math.sin((k.heading - to) / 2)) > 0.01;
      this.people.pose(this.first + i, k.x, k.y, k.z, k.heading, 0, 0, close && d > 3.4 && !talking ? { pitch: 0, roll: 0, arms: [2.7 + Math.sin(now * 8) * 0.25, 0], legs: [0, 0] } : guest && k.speaking && !close ? { pitch: 0, roll: 0, arms: [0.6 + Math.sin(now * 5) * 0.35, 0.3], legs: [0, 0] } : null);
    });
  }
  // The person close enough to talk to. The one you were on your way to goes first.
  near(player, wanted) {
    let best = null, bd = 3.9;
    for (const k of this.keepers) {
      const d = Math.hypot(k.x - player.x, k.y - player.y);
      if (d > 3.9 || Math.abs(k.z - player.floor) > 2) continue;
      if (k.target === wanted) return k;
      if (d < bd) { bd = d; best = k; }
    }
    return best;
  }
  keeper(target) { return this.keepers.find((k) => k.target === target); }

  // ---- Class venues ----
  get rooms() { return Object.keys(this.venues.rooms); }
  // Finds a venue by its name on the timetable (LHS-TR+12), its unit number (NS4-05-79) or the name of a place. Null if there is no match.
  venue(text) {
    const { rooms, alias, areas, doors } = this.venues, q = plain(text ?? '');
    if (!q) return null;
    this.index ??= new Map([...Object.keys(rooms).map((r) => [plain(r), r]), ...Object.entries(alias).map(([a, r]) => [plain(a), r])]);
    let room = this.index.get(q), unit = room ? rooms[room] : null, name = room;
    if (!room) {
      const block = Object.keys(areas).filter((a) => q.startsWith(plain(a)) && new RegExp(`^${a.replace('.', '\\.')}${areas[a].numbered ? '' : '(?!\\d)'}`, 'i').test(text.trim())).sort((a, b) => b.length - a.length)[0];
      if (block) { name = unit = text.trim().toUpperCase(); if (plain(block) === q) unit = null; } else {
        const place = this.campus.places.find((p) => plain(p.name) === q || p.id === text) ?? (q.length > 3 && this.campus.places.find((p) => plain(p.name).includes(q)));
        return place || null;
      }
    }
    const code = (unit ?? name).match(/^[A-Z]+[\d.]*(?:[A-Z])?(?=-|$)/i)?.[0].toUpperCase() ?? '', key = Object.keys(areas).sort((a, b) => b.length - a.length).find((a) => code === a || code.startsWith(a));
    const area = areas[key]; if (!area) return null;
    const [x, y, z] = doors[room] ?? area.pos, p = this.campus.nearestWalkable(x, y, z);
    return { id: `room:${name}`, name, kind: 'Learn', x: p.x, y: p.y, z: p.z, info: this.directions(unit, area, p.z, !!doors[room] || area.name === name), venue: true };
  }
  // What to do at the end of the walk, because most rooms are inside buildings you can't enter in the game.
  directions(unit, area, z, door) {
    if (door) return unit ? `Unit ${unit}. The entrance is right here.` : 'The entrance is right here.';
    if (!unit) return `${area.name}. The rooms inside are not in the game.`;
    const floor = unit.split('-')[1] ?? '', m = floor.match(/^(B|L)?(\d+)/);
    if (!m) return `Unit ${unit}. ${area.name}.`;
    const n = +m[2], up = m[1] === 'B', name = `Level ${up ? 'B' : ''}${n}`, h = up ? -n * LEVEL : (n - 1) * LEVEL;
    const way = !area.levels ? `Look for ${name} inside` : h - z > 2 ? `Take the stairs or lift up to ${name}` : z - h > 2 ? `Take the stairs or lift down to ${name}` : `It is on this level (${name.slice(6)})`;
    return `Unit ${unit}, ${area.name}. ${way}. The rooms inside are not in the game.`;
  }

  find(id) { return this.all.find((t) => t.id === id) ?? (id?.startsWith('room:') ? this.venue(id.slice(5)) : null) ?? null; }

  // ---- Finder ----
  // kind: '', Eat, Study, Learn or Prof. only: a set of open, halal, veg and quiet.
  search(text, kind, only, player) {
    const q = SAME.reduce((s, [from, to]) => s.replace(from, to), simple(text.trim())), words = q.split(/[\s,]+/).filter(Boolean), t = singapore();
    let list = kind === 'Eat' ? [...this.food, ...this.stalls] : kind === 'Study' ? this.study : kind === 'Prof' ? this.profs : kind === 'Help' ? [...this.services, ...this.campus.places.filter((p) => p.kind === 'Help')] : kind === 'Learn' ? this.campus.places.filter((p) => p.kind === 'Learn') : q ? this.all : this.campus.places;
    list = list.map((p) => ({ p, now: p.hours ? status(p.hours, t) : null, far: Math.hypot(p.x - player.x, p.y - player.y) + Math.abs(p.z - player.z) * 4 }))
      .filter(({ p, now }) => { const all = simple(`${p.name} ${p.info} ${p.what ?? ''} ${p.area ?? ''} ${p.halal ?? ''} ${p.muslim ?? ''} ${p.veg ?? ''} ${p.code ?? ''} ${(p.menu ?? []).map((m) => m[0]).join(' ')} ${p.print ?? ''} ${{ Eat: 'food', Study: 'study', Learn: 'class', Live: 'hall', Play: 'sport', Prof: 'prof module', Help: 'help' }[p.kind] ?? ''}`); return words.every((w) => has(all, w))
        && (!only.has('open') || now?.open) && (!only.has('halal') || p.halal) && (!only.has('veg') || p.veg) && (!only.has('quiet') || p.quiet); });
    // What you typed is most likely a name, so those come first.
    const rank = ({ p }) => { const n = simple(p.name); return n.startsWith(q) ? 0 : words.every((w) => has(n, w)) ? 1 : 2; };
    if (q) list.sort((a, b) => rank(a) - rank(b) || a.far - b.far);
    else if (kind) list.sort((a, b) => (kind === 'Eat' || kind === 'Study' || kind === 'Help' ? (b.now?.open === true) - (a.now?.open === true) : 0) || a.far - b.far);
    if (!list.length && q) { const v = this.venue(text); if (v) list = [{ p: v, now: null, far: Infinity }]; }
    return list;
  }
}

// ---- Timetable, kept on this device only ----
const KEY = 'explorer-classes';
export class Timetable {
  constructor() {
    this.list = [];
    try { const saved = JSON.parse(localStorage.getItem(KEY) ?? '[]'); if (Array.isArray(saved)) this.list = saved.filter((c) => c && typeof c.venue === 'string' && c.day >= 0 && c.day < 7 && Number.isFinite(c.start) && Number.isFinite(c.mins)); } catch { /* private mode */ }
    this.sort();
  }
  sort() { this.list.sort((a, b) => a.day - b.day || a.start - b.start); }
  save() { this.sort(); try { localStorage.setItem(KEY, JSON.stringify(this.list)); } catch { /* private mode */ } }
  // Is this class in the list already, and which other classes are at the same time?
  same(c) { return this.list.some((o) => o.day === c.day && o.start === c.start && o.venue === c.venue && o.code === c.code); }
  clashes(c) { return this.list.filter((o) => o !== c && o.day === c.day && o.start < c.start + c.mins && c.start < o.start + o.mins); }
  add(c) { this.list.push(c); this.save(); }
  remove(c) { this.list = this.list.filter((o) => o !== c); this.save(); }
  // The class that is on now or comes next. wait is in minutes, and below zero once it has started.
  next(t = singapore()) {
    const week = 7 * 1440, now = t.day * 1440 + t.mins;
    let best = null;
    for (const c of this.list) {
      let wait = c.day * 1440 + c.start - now;
      if (wait + c.mins <= 0) wait += week;
      if (!best || wait < best.wait) best = { c, wait };
    }
    if (best) best.term = teaching(t.date) && teaching(singapore(t.ms + Math.max(0, best.wait) * 60000).date);
    return best;
  }
}
