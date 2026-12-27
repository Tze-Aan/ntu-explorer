// Starts the game and runs it: the player, the camera and the guided route.
import * as THREE from '../vendor/three.module.min.js';
import { START, FIRST_ROUTE, WALK_SPEED, RUN_SPEED, PHONE } from './config.js';
import { loadCampus } from './campus.js';
import { buildWorld } from './world.js';
import { People } from './people.js';
import { Route } from './route.js';
import { Controls } from './controls.js';
import { UI, metres, realWalk } from './ui.js';
import { Skyline } from './skyline.js';
import { Solid } from './solid.js';
import { Swing } from './swing.js';
import { Hero } from './hero.js';
import { Follow } from './camera.js';
import { Buses, BusPanel } from './buses.js';
import { loadGuide } from './guide.js';
import { Classes } from './classes.js';
import { Talk } from './talk.js';
import { loadLife, forecast } from './life.js';
import { Scene, Bubbles } from './scene.js';
import { Secrets } from './secrets.js';
import { SHADOWS, TONE } from './looks.js';
import { Sound } from './sound.js';
import { settings } from './settings.js';
import { filmPins } from './filming.js';
import { loadShows, Programme } from './shows.js';

const canvas = document.getElementById('view');
const STANDING = [0.8, 1.2, 1.6];           // metres above the feet: something that stops all of these is a wall

const TITLE_VIEW = { x: 90, y: 170, z: 0 };                     // what the camera circles behind the title
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const names = (list) => list.map((s) => s.name).join(', ').replace(/, ([^,]*)$/, ' and $1');

// The loading bar. Waits a moment too, so that the browser gets to draw it.
function loading(share) {
  const bar = document.getElementById('loading'), now = Math.round(share * 100);
  bar.firstElementChild.style.transform = `translateX(${now - 100}%)`; bar.setAttribute('aria-valuenow', now);
  return new Promise((r) => { setTimeout(r, 60); requestAnimationFrame(() => setTimeout(r)); });          // a hidden tab draws nothing, so do not wait for that
}

