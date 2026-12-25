// "My classes": your timetable, and the way to the next class.
import { Timetable } from './guide.js';
import { DAYS, clock, singapore, niceDate, nextTerm } from './time.js';
import { metres } from './ui.js';
import { REAL_WALK_SPEED } from './config.js';

const $ = (id) => document.getElementById(id);
const EXAMPLE = [['CC0006', 'LHS-TR+24', 0, 630, 120], ['MH1810', 'LT19A', 1, 570, 60], ['MS1008', 'TR+33', 2, 810, 60], ['CC0001', 'LHN-TR+15', 3, 870, 120], ['PH1011', 'LT25', 4, 690, 60]];
const label = (c) => (c.code ? `${c.code} at ${c.venue}` : c.venue);
const within = (mins) => (mins < 60 ? `${mins} min${mins === 1 ? '' : 's'}` : `${Math.floor(mins / 60)} h${mins % 60 ? ` ${mins % 60} min` : ''}`);

export class Classes {
  constructor(guide, on) {
    this.guide = guide; this.on = on; this.table = new Timetable(); this.box = $('classes');
    $('classes-open').onclick = () => this.show();
    $('classes-close').onclick = () => this.box.close();
    this.box.onclick = (e) => { if (e.target === this.box) this.box.close(); };
    $('class-day').append(...DAYS.map((d, i) => new Option(d, i)));
    $('rooms').append(...guide.rooms.map((r) => new Option(r)));
    $('class-venue').oninput = () => this.check(false);
    $('class-venue').onblur = () => $('class-venue').value && this.check(true);
    $('class-form').onsubmit = (e) => { e.preventDefault(); this.add(); };
    $('class-example').onclick = () => { for (const [code, venue, day, start, mins] of EXAMPLE) this.table.list.push({ code, venue, day, start, mins, example: true }); this.table.save(); this.draw(); };
    $('class-clear').onclick = () => { this.table.list = this.table.list.filter((c) => !c.example); this.table.save(); this.draw(); };
  }
  show() { $('class-day').value = Math.min(4, singapore().day); $('class-error').textContent = $('class-found').textContent = ''; this.draw(); this.box.showModal(); this.box.scrollTop = 0; }
  // Shows where a venue is while you type it.
  check(done) {
    const text = $('class-venue').value, v = this.guide.venue(text);
    $('class-found').textContent = v ? `${v.name === text.trim() ? '' : `${v.name}. `}${v.info}` : '';
    $('class-error').textContent = !v && done ? "We don't know this venue. Type it as on your timetable, such as LHS-TR+12, LT19A or NS4-05-79." : '';
    return v;
  }
  add() {
    const v = this.check(true), time = $('class-time').value.match(/^(\d\d):(\d\d)/);
    if (!v) { $('class-venue').focus(); return; }
    if (!time) { $('class-error').textContent = 'Pick the time your class starts.'; return; }
    const c = { code: $('class-code').value.trim().toUpperCase().slice(0, 12), venue: v.name, day: +$('class-day').value, start: +time[1] * 60 + +time[2], mins: +$('class-length').value };
    if (this.table.same(c)) { $('class-error').textContent = 'This class is in your list already.'; return; }
    this.table.add(c);
    $('class-code').value = $('class-venue').value = $('class-found').textContent = $('class-error').textContent = ''; document.activeElement?.blur?.();
    this.draw(); this.box.scrollTop = 0;
  }
  target(c) { const v = this.guide.venue(c.venue); return v && { ...v, name: label(c) === v.name ? v.name : `${c.code}, ${v.name}`, id: v.id }; }
  go(c) { this.box.close(); this.on.go(this.target(c)); }

  draw() {
    const { table } = this, next = table.next(), some = table.list.length > 0;
    $('class-next').hidden = !next; $('class-empty').hidden = some; $('class-clear').hidden = !table.list.some((c) => c.example);
    if (next) {
      const { c, wait, term } = next, target = this.target(c), start = nextTerm(singapore().date);
      $('class-next-name').textContent = label(c);
      $('class-next-when').textContent = `${DAYS[c.day]}, ${clock(c.start)} to ${clock(c.start + c.mins)}${!term ? '' : wait <= 0 ? '. It has started' : wait < 1440 ? `, in ${within(wait)}` : ''}`;
      const path = target && this.guide.campus.findPath(this.on.player(), target);
      let far = 0; path?.forEach((p, i) => { if (i) far += Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]); });
      const walk = Math.max(1, Math.ceil(far / REAL_WALK_SPEED / 60)), leave = c.start - walk - 5;
      $('class-next-walk').textContent = [
        path ? `From where you are in the game it is ${metres(far)}, about ${walk} min${walk > 1 ? 's' : ''} on foot in real life.` : '',
        path && term && wait > 0 && wait < 1440 && leave > 0 ? (wait > walk + 5 ? ` Leave by ${clock(leave)} to be 5 minutes early.` : ' Leave now.') : '',
        !term ? ` No lessons then${start ? `, term starts again on ${niceDate(start)}` : ''}, so practise the way.` : ''].join('').trim();
      $('class-go').onclick = () => this.go(c);
    }
    $('class-list').replaceChildren(...table.list.map((c) => {
      const li = document.createElement('li'), go = document.createElement('button'), s = document.createElement('span'), x = document.createElement('button');
      s.textContent = `${DAYS[c.day].slice(0, 3)} ${clock(c.start)}`; go.append(label(c), s);
      const other = table.clashes(c);          // allowed, because some classes only meet every other week
      if (other.length) { const w = document.createElement('small'); w.textContent = `Same time as ${other.map(label).join(' and ')}`; go.append(w); }
      go.onclick = () => this.go(c);
      x.textContent = '✕'; x.ariaLabel = `Remove ${label(c)}`; x.onclick = () => { table.remove(c); this.draw(); };
      li.append(go, x); return li;
    }));
  }
  // One line for the panel while nothing else is going on: only when a class is close.
  soon() {
    const n = this.table.next();
    return n && n.term && n.wait < 180 ? `${n.wait <= 0 ? 'Now' : `In ${within(n.wait)}`}: ${label(n.c)}. Tap My classes for the way.` : null;
  }
}
