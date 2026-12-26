// Everything drawn on top of the 3D view: route card, minimap, place picker and place cards.
import { status } from './time.js';
import { settings, change, onChange, SHIRTS } from './settings.js';
import { TITLE, HERO, REAL_WALK_SPEED, PHONE } from './config.js';

const $ = (id) => document.getElementById(id);
const KIND = { Eat: 'Food', Study: 'Study spot', Learn: 'Classes', Visit: 'Worth a visit', Help: 'Student help', Live: 'Halls', Play: 'Sport', Prof: 'Prof', Show: 'Shows' };
const SHOW = [['', 'All'], ['Eat', 'Food'], ['Study', 'Study'], ['Learn', 'Classes'], ['Prof', 'Profs'], ['Help', 'Help']];
const ONLY = { Eat: [['open', 'Open now'], ['halal', 'Halal certified'], ['veg', 'Vegetarian']], Study: [['open', 'Open now'], ['quiet', 'Quiet area']] };
export const metres = (m) => (m < 1000 ? `${Math.max(5, Math.round(m / 5) * 5)} m` : `${(m / 1000).toFixed(1)} km`);
export const realWalk = (m) => { const n = Math.max(1, Math.round(m / REAL_WALK_SPEED / 60)); return `about ${n} min${n > 1 ? 's' : ''} in real life`; };