async function main() {
  // Signs are painted with the game's font. If it takes too long, plain letters will do.
  const font = Promise.race([document.fonts.load('700 62px Overpass').catch(() => {}), new Promise((r) => setTimeout(r, 4000))]);
  const [campus] = await Promise.all([loadCampus((share) => loading(share * 0.4)), font]);
  await loading(0.42);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = SHADOWS;
  renderer.toneMapping = TONE;
  let sharpness = Math.min(devicePixelRatio, PHONE ? 1.6 : 2);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.2, 3000);
  const world = await buildWorld(scene, campus, (share) => loading(0.42 + share * 0.38));
  const solid = new Solid(scene, campus);
  await loading(0.82);
  const buses = new Buses(scene, campus);
  const [guide, shows] = await Promise.all([loadGuide(campus), loadShows(campus)]), life = await loadLife(campus, guide, shows);
  guide.all.push(...shows.places.filter((s) => !campus.places.some((p) => p.name === s.name)));
  await loading(0.9);
  const skyline = new Skyline(renderer, scene, campus);        // measured before anything that moves is added
  filmPins(scene, campus);
  const people = new People(scene, [...life.outfits(), ...buses.crew, ...guide.outfits(), ...shows.outfits()]);
  life.seat(people, 0); buses.seat(people, life.list.length); guide.seat(scene, people, life.list.length + buses.crew.length);
  shows.seat(scene, people, life.list.length + buses.crew.length + guide.keepers.length);
  const secrets = new Secrets(scene, campus, life.talk.secrets), bubbles = new Bubbles();
  const route = new Route(scene, campus);

  const home = campus.places.find((p) => p.id === START);
  const from = campus.nearestWalkable(home.x + 3, home.y - 4, home.z);
  const player = { x: from.x, y: from.y, z: from.z, floor: from.z, height: 0, rise: 0, heading: 1.6, stride: 0, effort: 0, pace: 0 };
  const view = { yaw: 1.6, pitch: 0.2, far: 5.2, dist: 5.2 };
  const swing = new Swing(scene, campus, skyline, solid, player);
  const hero = new Hero(scene), follow = new Follow(camera, campus, skyline, player, view);
  let playing = false, playedFor = 0, auto = false, walked = 0, seconds = 0, swung = 0, rode = 0, onFoot = 0;
  let nearest = Infinity, caught = 0, careful = 0, tries = 0;            // auto-walk: is the player still getting closer?

  // Remember where you were, so refreshing the page does not send you back to the start.
  const save = () => {
    const at = buses.riding ? buses.boardedAt : swing.aloft ? swing.lastStep : player;       // never start again on a roof or a bus
    try { sessionStorage.setItem('explorer-trip', JSON.stringify({ x: at.x, y: at.y, z: at.floor, yaw: view.yaw, to: route.place?.id, name: route.place?.name })); } catch { /* private mode */ }
  };
  let saved = null;
  try { saved = JSON.parse(sessionStorage.getItem('explorer-trip')); } catch { /* private mode */ }

  const near = (p, d) => Math.hypot(p.x - player.x, p.y - player.y) < d && Math.abs(p.z - player.floor) < 2.5;
  const go = (place) => {
    auto = false; walked = seconds = swung = rode = 0; ui.setAuto(false);
    if (!swing.aloft && !buses.riding && near(place, place.close ?? 6)) { route.clear(); ui.card(place, 'You are already here.'); return; }
    onFoot = route.go(player, place) ? route.total : 0;
    document.getElementById('card').hidden = true;
  };
  const stop = () => { route.clear(); auto = false; ui.setAuto(false); };
  const talk = new Talk(guide);
  const talkTo = (target) => {
    const k = guide.keeper(target), d = Math.hypot(k.x - player.x, k.y - player.y);
    if (d > 0.1) player.heading = Math.atan2(k.x - player.x, k.y - player.y);
    auto = false; ui.setAuto(false); talk.start(target);
  };
  const ui = new UI(campus, guide, {
    start(guided) { playing = true; ui.playing(); view.yaw = player.heading + (still ? 0 : 2.75); follow.cut(); follow.faceFront(1.4); if (guided) go(campus.places.find((p) => p.id === FIRST_ROUTE)); canvas.focus(); },
    go, stop,
    auto() {
      auto = !auto; ui.setAuto(auto);
      if (auto && route.place && !swing.aloft && !buses.riding && route.off > 1.5) { const was = onFoot; route.replan(player); onFoot = was || route.total; }      // you wandered off the line
    },
    player: () => player, route: () => route, talk: talkTo, soon: () => soon ?? (playedFor > 25 ? shows.hint(player) : null),
  });
  const sound = new Sound(); shows.hear(sound);
  new Programme(shows, { go, metres, player: () => player });
  const cut = new Scene(life, { sound, secrets, closed(place, secret) {                 // after a talk with students
    const s = secret && secrets.find(secret);
    if (place) go(place);
    if (s) ui.secret(s, secrets);
  } });
  ui.secrets = secrets;
  const chatWith = (found) => { auto = false; ui.setAuto(false); document.getElementById('card').hidden = true; cut.start(found, player); };
  const askWeather = () => forecast().then((w) => { life.weather = w; });
  askWeather(); setInterval(() => { if (!document.hidden) askWeather(); }, 30 * 60000);
  let left = 0;                                // campus life goes on while you are in another app
  document.addEventListener('visibilitychange', () => { if (document.hidden) left = Date.now(); else if (left && !cut.open) life.skip(Math.min(600, (Date.now() - left) / 1000)); });
  const classes = new Classes(guide, { go, player: () => player });
  let soon = classes.soon();
  setInterval(() => { soon = classes.soon(); }, 5000);
  ui.buses = buses; ui.shows = shows;
  const useBus = () => {                         // board, get off, or press the bell
    if (!playing || skipping) return;
    if (buses.canLeave) getOff();
    else if (buses.riding) { buses.bell = true; sound.bell(); panel.say('Ding! Stopping at the next stop.'); } else {
      const b = !swing.aloft && buses.openBus(player);
      if (b) getOn(b); else if (panel.person?.cheer) shows.cheer(); else if (panel.person?.found) chatWith(panel.person.found); else if (panel.person) talkTo(panel.person.target);
    }
  };
  const getOn = (b) => {
    buses.board(b, player); auto = false; ui.setAuto(false);
    panel.say(`${b.captain}: Welcome aboard! Hold on tight.`);
  };
  const getOff = () => {
    const { captain } = buses.riding;
    buses.leave(player); panel.say(`${captain}: See you again!`, 4);
    if (route.place) { const was = onFoot; route.replan(player); onFoot = was || route.total; }
  };
  let heading = 0;                               // which way the player wants to walk
  let skipping = 0, launched = false, wanted = null;             // wanted: who the last route led to
  const panel = new BusPanel(buses, useBus);
  const controls = new Controls(canvas, () => playing && ui.openPlaces(), useBus);

  function ride(dt) {
    const b = buses.riding, x = player.x, y = player.y;
    if (skipping) {                              // the screen fades while the bus covers the part that is not on the map
      skipping -= dt;
      if (skipping > 0) return;
      skipping = 0; buses.skip(); view.yaw = b.heading; follow.cut(); panel.fade.classList.remove('on');
      panel.say(`That part of the loop isn't on the map yet, so we skipped ahead.`);
    }
    if (buses.carry(player, dt) === 'edge') { skipping = 0.6; panel.fade.classList.add('on'); return; }
    rode += Math.hypot(player.x - x, player.y - y) < 20 ? Math.hypot(player.x - x, player.y - y) : 0; if (route.place) seconds += dt;
    if (buses.bell && buses.canLeave) getOff();
  }

  if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) {
    const at = campus.nearestWalkable(saved.x, saved.y, saved.z);
    Object.assign(player, { x: at.x, y: at.y, z: at.z, floor: at.z, heading: saved.yaw }); view.yaw = saved.yaw;
    playing = true; ui.playing();
    const to = guide.find(saved.to);
    if (to) go(to.venue && typeof saved.name === 'string' ? { ...to, name: saved.name.slice(0, 80) } : to);        // the name has the module code of your class in it
  }
  setInterval(() => playing && save(), 2000);

  const resize = () => {
    renderer.setPixelRatio(sharpness); renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight; camera.fov = innerWidth < innerHeight ? 72 : 60; camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize); resize();

  function movePlayer(dt) {
    let [mx, my] = controls.move, angle = follow.home ?? view.yaw, speed = controls.run || controls.swing ? RUN_SPEED : WALK_SPEED;
    const steering = Math.hypot(mx, my) > 0.15;
    if (steering && auto) { auto = false; ui.setAuto(false); }
    if (auto && route.place && swing.shut && !swing.aloft) swing.takeOff(13);      // climb out of a closed courtyard
    if (auto && route.place && (swing.aloft || route.points.length > 1)) {
      const down = swing.aloft && (swing.wayDown(route.place) ?? route.place);        // first get down from a roof
      // Look a little way ahead to walk smoothly. If a corner gets in the way, follow the line itself for a moment.
      if (down || route.left < nearest - 0.1 || route.left > nearest + 5) { nearest = route.left; caught = tries = 0; } else caught += dt;
      if (caught > 0.5) { careful = 1.2; caught = 0; tries++; }
      if (tries > 6 && !swing.aloft) {          // no way through: hop over, or under a roof slip a few steps further along the line
        nearest = Infinity; tries = 0;
        if (!swing.covered()) swing.takeOff(13);
        else { const [x, y] = route.ahead(2.5), z = campus.height(x, y, player.floor); Object.assign(player, { x, y, z, floor: z }); route.replan(player); }
      }
      careful -= dt;
      const [x, y] = down ? [down.x, down.y] : route.ahead(careful > 0 ? 0.25 : 1.6);
      angle = Math.atan2(x - player.x, y - player.y) + (tries > 1 && caught < 0.3 ? (tries % 2 ? 1.2 : -1.2) : 0);      // still stuck: step to one side
      mx = 0; my = 1; speed = controls.run ? RUN_SPEED : WALK_SPEED * 1.2;
    } else angle += Math.atan2(mx, my);
    const push = Math.min(1, Math.hypot(mx, my)), moving = push > 0.15;
    if (controls.swing && auto) { auto = false; ui.setAuto(false); }
    if ((controls.swing || controls.zip) && !swing.aloft && swing.covered()) panel.say(`Step out from under the roof to ${controls.zip ? 'zip' : 'swing'}.`, 2);
    if (swing.aloft || controls.swing || controls.zip) {
      const x = player.x, y = player.y;
      const landed = swing.update(dt, { swing: controls.swing, zip: controls.zip, jump: controls.jump, run: controls.run, push: moving ? push : 0, angle, look: view.yaw });
      if (swing.mode === 'launch' && !launched) { launched = true; panel.say(document.body.classList.contains('touch') ? 'Hold Swing to glide, or tap Zip again to reach a roof.' : 'Hold F to glide, or press Q again to reach a roof.', 6); }
      if (landed && route.place) { const went = onFoot; route.replan(player); onFoot = went || route.total; }
      if (route.place && (landed || swing.aloft)) { swung += Math.hypot(player.x - x, player.y - y); seconds += dt; }
      if (landed || swing.aloft) { if (swing.aloft) player.floor = player.z; return moving; }
    } else swing.zipHeld = false;
    // Speed up, slow down and turn over a few steps. After a landing the player runs on a little.
    const aim = moving ? speed * push : 0; player.pace += (aim - player.pace) * (1 - Math.exp(-dt * 11));
    heading = angle;
    if (moving) player.heading += Math.atan2(Math.sin(angle - player.heading), Math.cos(angle - player.heading)) * (1 - Math.exp(-dt * 13));
    else angle = player.heading;
    player.effort += (Math.min(1, player.pace / 8) - player.effort) * Math.min(1, dt * 10);
    const ox = player.x, oy = player.y;
    if (player.pace > 0.3) {
      const steps = Math.ceil((player.pace * dt) / 0.25);     // small steps, so running never skips through a wall
      for (let i = 0; i < steps; i++) {
        const d = (player.pace * dt) / steps;
        const [x, y] = campus.move(player.x, player.y, player.floor, Math.sin(angle) * d, Math.cos(angle) * d, 0.42);
        const way = solid.slide({ x: player.x, y: player.y, z: player.floor }, { x, y }, STANDING, true);
        if (way.hit) { if (Math.abs(campus.height(way.x, way.y, player.floor) - player.floor) > 0.6) continue; }
        player.x = way.x; player.y = way.y;
        player.floor = campus.height(player.x, player.y, player.floor);
      }
    }
    player.z += (player.floor - player.z) * Math.min(1, dt * 14);
    const went = Math.hypot(player.x - ox, player.y - oy);
    walked += went; if (route.place) seconds += dt;
    player.stride += went * 1.75;
    if (controls.jump && player.height === 0) player.rise = 5.2;
    player.height = Math.max(0, player.height + player.rise * dt); player.rise = player.height > 0 ? player.rise - 15 * dt : 0;
    return moving && !steering ? 'auto' : moving;
  }

  function moveCamera(dt, moving) {
    const seat = settings.seat && buses.riding ? buses.eyes(player) : null;
    follow.high = swing.high; follow.rising = swing.mode === 'launch';
    const wide = innerWidth < innerHeight ? 72 : 60;
    follow.update(dt, buses.riding ? 'bus' : swing.mode === 'roof' ? 'roof' : swing.aloft ? 'air' : 'foot', moving ? Math.min(1, player.effort * 1.5) : 0, moving === 'auto', Math.hypot(swing.v.x, swing.v.y), controls.takeLook(), wide, seat);
    hero.root.visible = !seat && view.dist > 0.75;                        // pressed into a corner: look past the player, not through
  }

  const v = new THREE.Vector3();
  function showPin() {
    const p = route.place;
    if (!p) return ui.pin(false);
    v.set(p.x, p.z + 5.5, -p.y).applyMatrix4(camera.matrixWorldInverse);
    const behind = v.z > 0;
    v.applyMatrix4(camera.projectionMatrix);
    let x = (v.x * 0.5 + 0.5) * innerWidth, y = (0.5 - v.y * 0.5) * innerHeight;
    if (behind) { x = innerWidth - x; y = innerHeight * 0.6; if (x > 0 && x < innerWidth) x = x < innerWidth / 2 ? 0 : innerWidth; }
    // Keep the label clear of the panels at the top and the buttons at the bottom.
    const tall = innerWidth < innerHeight, low = innerHeight < 500, thumbs = document.body.classList.contains('touch');
    const label = `${p.name} · ${metres(route.left)}`, half = Math.min(innerWidth / 2, label.length * 4.1 + 18);
    const [left, right, top, bottom] = low ? [half, half + (thumbs ? 176 : 0), 150, 60] : tall ? [half, half, 190, thumbs ? 250 : 90] : [half, half, 235, 90];
    x = Math.max(left, Math.min(innerWidth - right, x)); y = Math.max(top, Math.min(innerHeight - bottom, y));
    ui.pin(true, x, y, label);
  }

  function discover() {
    if (swing.aloft || buses.riding) return;       // places are found on foot
    for (const p of campus.places) {
      if (p !== route.place && p !== home && !ui.found.has(p.id) && near(p, 9)) ui.card(p);
    }
  }

  let last = performance.now(), slow = 0, frames = 0, before = 0, settled = false, odd = false;
  function step(dt) {
    if (playing) cut.update(dt, player);
    life.update(dt, playing ? player : TITLE_VIEW, playing && !swing.aloft && !buses.riding ? player : null); guide.update(dt, player, talk.open ? talk.with : null); secrets.boar?.update(dt, player);
    shows.update(dt, playing ? player : TITLE_VIEW, playing && !swing.aloft && !buses.riding);
    buses.update(dt, player, life.list, playing && !swing.aloft && !buses.riding);
    if (!playing) {
      const t = still ? 0 : performance.now() / 1000 * 0.05;       // slow flight around the spines behind the title
      camera.position.set(120 + Math.sin(t + 0.75) * 250, 78, 200 + Math.cos(t + 0.75) * 250);
      camera.lookAt(90, -8, 170); world.follow(90, -170, -10);
      hero.update(dt, player, null); people.watch(90, 170); people.commit();
      return;
    }
    let moving = false; playedFor += dt;
    if (shows.news) { panel.say(shows.news, 5); shows.news = null; }
    if (buses.riding) ride(dt);
    else { if (!ui.busy) moving = movePlayer(dt); buses.bump(player, swing.aloft); }
    // Walking up to an open bus door takes you in.
    const open = moving === true && !swing.aloft && buses.walkInto(player, heading);
    if (open) getOn(open);
    const act = buses.riding ? buses.pose : swing.pose() ?? (moving ? null : shows.cheering);
    hero.update(dt, player, act); swing.show(dt, hero);
    moveCamera(dt, moving); talk.look(dt, camera, player, campus); cut.look(dt, camera, player, campus);
    if (cut.open) hero.root.visible = true;
    if (swing.aloft && playing) life.sighting(player, campus.places.reduce((a, b) => (Math.hypot(b.x - player.x, b.y - player.y) < Math.hypot(a.x - player.x, a.y - player.y) ? b : a)).name);
    if (route.update(player, dt, swing.aloft || !!buses.riding)) {
      const p = wanted = route.place; stop(); sound.arrive();
      const game = seconds < 90 ? `${Math.round(seconds)} seconds` : `${Math.round(seconds / 60)} minutes`;
      ui.card(p, rode > 30 ? `You came by campus bus, in ${game}. Walking the route is ${metres(onFoot)}, ${realWalk(onFoot)}.` : swung > 30 ? `You swung over in ${game}. Walking the route is ${metres(onFoot)}, ${realWalk(onFoot)}.` : walked > 30 ? `You walked ${metres(walked)} in ${game}. That is ${realWalk(walked)}.` : 'That was close by.');
      if (p.face !== undefined && !swing.aloft && !buses.riding) { player.heading = view.yaw = p.face; follow.cut(); }         // look at the stage
      else if (!swing.aloft && !buses.riding && innerHeight > 500) follow.faceFront(6, innerWidth < innerHeight);
    }
    people.watch(player.x, player.y); people.commit();
    camera.updateMatrixWorld();
    world.follow(player.x, player.y, swing.aloft ? campus.height(player.x, player.y, player.z) : player.z, swing.high); world.leaves(view.dist); world.nearest(talk.open || cut.open || (buses.riding && settings.seat) ? 0.5 : Math.max(0.5, Math.min(2.4, view.dist * 0.5))); if (!still) world.tick(performance.now() / 1000); discover(); showPin();
    const free = !swing.aloft && !buses.riding, away = (o) => Math.hypot(o.x - player.x, o.y - player.y), group = free && !shows.panel && !ui.busy && life.close(player), beside = free && guide.near(player, wanted);
    const k = beside && (!group || beside.target === wanted || away(beside) < away(group.lead)) && beside;        // the closest one to you
    bubbles.update(free && !ui.busy ? life.heardBy(player) : [], camera, campus);
    const card = document.getElementById('card'), secret = free && !ui.busy && (card.hidden || card.classList.contains('note')) && secrets.here(player);
    if (secret) { ui.secret(secret, secrets); sound.arrive(); }
    panel.person = k ? { target: k.target, name: k.target.role === 'food' ? `Staff at ${k.target.name}` : k.target.name, line: k.target.role === 'prof' ? (k.target.code ? `Teaches ${k.target.code}, ${k.target.title}` : `${k.target.tag}: ${k.target.title}`) : k.target.role === 'stall' ? 'Sample menu and prices' : k.target.what } : group ? { found: group, name: names(group.group), line: group.circle ? (group.circle.chat ? `Talking about ${life.talk.about[group.circle.chat.script.topic]}` : 'Taking a break') : life.describe(group.lead), action: group.circle ? 'Join in' : 'Talk' } : shows.panel;
    ui.trip(route.place, route.left, route.climb); ui.mini(player, view.yaw, route); panel.update(player, !swing.aloft); sound.update(dt, player, swing, buses.riding);
  }
  function frame(now) {
    if (PHONE && now - last < 10) return;                       // 60 pictures a second is plenty, even on a 120 Hz phone
    const real = (now - last) / 1000; last = now;
    step(Math.min(0.05, Math.max(0, real)));
    if (PHONE) { odd = !odd; renderer.shadowMap.autoUpdate = odd; }          // phones redraw the shadows every second picture
    renderer.render(scene, camera);
    // On a slow device, draw fewer pixels rather than stutter.
    // (The big view from the sky is slower everywhere, and only short, so it does not count.)
    if (real < 0.5 && swing.high < 0.05) { slow += real; frames++; }
    if (frames === 60) {
      const time = slow / 60, least = PHONE ? 0.9 : 0.6; slow = frames = 0;
      if (settled) return;
      // Fewer pixels did not help, for example when a phone's battery saver holds it at 30: put them back.
      if (before && time > before * 0.94) { sharpness = Math.min(sharpness / 0.8, PHONE ? 1.6 : 2); settled = true; resize(); } else if (time > 1 / (PHONE ? 40 : 32) && sharpness > least) { before = time; sharpness = Math.max(least, sharpness * 0.8); resize(); } else before = 0;
    }
  }
  await loading(1);
  renderer.setAnimationLoop(frame);
  // Phones sometimes take the graphics memory back while you use another app. Start again where you were.
  canvas.addEventListener('webglcontextlost', () => { if (playing) save(); });
  canvas.addEventListener('webglcontextrestored', () => location.reload());
  // Keep the screen on during a walk or a bus ride that needs no touching.
  let awake = null;
  setInterval(async () => {
    const want = document.visibilityState === 'visible' && (auto || !!buses.riding);
    if (awake?.released) awake = null;
    if (want && !awake) awake = await navigator.wakeLock?.request('screen').catch(() => null);
    else if (!want && awake) { awake.release(); awake = null; }
  }, 3000);
  ui.ready();
  // Handy when testing from the browser console.
  window.explorer = { life, shows, solid, cut, secrets, chatWith, sound, hero, follow, buses, panel, useBus, world, swing, skyline, controls, player, view, route, campus, renderer, scene, camera, step, frame, guide, classes, talkTo, go: (id) => go(guide.find(id)), auto: () => { auto = true; ui.setAuto(true); } };
}

main().catch((e) => {
  console.error(e);
  const b = document.getElementById('start');
  b.textContent = /webgl/i.test(e.message) ? 'This browser cannot show 3D' : 'Could not load. Refresh to try again';
});
