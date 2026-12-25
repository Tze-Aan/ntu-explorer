// Singapore time, term dates and opening hours.

// NTU's academic calendars for 2026-27 and 2027-28, first to last teaching day. Recess weeks are left out.
// The one for 2027-28 is NTU's early version, to be confirmed in February 2027.
const TERMS = [['2026-08-10', '2026-09-25'], ['2026-10-05', '2026-11-13'], ['2027-01-11', '2027-02-26'], ['2027-03-08', '2027-04-16'],
  ['2027-08-09', '2027-09-24'], ['2027-10-04', '2027-11-12'], ['2028-01-10', '2028-02-25'], ['2028-03-06', '2028-04-14']];
// The library and the shops count these days as vacation.
const VACATION = [['2026-12-04', '2027-01-09'], ['2027-05-08', '2027-08-01'], ['2027-12-03', '2028-01-08'], ['2028-05-06', '2028-07-30']];
const HOLIDAYS = ['2026-12-25', '2027-01-01', '2027-02-06', '2027-02-07', '2027-02-08', '2027-03-10', '2027-03-26', '2027-05-01', '2027-05-17', '2027-05-20', '2027-08-09', '2027-10-28', '2027-12-25',
  '2028-01-01', '2028-01-26', '2028-01-27', '2028-02-27', '2028-02-28', '2028-04-14', '2028-05-01', '2028-05-05', '2028-05-09'];
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DAY = 86400000;

// Now in Singapore, whatever the clock of the phone says. day: 0 is Monday. mins: minutes since midnight.
export function singapore(ms = Date.now()) {
  const d = new Date(ms + 8 * 3600000);
  return { ms, date: d.toISOString().slice(0, 10), day: (d.getUTCDay() + 6) % 7, mins: d.getUTCHours() * 60 + d.getUTCMinutes() };
}
const within = (list, date) => list.some(([a, b]) => date >= a && date <= b);
export const teaching = (date) => within(TERMS, date) && !HOLIDAYS.includes(date);
// The day lessons start again. Undefined once the calendar above has run out.
export const nextTerm = (date) => TERMS.find(([a]) => a > date)?.[0];
export const niceDate = (date) => new Date(`${date}T00:00Z`).toLocaleDateString('en-SG', { day: 'numeric', month: 'long', timeZone: 'UTC' });

export function clock(mins) {
  const h = Math.floor(mins / 60) % 24, m = mins % 60;
  return `${h % 12 || 12}${m ? `.${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`;
}

// The opening times on a day, as [from, to] in minutes. Null means NTU's directory does not say.
function openings(hours, t) {
  if (hours.closed && t.date >= hours.closed[0] && t.date <= hours.closed[1]) return [];
  if (hours.dates?.[t.date]) return hours.dates[t.date];
  const week = (hours.vacation && within(VACATION, t.date) && hours.vacation) || hours.term;
  return week[HOLIDAYS.includes(t.date) ? 3 : t.day < 5 ? 0 : t.day - 4] ?? null;
}
// Is it open now, and what to tell people about it. open is null when that is not known.
export function status(hours, t = singapore()) {
  if (!hours) return { open: null, text: 'Hours not known' };
  const today = openings(hours, t);
  if (!today) return { open: null, text: HOLIDAYS.includes(t.date) ? 'Hours not known on public holidays' : 'Hours not known today' };
  const on = today.find(([a, b]) => t.mins >= a && t.mins < b);
  if (on) return { open: true, text: on[1] - on[0] === 1440 ? 'Open 24 hours' : `Open until ${on[1] === 1440 ? 'midnight' : clock(on[1])}` };
  const later = today.find(([a]) => a > t.mins);
  if (later) return { open: false, text: `Opens at ${clock(later[0])}` };
  for (let i = 1; i < 8; i++) {
    const d = singapore(t.ms + i * DAY), first = openings(hours, d);
    if (!first) break;
    if (first.length) return { open: false, text: `Closed, opens ${i === 1 ? 'tomorrow' : DAYS[d.day]} at ${clock(first[0][0])}` };
  }
  return { open: false, text: hours.closed && t.date <= hours.closed[1] ? `Closed until after ${niceDate(hours.closed[1])}` : 'Closed' };
}
// Today's hours in words, for the person behind the counter to say.
export function today(hours, t = singapore()) {
  const list = hours && openings(hours, t);
  if (!list) return null;
  return list.length ? list.map(([a, b]) => (b - a === 1440 ? '24 hours' : `${clock(a)} to ${b === 1440 ? 'midnight' : clock(b)}`)).join(' and ') : 'closed';
}
