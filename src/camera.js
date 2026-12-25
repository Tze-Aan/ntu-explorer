// The camera. It follows behind the player by itself and eases into every change, so nothing snaps.
// Dragging always wins: the camera then waits a moment before it drifts back behind the player.
import { settings } from './settings.js';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);       // the same feel at 30 and at 60 pictures a second

export class Follow {
  constructor(camera, campus, skyline, player, view) {
    Object.assign(this, { camera, campus, skyline, player, view });
    this.spin = 0; this.idle = 9; this.todo = [0, 0]; this.show = 0; this.home = null; this.lift = 0.45; this.back = view.far; this.snap = true;
    this.high = 0; this.rising = false; this.lag = 9;      // how high up the player is (0 to 1) and whether they are shooting up
  }
  // Turn round to see the player's face for a while, for example on arrival.
  // Afterwards it goes back to where it was, and until then the stick still works as if it were there.
  // card: there is a card over the lower half of the screen, so keep the player in the upper half.
  faceFront(seconds, card = false) { if (!still) { this.card = card; this.show = seconds; this.home = this.player.heading; } }
  // Call after the player jumps to another place, so the camera does not fly across campus.
  cut() { this.snap = true; this.view.dist = 1; this.spin = 0; }

  // eyes: on a bus, where the player's eyes are if the view is from the seat, as [x, y, height].
  // way: 'foot', 'air', 'roof' or 'bus'. moving: how hard the player is moving, 0 to 1. guided: walking by itself.
  update(dt, way, moving, guided, speed, [dx, dy, dz], wide, eyes = null) {
    const { view, player: p } = this;
    // Dragging, slightly smoothed, because a finger moves in little steps.
    this.todo[0] += dx * 0.0052 * settings.turn; this.todo[1] += dy * 0.004 * settings.turn;
    const k = ease(28, dt), yaw = this.todo[0] * k, pitch = this.todo[1] * k;
    this.todo[0] -= yaw; this.todo[1] -= pitch;
    view.yaw += yaw; view.pitch = Math.max(-0.12, Math.min(1.15, view.pitch + pitch));
    view.far = Math.max(2.6, Math.min(16, view.far * 1.12 ** dz));
    if (dx || dy) { this.idle = 0; this.show = 0; this.home = null; } else this.idle += dt;

    // Turn by itself. How fast depends on how far there is to go, and the turning speed itself eases in and out.
    const wait = way === 'air' ? 0.6 : 1, gentle = Math.max(0, Math.min(1, this.idle - wait));
    let turn = 0;
    if (this.show > 0) {
      this.show = moving || way !== 'foot' ? 0 : this.show - dt; turn = Math.max(-2.6, Math.min(2.6, wrap(this.home + 2.75 - view.yaw) * 2.6));
    } else if (this.home !== null) {
      const off = wrap(this.home - view.yaw); turn = Math.max(-3.2, Math.min(3.2, off * 3.2));
      if (Math.abs(off) < 0.06) this.home = null;
    } else if (settings.follow || guided) {
      const off = wrap(p.heading - view.yaw), away = Math.abs(off);
      if (way === 'bus') turn = off * 1.5;
      else if (way === 'air' && this.high > 0.6 && speed < 6) turn = 0.3;          // drift round slowly to show the view
      else if (way === 'air') turn = Math.max(-1.5, Math.min(1.5, off * 2));
      else if (guided) turn = Math.max(-2.2, Math.min(2.2, off * 2));
      // Walking towards the camera must not make it chase round in circles.
      else if (moving) turn = Math.max(-1.35, Math.min(1.35, off * 1.7)) * moving * Math.max(0, Math.min(1, (2.75 - away) / 0.6));
      turn *= gentle;
      if (moving || way === 'air' || way === 'bus') view.pitch += ((way === 'foot' ? 0.2 : way === 'bus' ? 0.3 : this.rising ? 0.1 : 0.24 + this.high * 0.2) - view.pitch) * ease(0.9, dt) * gentle;
    }
    this.spin += (turn - this.spin) * ease(this.idle < 0.05 ? 40 : 7, dt);
    view.yaw += this.spin * dt;

    // How far back. Walls push the camera in quickly, and it moves out again slowly.
    const far = this.show > 0 ? (this.card ? 4 : 3.4) : way === 'foot' ? view.far : way === 'roof' ? view.far * 1.2 : way === 'bus' ? Math.max(14, view.far) : Math.max(7.5, view.far * 1.45) + Math.min(2, speed * 0.07) + this.high * 5;
    this.back += (far - this.back) * ease(2.6, dt);
    const sx = -Math.sin(view.yaw), sy = -Math.cos(view.yaw), room = way === 'foot' ? this.roomOnFoot(sx, sy) : this.roomInAir(sx, sy);
    view.dist += (room - view.dist) * (this.snap || (way === 'foot' && this.ledge && room < view.dist) ? 1 : ease(room < view.dist ? 11 : 2.6, dt));
    // It trails a little behind the player's exact spot, which hides bumps against walls and corners.
    const near = this.snap || Math.hypot(p.x - this.x, p.y - this.y) > 12 ? 1 : ease(way === 'air' ? 13 : 24, dt);
    this.x = near === 1 ? p.x : this.x + (p.x - this.x) * near; this.y = near === 1 ? p.y : this.y + (p.y - this.y) * near;
    const flat = view.dist * Math.cos(view.pitch), feet = p.z + p.height * 0.6;

    let x = this.x + sx * flat, y = this.y + sy * flat;
    // Height: over the player's shoulder, under any ceiling, and above whatever is underneath.
    let h = feet + 1.6 + view.dist * Math.sin(view.pitch + (way === 'foot' ? 0 : 0.05));
    if (way === 'foot') {
      h = Math.min(h, this.campus.ceiling(x, y, p.floor + 1) - 0.4, this.campus.ceiling(p.x, p.y, p.floor) - 0.4);
      const under = this.campus.height(x, y, p.floor + 1.5);
      if (!this.ledge || under < p.floor + 1.2) h = Math.max(h, under + 0.45);        // but never up onto the floor above
    } else {
      const top = Math.max(...[[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]].map(([a, b]) => this.skyline.top(x + a, y + b)));
      if (top < p.z + 4) h = Math.max(h, top + 0.6);
    }
    // The camera follows ups and downs a little late. That is what makes a swing look like a swing.
    const above = h - p.z;
    this.lift = this.snap ? above : this.lift + (above - this.lift) * ease(9, dt);
    // On the way up the camera falls behind and looks up, then sweeps over the top.
    this.lag += ((way !== 'air' ? 16 : this.rising ? 3.6 : 9) - this.lag) * ease(this.rising ? 8 : 1.8, dt);
    this.base = this.snap ? p.z : this.base + (p.z - this.base) * ease(this.lag, dt);
    this.eye = this.snap ? feet : this.eye + (feet - this.eye) * ease(this.rising ? 24 : way === 'air' ? 11 : 16, dt);
    this.snap = false;
    // Never inside a wall, not even for a moment: come closer at once until the view is free.
    let z = this.base + this.lift, free = 1;
    const blocked = (k) => [0, 0.35, -0.35].some((s) => this.skyline.solid(this.x + sx * flat * k + sy * s, this.y + sy * flat * k - sx * s, z));
    while (free > 0.1 && blocked(free)) free -= 0.08;
    if (free <= 0.1) z = Math.max(z, this.skyline.top(x, y) + 0.6);           // shooting up from a roof: look over its edge instead
    else if (free < 1) { x = this.x + sx * flat * free; y = this.y + sy * flat * free; view.dist *= free; }
    this.camera.position.set(x, z, -y);
    this.down = (this.down ?? 0) + ((this.show > 0 && this.card ? 1.25 : 0) - (this.down ?? 0)) * ease(3, dt);
    const ahead = 1.5 * Math.min(1, view.dist / 3);
    this.camera.lookAt(this.x - sx * ahead, this.eye + 1.5 - this.down, -(this.y - sy * ahead));
    this.seated = eyes || this.seated > 0.01 ? (this.seated ?? 0) + ((eyes ? 1 : 0) - (this.seated ?? 0)) * (still ? 1 : ease(6, dt)) : 0;
    if (eyes) {                                  // look out from the seat
      const [ex, ey, ez] = eyes, c = this.camera.position, k = this.seated > 0.97 ? 1 : this.seated, tilt = Math.sin(0.3 - view.pitch) * 4;
      c.set(c.x + (ex - c.x) * k, c.y + (ez - c.y) * k, c.z + (-ey - c.z) * k);
      this.camera.lookAt(c.x - sx * 4, c.y + tilt * k - (1 - k) * 2, c.z + sy * 4);
    }

    const fov = still || way !== 'air' ? wide : wide + Math.max(this.high * 8, Math.min(9, (speed - 10) * 0.7));
    if (Math.abs(this.camera.fov - fov) > 0.02) { this.camera.fov += (fov - this.camera.fov) * ease(2.2, dt); this.camera.updateProjectionMatrix(); }
  }
  roomOnFoot(sx, sy) {
    const { player: p, back } = this, flat = back * Math.cos(this.view.pitch);
    let clear = this.campus.clearDistance(p.x, p.y, p.floor, sx, sy, flat + 0.4), was = p.floor, least = 0.7; this.ledge = false;
    // On a floor dug into the hill, the earth at its edge is a wall too.
    for (let d = 0.2; d < clear; d += 0.3) { const g = this.campus.height(p.x + sx * d, p.y + sy * d, was + 1.5); if (g - was > 1.2) { clear = d; least = 0.2; this.ledge = true; break; } was = g; }
    return Math.min(back, Math.max(least, clear - 0.4) / Math.max(0.2, Math.cos(this.view.pitch)));
  }
  roomInAir(sx, sy) {
    const { player: p, skyline: s, back } = this, cos = Math.cos(this.view.pitch), rise = Math.sin(this.view.pitch + 0.05);
    const covered = (s.under(p.x, p.y, p.z)?.roof ?? Infinity) < Infinity;
    for (let d = 1; d < back; d += 0.4) {
      const x = p.x + sx * cos * d, y = p.y + sy * cos * d, z = p.z + 1.6 + rise * d, t = Math.max(s.top(x + sy * 0.6, y - sx * 0.6), s.top(x - sy * 0.6, y + sx * 0.6), s.top(x, y));
      if (covered ? s.inside(x, y, p.z) || z > this.campus.height(x, y, p.z) + 3 : t > z + 0.3 && t > p.z + 1.5 && (s.inside(x, y, z - 1) || z > this.campus.ceiling(x, y, p.z) - 0.4)) return Math.max(1, d - 0.4);
    }
    return back;
  }
}
