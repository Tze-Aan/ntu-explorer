// Keyboard, mouse and touch, turned into "which way to move" and "how the view turned".
import { PHONE } from './config.js';

const $ = (id) => document.getElementById(id);
const KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'run', ShiftRight: 'run', Space: 'jump', KeyF: 'swing', KeyQ: 'zip' };

export class Controls {
  constructor(canvas, onMap, onUse) {
    this.held = new Set(); this.dx = this.dy = 0; this.zoom = 0; this.stick = [0, 0]; this.lookedAt = -1e9;
    addEventListener('keydown', (e) => {
      if (document.querySelector('dialog[open]') || e.target.matches?.('input')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = KEYS[e.code];
      if (k) {
        if (k === 'jump' && e.target.matches?.('button')) return;   // let Space press a focused button
        this.held.add(k); e.preventDefault();
      } else if (e.code === 'KeyM' && !e.repeat) { onMap(); e.preventDefault(); }
      else if (e.code === 'KeyE' && !e.repeat) { onUse(); e.preventDefault(); }
    });
    addEventListener('keyup', (e) => this.held.delete(KEYS[e.code]));
    addEventListener('blur', () => this.held.clear());
    canvas.addEventListener('wheel', (e) => { this.zoom += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });

    // Touch: a thumb on the left half walks, a finger on the right half looks around, and two fingers zoom.
    const look = new Map(), stick = $('stick'), knob = stick.firstElementChild;
    let stickId = null, origin, began = 0, apart = 0;
    const letGo = () => { stickId = null; this.stick = [0, 0]; knob.style.transform = ''; stick.removeAttribute('style'); };
    const gap = () => { const [a, b] = look.values(); return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    canvas.addEventListener('pointerdown', (e) => {
      document.activeElement?.blur?.();
      canvas.setPointerCapture(e.pointerId);
      const touch = e.pointerType === 'touch', at = [e.clientX, e.clientY];
      if (touch) {
        this.showTouch();
        if (stickId === null && !look.size && at[0] < innerWidth / 2) {
          stickId = e.pointerId; origin = at; began = e.timeStamp;
          const inside = (v, room) => Math.max(8, Math.min(room - 132, v - 62));
          Object.assign(stick.style, { left: `${inside(at[0], innerWidth)}px`, top: `${inside(at[1], innerHeight)}px`, bottom: 'auto' });
          return;
        }
        // Two fingers put down together are a pinch, even if one of them landed on the walking side.
        if (stickId !== null && e.timeStamp - began < 200 && Math.hypot(...this.stick) < 0.25) { look.set(stickId, origin); letGo(); }
      }
      look.set(e.pointerId, at);
      if (look.size === 2) apart = gap();
    });
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId === stickId) {
        let x = (e.clientX - origin[0]) / 50, y = (e.clientY - origin[1]) / 50;
        const l = Math.max(1, Math.hypot(x, y)); x /= l; y /= l;
        this.stick = [x, -y]; knob.style.transform = `translate(${x * 40}px, ${y * 40}px)`;
      } else if (look.has(e.pointerId)) {
        const p = look.get(e.pointerId);
        look.set(e.pointerId, [e.clientX, e.clientY]);
        if (look.size > 1) { const now = gap(); this.zoom += (apart - now) / 28; apart = now; return; }
        this.look(e.clientX - p[0], e.clientY - p[1], e.pointerType === 'touch');
      }
    });
    const end = (e) => { look.delete(e.pointerId); if (look.size === 2) apart = gap(); if (e.pointerId === stickId) letGo(); };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
    addEventListener('blur', () => { look.clear(); letGo(); });
    $('run').onclick = () => $('run').setAttribute('aria-pressed', this.runOn = !this.runOn);
    for (const k of ['swing', 'zip', 'jump']) {      // held down with a thumb, which can also slide to turn the view
      let from = null;
      $(k).onpointerdown = (e) => { $(k).setPointerCapture(e.pointerId); this.held.add(k); from = [e.clientX, e.clientY, false]; e.preventDefault(); };
      $(k).onpointermove = (e) => {
        if (!from) return;
        const dx = e.clientX - from[0], dy = e.clientY - from[1];
        if (!from[2] && Math.hypot(dx, dy) < 14) return;                 // a thumb is never perfectly still
        if (from[2]) this.look(dx, dy, true);
        from = [e.clientX, e.clientY, true];
      };
      $(k).onlostpointercapture = $(k).onpointerup = $(k).onpointercancel = () => { from = null; this.held.delete(k); };
      $(k).oncontextmenu = (e) => e.preventDefault();
    }
    // Safari zooms the whole page on a pinch or a double tap, whatever the page asks for.
    for (const name of ['gesturestart', 'dblclick']) document.addEventListener(name, (e) => e.preventDefault(), { passive: false });
    if (PHONE) this.showTouch();
  }
  look(dx, dy, touch) {
    const k = touch ? 1.5 : 1;               // a phone is small, so a short swipe turns further
    this.dx += dx * k; this.dy += dy * k; this.lookedAt = performance.now();
  }
  showTouch() { document.body.classList.add('touch'); for (const k of ['stick', 'run', 'swing', 'zip', 'jump']) $(k).hidden = false; }
  // x is right, y is forward, both from -1 to 1
  get move() {
    const h = (k) => (this.held.has(k) ? 1 : 0);
    return [h('right') - h('left') + this.stick[0], h('up') - h('down') + this.stick[1]];
  }
  get run() { return this.held.has('run') || !!this.runOn; }
  get jump() { return this.held.has('jump'); }
  get swing() { return this.held.has('swing'); }
  get zip() { return this.held.has('zip'); }
  takeLook() { const r = [this.dx, this.dy, this.zoom]; this.dx = this.dy = this.zoom = 0; return r; }
}
