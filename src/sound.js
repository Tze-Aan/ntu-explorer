// All the sounds: footsteps, wind, silk, the bus and birds. They are made up on the spot from hiss and plain
// tones, so there is nothing to download. Nothing plays before the first tap, because browsers do not allow it.
import { settings, onChange } from './settings.js';

const LOUD = 0.9;                          // the volume of everything together

export class Sound {
  constructor() {
    const wake = () => this.wake();
    for (const e of ['pointerup', 'keydown', 'touchend']) addEventListener(e, wake);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.ctx?.suspend(); else this.wake(); });
    onChange(() => { if (settings.sound) this.wake(); else this.ctx?.suspend(); });
    this.bird = 4; this.was = {};
  }
  wake() {
    if (!settings.sound || document.hidden) return;
    if (!this.ctx) {
      const Audio = window.AudioContext ?? window.webkitAudioContext;
      if (!Audio) return;
      this.build(new Audio());
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }
  get on() { return settings.sound && this.ctx?.state === 'running'; }

  build(ctx) {
    this.ctx = ctx;
    this.out = ctx.createGain(); this.out.gain.value = LOUD; this.out.connect(ctx.destination);
    this.hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = this.hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Two sounds that never stop, only get louder and softer: the wind, and the engine of the bus you ride in.
    const wind = ctx.createBufferSource(); wind.buffer = this.hiss; wind.loop = true;
    this.windTone = this.filter('bandpass', 400, 0.6); this.wind = this.gain(0); wind.connect(this.windTone).connect(this.wind).connect(this.out); wind.start();
    const motor = ctx.createOscillator(); motor.type = 'sawtooth'; motor.frequency.value = 48; this.motor = motor.frequency;
    this.engine = this.gain(0); motor.connect(this.filter('lowpass', 170, 0.8)).connect(this.engine).connect(this.out); motor.start();
  }
  gain(v) { const g = this.ctx.createGain(); g.gain.value = v; return g; }
  filter(type, hz, q) { const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.Q.value = q; return f; }
  // A puff of hiss that slides from one pitch to another.
  puff(from, to, seconds, loud, q = 1, attack = 0.005) {
    if (!this.on) return;
    const t = this.ctx.currentTime, s = this.ctx.createBufferSource(), f = this.filter('bandpass', from, q), g = this.gain(0);
    s.buffer = this.hiss; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + seconds);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(loud * 2.2, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    s.connect(f).connect(g).connect(this.out); s.start(t, Math.random() * 1.5); s.stop(t + seconds + 0.02);
  }
  // A clear tone that dies away, like a small bell. slide: the pitch it ends on.
  tone(hz, seconds, loud, after = 0, slide = hz, type = 'sine') {
    if (!this.on) return;
    const t = this.ctx.currentTime + after, o = this.ctx.createOscillator(), g = this.gain(0);
    o.type = type; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(slide, t + seconds);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(loud, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + seconds + 0.02);
  }

  step(hard) { const p = 0.85 + Math.random() * 0.3; this.puff(620 * p, 210 * p, 0.09, 0.16 + hard * 0.12, 0.9); }
  voice(hz) { const p = hz * (0.9 + Math.random() * 0.25); this.tone(p, 0.07, 0.05, 0, p * 1.12, 'triangle'); }      // a little babble while someone talks
  silk() { this.puff(900, 3800, 0.22, 0.22, 2.2, 0.03); this.tone(520, 0.16, 0.05, 0, 1150, 'triangle'); }
  launch() { this.puff(220, 2400, 0.75, 0.4, 0.8, 0.12); this.tone(120, 0.4, 0.12, 0, 420, 'triangle'); }
  thump(hard) { this.puff(260, 70, 0.2, 0.25 + hard * 0.35, 0.7); }
  bell() { this.tone(1318, 0.9, 0.14); this.tone(1046, 1.1, 0.14, 0.22); }
  doors() { this.puff(3200, 1100, 0.5, 0.12, 0.8, 0.06); }
  arrive() { [659, 784, 988, 1318].forEach((hz, i) => this.tone(hz, 0.7, 0.13, i * 0.11)); }
  chirp() { const hz = 2300 + Math.random() * 1500, n = 2 + Math.floor(Math.random() * 3), loud = 0.012 + Math.random() * 0.02; for (let i = 0; i < n; i++) this.tone(hz, 0.11, loud, i * 0.17, hz * (1.15 + Math.random() * 0.25)); }

  // Listens in on the game and plays what fits. Call once a frame.
  update(dt, player, swing, riding) {
    const { was } = this, mode = swing.aloft ? swing.mode : 'ground', beat = Math.floor(player.stride / Math.PI + 0.5);
    if (this.on) {
      const now = this.ctx.currentTime, v = swing.v, fast = swing.aloft && mode !== 'roof' ? Math.hypot(v.x, v.y, v.z) : 0;
      this.wind.gain.setTargetAtTime(0.012 + Math.min(0.26, (fast / 40) ** 2 * 0.36 + swing.high * 0.05), now, 0.18);
      this.windTone.frequency.setTargetAtTime(300 + fast * 22, now, 0.2);
      this.engine.gain.setTargetAtTime(riding ? 0.16 : 0, now, 0.3);
      if (riding) this.motor.setTargetAtTime(44 + riding.v * 3.2, now, 0.25);
      if (beat !== was.beat && !riding && (mode === 'ground' || mode === 'roof') && !player.height && player.effort > 0.12) this.step(player.effort);
      if (mode !== was.mode) {
        if (mode === 'swing' || mode === 'zip') this.silk();
        else if (mode === 'launch') this.launch();
        else if ((mode === 'ground' || mode === 'roof') && was.mode && was.mode !== 'ground' && was.mode !== 'roof') this.thump(Math.min(1, (was.fast ?? 0) / 30));
      }
      const open = !!riding && riding.doors > 0.5;
      if (riding && was.riding === riding && open !== was.open) this.doors();
      was.open = open; was.fast = fast;
      this.bird -= dt; if (this.bird < 0) { this.bird = 3 + Math.random() * 9; if (swing.high < 0.4 && !riding) this.chirp(); }
    }
    was.beat = beat; was.mode = mode; was.riding = riding;
  }
}
