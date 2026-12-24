// Everything drawn on top of the 3D view: route card, minimap, place picker and place cards.
import { TITLE, HERO, REAL_WALK_SPEED } from './config.js';

const $ = (id) => document.getElementById(id);
const KIND = { Eat: 'Food', Study: 'Study spot', Learn: 'Classes', Visit: 'Worth a visit', Help: 'Student help', Live: 'Halls', Play: 'Sport' };
export const metres = (m) => (m < 1000 ? `${Math.max(5, Math.round(m / 5) * 5)} m` : `${(m / 1000).toFixed(1)} km`);
export const realWalk = (m) => { const n = Math.max(1, Math.round(m / REAL_WALK_SPEED / 60)); return `about ${n} min${n > 1 ? 's' : ''} in real life`; };

export class UI {
  constructor(campus, on) {
    this.campus = campus; this.on = on;
    document.title = TITLE;
    document.querySelector('[data-title]').textContent = TITLE;
    this.paper = this.drawPaperMap();
    this.found = new Set();
    try { this.found = new Set(JSON.parse(localStorage.getItem('explorer-found') ?? '[]')); } catch { /* private mode */ }

    $('start').onclick = () => on.start(true);
    $('roam').onclick = () => on.start(false);
    $('places-open').onclick = $('mini').onclick = $('card-next').onclick = () => this.openPlaces();
    $('mini').onkeydown = (e) => { if (e.key === 'Enter') this.openPlaces(); };
    $('places-close').onclick = () => $('places').close();
    $('places').onclick = (e) => { if (e.target === $('places')) $('places').close(); };
    $('auto').onclick = () => on.auto();
    $('stop').onclick = () => on.stop();
    $('card-close').onclick = () => { $('card').hidden = true; };
    $('search').oninput = () => this.fillList();
    $('search').onkeydown = (e) => { if (e.key === 'Enter') $('list').querySelector('button')?.click(); };
    $('map').onclick = (e) => {
      const r = $('map').getBoundingClientRect(), { s, ox, oy } = this.big;
      const x = (e.clientX - r.left - ox) / s + campus.west, y = campus.north - (e.clientY - r.top - oy) / s;
      const near = campus.places.map((p) => [Math.hypot(p.x - x, p.y - y), p]).sort((a, b) => a[0] - b[0])[0];
      if (near[0] * s < 40) this.choose(near[1]);
    };
    addEventListener('resize', () => { if ($('places').open) this.drawBigMap(); });
  }

  ready() { $('start').disabled = false; $('start').textContent = 'Walk me to The Hive'; $('roam').hidden = false; }
  fail(message) { $('start').textContent = message; }
  playing() {
    $('title').hidden = true; $('hud').hidden = false;
    setTimeout(() => { $('keys').style.opacity = 0; }, 14000);
  }
  get busy() { return $('places').open; }

  trip(place, left, climb = 0) {
    const on = !!place;
    $('auto').hidden = $('stop').hidden = !on;
    const name = on ? place.name : 'Free roaming';
    const text = on ? `${metres(left)} to go, ${realWalk(left)}${Math.abs(climb) > 1 ? `. ${Math.abs(climb)} levels ${climb > 0 ? 'up' : 'down'}` : ''}` : `${HERO} is ready. Pick a place, or hold ${$('swing').hidden ? 'F' : 'the Swing button'} to fly.`;
    if ($('trip-name').textContent !== name) $('trip-name').textContent = name;
    if ($('trip-left').textContent !== text) $('trip-left').textContent = text;
  }
  setAuto(on) { $('auto').setAttribute('aria-pressed', on); }

  pin(show, x, y, text) {
    $('pin').hidden = !show;
    if (!show) return;
    $('pin').style.transform = `translate(${x}px, ${y}px)`;
    $('pin').firstChild.textContent = text;
  }

  // Shows a place's card, and remembers that it has been found.
  card(place, stats = '') {
    this.found.add(place.id);
    try { localStorage.setItem('explorer-found', JSON.stringify([...this.found])); } catch { /* private mode */ }
    $('card-kind').textContent = stats ? 'You made it' : `New place found`;
    $('card-name').textContent = place.name;
    $('card-info').textContent = place.info;
    $('card-stats').textContent = stats;
    // Places found along the way get a small note, so they never cover the path.
    $('card').classList.toggle('note', !stats);
    $('card').hidden = true; void $('card').offsetWidth; $('card').hidden = false;
    clearTimeout(this.cardTimer);
    if (!stats) this.cardTimer = setTimeout(() => { $('card').hidden = true; }, 9000);
  }

  // ---- Place picker ----
  openPlaces() {
    $('card').hidden = true; $('search').value = '';
    $('found').textContent = `${this.found.size} of ${this.campus.places.length} places found`;
    this.fillList(); $('places').showModal(); this.drawBigMap();
  }
  choose(place) { $('places').close(); this.on.go(place); }
  fillList() {
    const q = $('search').value.trim().toLowerCase(), me = this.on.player();
    const rows = this.campus.places
      .filter((p) => `${p.name} ${KIND[p.kind]} ${p.info}`.toLowerCase().includes(q))
      .map((p) => {
        const li = document.createElement('li'), b = document.createElement('button'), s = document.createElement('span');
        b.append(p.name, s); b.onclick = () => this.choose(p); li.append(b);
        s.textContent = Math.hypot(p.x - me.x, p.y - me.y) < 12 ? 'You are here' : KIND[p.kind];
        return li;
      });
    if (!rows.length) { const p = document.createElement('p'); p.textContent = 'No match. Try "food" or "LT".'; rows.push(p); }
    $('list').replaceChildren(...rows);
  }