export class UI {
  constructor(campus, guide, on) {
    this.campus = campus; this.guide = guide; this.on = on; this.kind = ''; this.only = new Set();
    document.title = TITLE;
    document.querySelector('[data-title]').textContent = TITLE;
    this.paper = this.drawPaperMap();
    this.found = new Set();
    const ids = new Set(campus.places.map((p) => p.id));       // forget places that have since been renamed
    try { this.found = new Set(JSON.parse(localStorage.getItem('explorer-found') ?? '[]').filter((id) => ids.has(id))); } catch { /* private mode */ }

    $('start').onclick = () => on.start(true);
    $('roam').onclick = () => on.start(false);
    $('places-open').onclick = $('mini').onclick = $('card-next').onclick = () => this.openPlaces();
    $('mini').onkeydown = (e) => { if (e.key === 'Enter') this.openPlaces(); };
    $('places-close').onclick = () => $('places').close();
    $('places').onclick = (e) => { if (e.target === $('places')) $('places').close(); };
    $('auto').onclick = () => on.auto();
    $('stop').onclick = () => on.stop();
    $('card-close').onclick = () => { $('card').hidden = true; };
    $('search').oninput = () => { this.fillList(); this.drawBigMap(); };
    $('kinds').append(...SHOW.map(([k, name]) => this.chip(name, () => k === this.kind, () => { this.kind = k; this.only.clear(); this.filters(); })));
    $('search').onkeydown = (e) => { if (e.key === 'Enter') $('list').querySelector('button')?.click(); };
    $('map').onclick = (e) => {
      if (this.dragged) return;
      const r = $('map').getBoundingClientRect(), { s, ox, oy } = this.big;
      const x = (e.clientX - r.left - ox) / s + campus.west, y = campus.north - (e.clientY - r.top - oy) / s;
      const near = this.shown.map((p) => [Math.hypot(p.x - x, p.y - y), p]).sort((a, b) => a[0] - b[0])[0];
      if (near && near[0] * s < (PHONE ? 28 : 40)) this.choose(near[1]);
    };
    new ResizeObserver(() => { if ($('places').open) this.drawBigMap(); }).observe($('map'));
    this.mapTouch();
    // Messages on small screens sit right under the panel at the top, however tall it is.
    const below = (id) => $(id).offsetTop + $(id).offsetHeight, room = new ResizeObserver(() => {
      document.body.style.setProperty('--trip', `${below('trip')}px`);
      document.body.style.setProperty('--under', `${$('keys').offsetTop < innerHeight / 2 ? below('keys') : below('trip')}px`);
    });
    room.observe($('trip')); room.observe($('keys'));
    // The list of controls stays on the screen, unless switched off in the settings.
    const help = () => { $('keys').hidden = !settings.help; }; help(); onChange(help);
    $('help').checked = settings.help; $('help').onchange = () => change({ help: $('help').checked });
    const full = $('full'), page = document.documentElement;       // iPhones have no full screen button, only "Add to Home Screen"
    full.hidden = !PHONE || !document.fullscreenEnabled || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
    full.onclick = () => { (document.fullscreenElement ? document.exitFullscreen() : page.requestFullscreen({ navigationUI: 'hide' })).catch(() => {}); };
    const box = $('settings'), turn = $('turn'), auto = $('follow');
    $('settings-open').onclick = () => box.showModal();
    $('settings-close').onclick = () => box.close();
    box.onclick = (e) => { if (e.target === box) box.close(); };
    turn.value = settings.turn; auto.checked = settings.follow;
    $('film').checked = settings.film; $('film').onchange = () => change({ film: $('film').checked });
    $('sound').checked = settings.sound; $('sound').onchange = () => change({ sound: $('sound').checked });
    turn.oninput = () => change({ turn: +turn.value });
    auto.onchange = () => change({ follow: auto.checked });
    for (const [name, [cloth]] of Object.entries(SHIRTS)) {
      const b = document.createElement('button'); b.style.background = cloth; b.ariaLabel = b.title = name;
      b.setAttribute('aria-pressed', name === settings.shirt);
      b.onclick = () => { change({ shirt: name }); for (const o of $('shirts').children) o.setAttribute('aria-pressed', o === b); };
      $('shirts').append(b);
    }
    document.onfullscreenchange = () => { full.textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen'; };
  }

  ready() { $('start').disabled = false; $('start').textContent = 'Walk me to The Hive'; $('roam').hidden = false; $('loading').hidden = true; }
  fail(message) { $('start').textContent = message; }
  playing() {
    $('title').hidden = true; $('hud').hidden = false;
  }
  get busy() { return !!document.querySelector('dialog[open]'); }

  trip(place, left, climb = 0) {
    const on = !!place;
    $('auto').hidden = $('stop').hidden = !on; $('classes-open').hidden = on;
    const name = on ? place.name : 'Free roaming';
    const text = on ? `${metres(left)} to go, ${realWalk(left)}${Math.abs(climb) > 1 ? `. ${Math.abs(climb)} levels ${climb > 0 ? 'up' : 'down'}` : ''}` : this.on.soon() ?? `${HERO} is ready. Pick a place, or hold ${$('swing').hidden ? 'F' : 'Swing'} out in the open to fly.`;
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
    if (this.campus.places.some((p) => p.id === place.id)) this.found.add(place.id);
    try { localStorage.setItem('explorer-found', JSON.stringify([...this.found])); } catch { /* private mode */ }
    $('card-kind').textContent = stats ? 'You made it' : `New place found`;
    $('card-name').textContent = place.name;
    $('card-info').textContent = place.hours ? `${place.info} ${status(place.hours).text}.` : place.info;
    const keeper = this.guide.keeper(place);
    $('card-talk').hidden = !keeper; $('card-talk').onclick = () => { $('card').hidden = true; this.on.talk(place); };
    $('card-next').classList.toggle('primary', !keeper);
    $('card-stats').textContent = stats;
    // Places found along the way get a small note, so they never cover the path.
    const small = !stats || place.role === 'stage';           // do not cover the show either
    $('card').classList.toggle('note', small);
    $('card').hidden = true; void $('card').offsetWidth; $('card').hidden = false;
    clearTimeout(this.cardTimer);
    if (small) this.cardTimer = setTimeout(() => { $('card').hidden = true; }, 9000);
  }

  // A small thing to find, now found.
  secret(s, all) {
    $('card-kind').textContent = `Secret ${all.found.size} of ${all.list.length}`; $('card-name').textContent = s.name; $('card-info').textContent = s.found; $('card-stats').textContent = '';
    $('card-talk').hidden = true; $('card-next').classList.add('primary');
    clearTimeout(this.cardTimer); $('card').classList.remove('note'); $('card').hidden = true; void $('card').offsetWidth; $('card').hidden = false;
  }

  // ---- Place picker ----
  openPlaces() {
    $('card').hidden = true; $('search').value = ''; this.kind = ''; this.only.clear();
    $('found').textContent = `${this.found.size} of ${this.campus.places.length} places, ${this.secrets?.found.size ?? 0} of ${this.secrets?.list.length ?? 0} secrets found`;
    // On a small screen the map opens close to where you are. On a big one it shows the whole campus.
    const me = this.on.player();
    this.at = { zoom: Math.min(innerWidth, innerHeight) < 600 ? 2.2 : 1, x: me.x, y: me.y };
    $('places').showModal(); this.filters();
  }
  choose(place) { $('places').close(); this.on.go(place); }
  fillList() {
    const found = this.guide.search($('search').value, this.kind, this.only, this.on.player());
    this.shown = found.map(({ p }) => p);
    const rows = found.map(({ p, now, far }) => {
      const li = document.createElement('li'), b = document.createElement('button'), s = document.createElement('span');
      b.append(p.name, s); b.onclick = () => this.choose(p); li.append(b);
      s.textContent = far < 12 ? 'You are here' : ['Eat', 'Study', 'Help'].includes(this.kind) ? metres(far) : KIND[p.kind];
      const more = [now?.text, p.halal ?? p.muslim, p.veg, p.quiet, p.print, p.role === 'prof' && `${p.code ?? `${p.tag}:`} ${p.title}`, p.role === 'stall' && 'Sample menu', (p.venue || (p.kind === 'Help' && this.kind === 'Help')) && p.info].filter(Boolean);
      if (more.length) { const d = document.createElement('small'); d.textContent = more.join(' · '); d.classList.toggle('open', !!now?.open); b.append(d); }
      return li;
    });
    if (!rows.length) { const p = document.createElement('p'); p.textContent = this.only.size ? 'Nothing matches. Try fewer filters.' : 'No match. Try "chicken", "quiet", "ATM" or a room such as LHS-TR+12.'; rows.push(p); }
    $('list').replaceChildren(...rows);
  }

  chip(name, on, press) {
    const b = document.createElement('button'); b.textContent = name; b.refresh = () => b.setAttribute('aria-pressed', on()); b.refresh();
    b.onclick = () => { press(); b.refresh(); }; return b;
  }
  filters() {                               // after changing what the list shows
    const only = ONLY[this.kind] ?? [], again = () => { this.fillList(); $('list').scrollTop = 0; this.drawBigMap(); };
    for (const b of $('kinds').children) b.refresh();
    $('only').hidden = !only.length;
    $('only').replaceChildren(...only.map(([k, name]) => this.chip(name, () => this.only.has(k), () => { if (!this.only.delete(k)) this.only.add(k); again(); })));
    again();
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
  overlay(g, scale, route, player, marks = this.campus.places) {        // route, places and player, in paper map units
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
    for (const s of this.shows?.programme().on ?? []) {              // a yellow music note where a show is on
      g.save(); g.translate(px(s.stage.x), py(s.stage.y)); g.scale(1 / scale, 1 / scale); g.beginPath(); g.arc(0, 0, 10, 0, 7); g.fillStyle = '#f2b51d'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#16264f'; g.beginPath(); g.ellipse(-2, 4, 3.2, 2.5, 0, 0, 7); g.fill(); g.fillRect(0, -6, 1.8, 10); g.fillRect(0, -6, 5, 2.6); g.restore();
    }
    for (const p of marks) {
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
  // Drag to move the big map, pinch or scroll to zoom.
  mapTouch() {
    const c = $('map'), fingers = new Map();
    let moved = 0, drawing = false;
    const draw = () => { if (!drawing) { drawing = true; requestAnimationFrame(() => { drawing = false; this.drawBigMap(); }); } };
    const zoom = (by, x, y) => {             // keeps the spot under your fingers in place
      const { at } = this, r = c.getBoundingClientRect(), dx = (x - r.left - r.width / 2) / this.big.s, dy = (y - r.top - r.height / 2) / this.big.s;
      const to = Math.max(1, Math.min(8, at.zoom * by)), k = 1 - at.zoom / to;
      at.x += dx * k; at.y -= dy * k; at.zoom = to; this.big.s *= 1 / (1 - k); draw();
    };
    const middle = () => { const p = [...fingers.values()]; return [p.reduce((t, q) => t + q[0], 0) / p.length, p.reduce((t, q) => t + q[1], 0) / p.length, p.length > 1 ? Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) : 0]; };
    c.onpointerdown = (e) => { c.setPointerCapture(e.pointerId); if (!fingers.size) { moved = 0; this.dragged = false; } fingers.set(e.pointerId, [e.clientX, e.clientY]); };
    c.onpointermove = (e) => {
      if (!fingers.has(e.pointerId)) return;
      const [x0, y0, d0] = middle(); fingers.set(e.pointerId, [e.clientX, e.clientY]);
      const [x, y, d] = middle();
      moved += Math.hypot(x - x0, y - y0) + Math.abs(d - d0);
      if (moved < 8) return;                 // a tap, not a drag
      this.dragged = true; this.at.x -= (x - x0) / this.big.s; this.at.y += (y - y0) / this.big.s;
      if (d0 && d) zoom(d / d0, x, y);
      draw();
    };
    c.onpointerup = c.onpointercancel = (e) => fingers.delete(e.pointerId);
    c.addEventListener('wheel', (e) => { zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX, e.clientY); e.preventDefault(); }, { passive: false });
  }
  drawBigMap() {
    const c = $('map'), w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return;                    // hidden while the phone's keyboard is up
    const dpr = Math.min(2, devicePixelRatio), g = c.getContext('2d'), { width, height } = this.paper, { at, campus } = this;
    c.width = w * dpr; c.height = h * dpr;
    const s = Math.min(w / width, h / height) * at.zoom;
    // Keep the campus in view: centred when it all fits, otherwise never dragged past its edge.
    const place = (room, size, middle) => (size * s <= room ? (room - size * s) / 2 : Math.max(room - size * s, Math.min(0, room / 2 - middle * s)));
    const ox = place(w, width, at.x - campus.west), oy = place(h, height, campus.north - at.y);
    at.x = (w / 2 - ox) / s + campus.west; at.y = campus.north - (h / 2 - oy) / s;
    this.big = { s, ox, oy };
    g.scale(dpr, dpr); g.fillStyle = '#b5d69b'; g.fillRect(0, 0, w, h);
    g.translate(ox, oy); g.scale(s, s); g.drawImage(this.paper, 0, 0);
    this.overlay(g, s, this.on.route(), this.on.player(), this.shown);
    if (s < 0.24) return;                    // too small for names
    g.font = `700 ${13 / s}px Overpass, Arial, sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round';
    const used = [];
    for (const p of this.shown) {    // skip a name when it would cover another
      const x = p.x - this.campus.west, y = this.campus.north - p.y - 11 / s, half = g.measureText(p.name).width / 2;
      const box = [Math.max(half + 4 / s, Math.min(this.paper.width - half - 4 / s, x)), y, half];
      if (used.some((u) => Math.abs(u[0] - box[0]) < u[2] + half && Math.abs(u[1] - y) < 15 / s)) continue;
      used.push(box);
      g.strokeStyle = '#fff'; g.lineWidth = 4 / s; g.strokeText(p.name, box[0], y); g.fillStyle = '#16264f'; g.fillText(p.name, box[0], y);
    }
  }
}
