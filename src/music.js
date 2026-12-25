// Live music at the shows. Every tune is made up here, note by note, so there is nothing to download and nobody else's song in it.

// One line is one bar of 16 steps. In tunes, 0 to 9 and a to e climb the scale from the chord's root, and . is a rest.
const MAJOR = [0, 2, 4, 7, 9], MINOR = [0, 3, 5, 7, 10], WARM = [0, 2, 3, 5, 7, 8, 10], BRIGHT = [0, 2, 4, 5, 7, 9, 11], RAGA = [0, 1, 4, 5, 7, 8, 11];
const SONGS = {
  kpop: { bpm: 122, key: 57, scale: MINOR, roots: [0, -4, 3, -2], kick: ['x...x...x...x...'], snare: ['....x.......x..x'], hat: ['..x...x...x...x.'], bass: ['0..0..0.0..0..0.'], tune: ['5.5.7..5..7.8.7.', '5.5.7..5..4.3...', '8.8.7..5..7.5.4.', '3..4..5...7.....'], voice: 'synth' },
  drums: { bpm: 112, key: 45, scale: MINOR, roots: [0], big: ['x...x.x.x...x.x.', 'x...x.x.x...x.x.', 'x.xxx.xxx.xxx.xx', 'x.x.x.x.xxxxx...'], rim: ['..x...x...x...x.', '..xx..xx..xx..xx'] },
  guitars: { bpm: 92, key: 60, scale: BRIGHT, roots: [0, -3, 5, -5], pluck: ['0.4.2.4.7.4.2.4.'], bass: ['0.......4.......'], tune: ['7...6.4.....2...', '4.......2.4.....', '7...6.7.9...7...', '6.......4.......'], voice: 'pluck' },
  lions: { bpm: 126, key: 45, scale: MINOR, roots: [0], big: ['x..xx.x.x..xx.x.', 'x..xx.x.xxxxx...'], rim: ['....x.......x...'], crash: ['x...x...x...x.x.'] },
  voices: { bpm: 100, key: 57, scale: BRIGHT, roots: [0, 5, -3, -5], choir: ['x.......x.......'], bass: ['0...0.0.0...0.4.'], tune: ['4...4.5.7...5.4.', '2.......4.......', '4...4.5.7...9...', '8.......7.......'], hat: ['....x.......x...'], voice: 'ah' },
  breaking: { bpm: 112, key: 43, scale: MINOR, roots: [0, 0, 3, -2], kick: ['x..x......xx....', 'x..x......x..x..'], snare: ['....x.......x...'], hat: ['x.x.x.x.x.x.xxx.'], bass: ['0..0..3...4.0...'], tune: ['..5...5.....7...', '................'], voice: 'synth' },
  fans: { bpm: 84, key: 62, scale: MAJOR, roots: [0], pluck: ['0...2...4...2...', '0...3...4...1...'], tune: ['7.....6.5...4...', '5...4...2.......', '4.....5.7...9...', '7...............'], voice: 'flute', choir: ['x...............'] },
  band: { bpm: 104, key: 52, scale: MAJOR, roots: [0, 7, -3, 5], kick: ['x.....x.x.......'], snare: ['....x.......x...'], hat: ['x.x.x.x.x.x.x.x.'], bass: ['0.0.0.0.0.0.0.2.'], tune: ['5...7.8.7...5...', '5...7.8.....7...', '5...7.8.a...8...', '7.......5.......'], voice: 'ah', pluck: ['x.x.x.x.x.x.x.x.'.replaceAll('x', '2')] },
  wushu: { bpm: 96, key: 50, scale: MINOR, roots: [0, 0, -2, 0], big: ['x.......x..x....', 'x.......x.x.x...'], pluck: ['0.0.5.3.0.0.7.5.'], tune: ['5.......7...8...', '7.......5.......'], voice: 'flute', crash: ['x...............', '................'] },
  swing: { bpm: 138, key: 53, scale: MAJOR, roots: [0, 0, 5, 0, 7, 5, 0, 7], kick: ['x.......x.......'], hat: ['x...x..xx...x..x'], snare: ['....x.......x...'], bass: ['0...2...3...4...'], tune: ['..5....7..5.4...', '....3..45.......', '..7....8..7.5...', '....4..3........'], voice: 'brass' },
  dikir: { bpm: 108, key: 52, scale: WARM, roots: [0, 0, 3, 0], big: ['x.....x.x...x...'], rim: ['..x.x.....x...x.'], clap: ['....x.......x...'], tune: ['4.4.5.4.3.2.3...', '2.2.3.2.1.0.....', '4.4.5.6.7.6.5...', '4.3.2.1.0.......'], voice: 'ah' },
  bells: { bpm: 104, key: 52, scale: RAGA, roots: [0], tabla: ['x.oxx.o.x.oxxoo.', 'x.oxx.o.xoxoxoxo'], bell: ['x.x.x.x.x.x.x.x.'], drone: ['x.......x.......'], tune: ['4.5.4.3.2...3...', '4.5.7.5.4.......', '7.8.7.5.4.3.2...', '3.2.1...0.......'], voice: 'flute' },
};
export const bpm = (id) => SONGS[id].bpm;