  // ---- Maps ----
  drawPaperMap() {                          // the whole campus from above, 1 pixel per metre
    const { campus } = this, c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = campus.east - campus.west; c.height = campus.north - campus.south;
    g.fillStyle = '#b5d69b'; g.fillRect(0, 0, c.width, c.height);
    const shape = (rings, color) => {
      g.fillStyle = color; g.beginPath();
      for (const r of rings) { r.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x - campus.west, campus.north - y)); g.closePath(); }
      g.fill('evenodd');
    };
    for (const [k, col] of [['wood', '#98c47c'], ['pitch', '#8cc794'], ['water', '#86c8e4'], ['plaza', '#efe7d8'], ['parking', '#c6cad0'], ['road', '#ffffff'], ['path', '#f1e6d2'], ['pavement', '#e9e4da'], ['cycle', '#8fbfe8']]) {
      for (const rings of campus.ground[k]) shape(rings, col);
    }
    for (const f of [...campus.floors, ...campus.stairs]) shape(f.rings, f.a ? '#d8a273' : f.ceiling || f.look === 'deck' ? '#f0c9a0' : '#f3dcc0');
    for (const b of campus.buildings) shape(b.rings, '#8f9ab3');
    for (const r of campus.walls) shape([r], '#8f9ab3');
    for (const r of campus.planters) shape([r], '#98c47c');
    g.fillStyle = '#c08f64';
    for (const [x, y, r] of campus.hive.towers) { g.beginPath(); g.arc(x - campus.west, campus.north - y, r, 0, 7); g.fill(); }
    return c;
  }
  overlay(g, scale, route, player) {        // route, places and player, in paper map units
    const { campus } = this, px = (x) => x - campus.west, py = (y) => campus.north - y;
    if (route.points.length > 1) {
      g.strokeStyle = '#d8322a'; g.lineWidth = 5 / scale; g.lineJoin = g.lineCap = 'round'; g.beginPath();
      route.points.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](px(x), py(y))); g.stroke();
    }
    for (const s of this.buses?.stops ?? []) {
      g.fillStyle = '#fff'; g.fillRect(px(s.x) - 5 / scale, py(s.y) - 5 / scale, 10 / scale, 10 / scale);
      g.fillStyle = '#2b57a7'; g.fillRect(px(s.x) - 3.5 / scale, py(s.y) - 3.5 / scale, 7 / scale, 7 / scale);
    }
    for (const b of this.buses?.list ?? []) if (b.shown) {
      g.save(); g.translate(px(b.x), py(b.y)); g.rotate(b.heading); g.fillStyle = b.route.color; g.strokeStyle = '#fff'; g.lineWidth = 1.5 / scale;
      g.beginPath(); g.rect(-4 / scale, -9 / scale, 8 / scale, 18 / scale); g.fill(); g.stroke(); g.restore();
    }
    for (const p of campus.places) {
      g.beginPath(); g.arc(px(p.x), py(p.y), 6 / scale, 0, 7);
      g.fillStyle = p === route.place ? '#d8322a' : '#16264f'; g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 2 / scale; g.stroke();
    }
    g.save(); g.translate(px(player.x), py(player.y)); g.rotate(player.heading); g.scale(1 / scale, 1 / scale);
    g.beginPath(); g.moveTo(0, -12); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath();
    g.fillStyle = '#f2b51d'; g.strokeStyle = '#16264f'; g.lineWidth = 2.5; g.fill(); g.stroke(); g.restore();
  }
  mini(player, yaw, route) {
    const c = $('mini'), g = c.getContext('2d'), z = 1.5;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#b5d69b'; g.fillRect(0, 0, 340, 340);
    g.translate(170, 170); g.rotate(-yaw); g.scale(z, z);
    g.translate(-(player.x - this.campus.west), -(this.campus.north - player.y));
    g.drawImage(this.paper, 0, 0);
    this.overlay(g, z / 1.7, route, player);
  }
  drawBigMap() {
    const c = $('map'), w = c.clientWidth, h = c.clientHeight, dpr = Math.min(2, devicePixelRatio), g = c.getContext('2d');
    c.width = w * dpr; c.height = h * dpr;
    const s = Math.min(w / this.paper.width, h / this.paper.height), ox = (w - this.paper.width * s) / 2, oy = (h - this.paper.height * s) / 2;
    this.big = { s, ox, oy };
    g.scale(dpr, dpr); g.fillStyle = '#b5d69b'; g.fillRect(0, 0, w, h);
    g.translate(ox, oy); g.scale(s, s); g.drawImage(this.paper, 0, 0);
    this.overlay(g, s, this.on.route(), this.on.player());
    if (w < 420) return;
    g.font = `700 ${13 / s}px Overpass, Arial, sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round';
    const used = [];
    for (const p of this.campus.places) {    // skip a name when it would cover another
      const x = p.x - this.campus.west, y = this.campus.north - p.y - 11 / s, half = g.measureText(p.name).width / 2;
      const box = [Math.max(half + 4 / s, Math.min(this.paper.width - half - 4 / s, x)), y, half];
      if (used.some((u) => Math.abs(u[0] - box[0]) < u[2] + half && Math.abs(u[1] - y) < 15 / s)) continue;
      used.push(box);
      g.strokeStyle = '#fff'; g.lineWidth = 4 / s; g.strokeText(p.name, box[0], y); g.fillStyle = '#16264f'; g.fillText(p.name, box[0], y);
    }
  }
}
