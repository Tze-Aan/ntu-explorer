// Keyboard, mouse and touch, turned into "which way to move" and "how the view turned".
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

    const look = new Map(); let stickId = null, origin;
    canvas.addEventListener('pointerdown', (e) => {
      document.activeElement?.blur?.();
      canvas.setPointerCapture(e.pointerId);
      if (e.pointerType === 'touch') {
        this.showTouch();
        if (stickId === null && e.clientX < innerWidth / 2) {
          stickId = e.pointerId; origin = [e.clientX, e.clientY];
          Object.assign($('stick').style, { left: `${Math.max(8, e.clientX - 62)}px`, top: `${e.clientY - 62}px`, bottom: 'auto' });
          return;
        }
      }
      look.set(e.pointerId, [e.clientX, e.clientY]);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId === stickId) {
        let x = (e.clientX - origin[0]) / 50, y = (e.clientY - origin[1]) / 50;
        const l = Math.max(1, Math.hypot(x, y)); x /= l; y /= l;
        this.stick = [x, -y]; $('stick').firstChild.style.transform = `translate(${x * 40}px, ${y * 40}px)`;
      } else if (look.has(e.pointerId)) {
        const p = look.get(e.pointerId);
        this.dx += e.clientX - p[0]; this.dy += e.clientY - p[1]; this.lookedAt = performance.now();
        look.set(e.pointerId, [e.clientX, e.clientY]);
      }
    });
    const end = (e) => {
      look.delete(e.pointerId);
      if (e.pointerId === stickId) { stickId = null; this.stick = [0, 0]; $('stick').firstChild.style.transform = ''; }
    };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
    $('run').onclick = () => $('run').setAttribute('aria-pressed', this.runOn = !this.runOn);
    for (const k of ['swing', 'zip']) {              // held down with a thumb
      $(k).onpointerdown = (e) => { $(k).setPointerCapture(e.pointerId); this.held.add(k); e.preventDefault(); };
      $(k).onpointerup = $(k).onpointercancel = () => this.held.delete(k);
      $(k).oncontextmenu = (e) => e.preventDefault();
    }
    if (matchMedia('(pointer: coarse)').matches) this.showTouch();
  }
  showTouch() { for (const k of ['stick', 'run', 'swing', 'zip']) $(k).hidden = false; }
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