export class Music {
  constructor(sound) { this.sound = sound; }
  // song: the id of the show that plays, at: seconds since it began, loud: 0 to 1. Call every frame.
  update(song, at, loud) {
    const { sound } = this;
    if (!sound.on || !song || loud < 0.01) { if (this.bus && this.level) this.bus.gain.setTargetAtTime(0, sound.ctx.currentTime, 0.15); this.level = 0; this.song = null; return; }
    const { ctx } = sound, one = 60 / SONGS[song].bpm / 4;
    if (this.ctx !== ctx) { this.ctx = ctx; this.bus = sound.gain(0); this.bus.connect(sound.out); }
    this.bus.gain.setTargetAtTime(loud * 0.8, ctx.currentTime, 0.12); this.level = loud;
    if (this.song !== song || this.step * one < at - 0.1) { this.song = song; this.step = Math.ceil(at / one); }
    for (; this.step * one < at + 0.18; this.step++) if (this.step >= 0) this.play(SONGS[song], this.step, ctx.currentTime + Math.max(0, this.step * one - at), one);
  }
  play(s, step, t, one) {
    const bar = Math.floor(step / 16), i = step % 16, at = (list) => list?.[bar % list.length][i], root = s.key + s.roots[bar % s.roots.length];
    const hz = (c, up = 0) => { const n = parseInt(c, 16), l = s.scale.length; return 440 * 2 ** ((root + up + s.scale[n % l] + 12 * Math.floor(n / l) - 69) / 12); };
    const on = (list) => at(list) === 'x', note = (list) => { const c = at(list); return c && c !== '.' ? c : null; };
    if (on(s.kick)) this.tone(130, t, 0.24, 0.55, { to: 42 });
    if (on(s.snare)) { this.hiss(1900, t, 0.15, 0.3, 0.6); this.tone(210, t, 0.09, 0.16, { to: 140 }); }
    if (on(s.hat)) this.hiss(8200, t, 0.045, 0.11, 0.9);
    if (on(s.clap)) this.hiss(1300, t, 0.1, 0.4, 1.6);
    if (on(s.big)) { this.tone(118, t, 0.42, i % 8 ? 0.42 : 0.65, { to: 58 }); this.hiss(420, t, 0.07, 0.4, 0.8); }
    if (on(s.rim)) this.hiss(2600, t, 0.035, 0.32, 3);
    if (on(s.crash)) this.hiss(6200, t, 0.4, 0.2, 0.5);
    if (on(s.bell)) { this.tone(5200, t, 0.07, 0.022); this.tone(6900, t, 0.06, 0.016); }
    const beat = at(s.tabla); if (beat === 'x') this.tone(330, t, 0.16, 0.3, { to: 290 }); else if (beat === 'o') this.tone(95, t, 0.32, 0.42, { to: 135 });
    const low = note(s.bass); if (low) this.tone(hz(low, s.key > 50 ? -24 : -12), t, one * 2.6, 0.26, { type: 'triangle' });
    const p = note(s.pluck); if (p) this.tone(hz(p), t, 0.5, 0.1, { type: 'triangle' });
    if (on(s.choir)) for (const c of '024') this.tone(hz(c), t, one * 8, 0.045, { type: 'triangle', soft: 0.12 });
    if (on(s.drone)) for (const c of '04') this.tone(hz(c, -12), t, one * 9, 0.05, { type: 'sawtooth', soft: 0.1, dark: 600 });
    const n = note(s.tune); if (!n) return;
    let long = 1; const line = s.tune[bar % s.tune.length]; while (i + long < 16 && line[i + long] === '.' && long < 6) long++;
    const f = hz(n, s.key < 50 ? 24 : 12), d = one * long * 1.1;
    if (s.voice === 'synth') { this.tone(f, t, d * 0.7, 0.05, { type: 'square', dark: 2600 }); this.tone(f * 1.006, t, d * 0.7, 0.05, { type: 'sawtooth', dark: 2600 }); }
    else if (s.voice === 'pluck') this.tone(f, t, 0.8, 0.13, { type: 'triangle' });
    else if (s.voice === 'flute') { this.tone(f, t, d, 0.12, { soft: 0.05 }); this.tone(f * 2, t, d, 0.02, { soft: 0.05 }); }
    else if (s.voice === 'brass') this.tone(f / 2, t, d * 0.8, 0.1, { type: 'sawtooth', soft: 0.03, dark: 1500 });
    else { this.tone(f / 2, t, d, 0.09, { type: 'sawtooth', soft: 0.05, dark: 950 }); this.tone(f / 2 * 1.004, t, d, 0.09, { type: 'triangle', soft: 0.05 }); }
  }
  tone(hz, t, long, loud, { type = 'sine', to = hz, soft = 0.006, dark = 0 } = {}) {
    const { ctx, sound } = this, o = ctx.createOscillator(), g = sound.gain(0);
    o.type = type; o.frequency.setValueAtTime(hz, t); if (to !== hz) o.frequency.exponentialRampToValueAtTime(to, t + long);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(loud, t + soft); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(long, soft + 0.03));
    (dark ? o.connect(sound.filter('lowpass', dark, 0.7)) : o).connect(g).connect(this.bus); o.start(t); o.stop(t + Math.max(long, soft + 0.03) + 0.02);
  }
  hiss(hz, t, long, loud, q) {
    const { ctx, sound } = this, s = ctx.createBufferSource(), g = sound.gain(0);
    s.buffer = sound.hiss; g.gain.setValueAtTime(loud * 1.6, t); g.gain.exponentialRampToValueAtTime(0.0001, t + long);
    s.connect(sound.filter('bandpass', hz, q)).connect(g).connect(this.bus); s.start(t, Math.random() * 1.5); s.stop(t + long + 0.02);
  }
}
