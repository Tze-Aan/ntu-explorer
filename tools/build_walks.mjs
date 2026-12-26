// Works out the walks that the students in the game take between places, and writes data/walks.json.
// Run it again after rebuilding the map or moving a place:  node tools/build_walks.mjs
import { readFileSync, writeFileSync } from 'node:fs';

globalThis.matchMedia = () => ({ matches: false });          // the game asks the browser whether this is a phone
const { Campus, fingerprint } = await import('../src/campus.js');
const { Guide } = await import('../src/guide.js');

const read = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url)));
const map = read('campus'), campus = new Campus({ ...map, buses: read('buses') }, read('places'), read('shops'));
const guide = new Guide(campus, ...['food', 'study', 'venues', 'stalls', 'profs', 'services'].map(read));
// Nobody walks across a stage, so make those squares very slow and the walks go round.
const { stages } = read('shows');
for (let k = 0; k < campus.cost.length; k++) {
  if (!campus.cost[k]) continue;
  const [x, y] = campus.point(k), z = campus.level(k);
  if (stages.some((s) => Math.hypot(s.pos[0] - x, s.pos[1] - y) < 8 && Math.abs((s.pos[2] ?? z) - z) < 3)) campus.cost[k] *= 40;
}
const places = campus.places.map((p) => ({ id: p.id, x: p.x, y: p.y, z: p.z })), profs = guide.profs.map((p) => ({ id: p.id, x: p.x, y: p.y, z: p.z }));
const flat = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), walks = [], done = new Set();
const length = (pts) => pts.reduce((t, p, i) => t + (i ? Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
function add(a, b) {
  const key = [a.id, b.id].sort().join('|');
  if (done.has(key)) return;
  done.add(key);
  const path = campus.findPath({ ...a, floor: a.z }, b);
  if (!path) return;
  if (path.length < 2) path.splice(0, 1, [a.x, a.y, a.z], [b.x, b.y, b.z]);      // right next to each other
  walks.push({ a: a.id, b: b.id, pts: path.map((p) => p.map((v) => Math.round(v * 10) / 10)) });
}
// Each place is joined to its nearest neighbours, and each prof to the nearest place.
const nearest = (a, n) => places.filter((b) => b !== a).sort((p, q) => flat(a, p) - flat(a, q)).slice(0, n);
for (const a of places) for (const b of nearest(a, 4)) add(a, b);
for (const a of profs) add(nearest(a, 1)[0], a);
// Join up any groups that are still apart, by the shortest gap.
for (;;) {
  const group = new Map(places.map((p) => [p.id, p.id])), root = (i) => (group.get(i) === i ? i : root(group.get(i)));
  for (const w of walks) if (group.has(w.a) && group.has(w.b)) group.set(root(w.a), root(w.b));
  let best = null;
  for (const a of places) for (const b of places) if (root(a.id) !== root(b.id) && !done.has([a.id, b.id].sort().join('|')) && (!best || flat(a, b) < flat(...best))) best = [a, b];
  if (!best) break;
  add(...best);
}
writeFileSync(new URL('../data/walks.json', import.meta.url), JSON.stringify({ map: fingerprint(map), walks }));
console.log(`${walks.length} walks, ${Math.round(walks.reduce((t, w) => t + length(w.pts), 0) / 1000)} km, map ${fingerprint(map)}`);
