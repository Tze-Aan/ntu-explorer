// What the player can change under Settings. Remembered on this device.
export const SHIRTS = {            // the colours the NUT shirt comes in: [cloth, letters]
  Navy: ['#14285c', '#ffffff'], Black: ['#1c1c1e', '#ffffff'], Maroon: ['#6d1024', '#ffffff'],
  Pink: ['#e8769a', '#ffffff'], 'Light blue': ['#86b8ee', '#ffffff'], Grey: ['#5d6880', '#ffffff'],
  Green: ['#14532d', '#ffffff'], Purple: ['#4c1470', '#ffffff'], White: ['#f7f7f5', '#141414'],
};
export const settings = { turn: 1, follow: true, sound: true, help: true, seat: true, film: false, shirt: 'Navy' };
try { Object.assign(settings, JSON.parse(localStorage.getItem('explorer-settings') ?? '{}')); } catch { /* private mode */ }
if (new URLSearchParams(location.search).has('film')) settings.film = true;
if (!SHIRTS[settings.shirt]) settings.shirt = 'Navy';
if (!(settings.turn >= 0.4 && settings.turn <= 2.5)) settings.turn = 1;

const listeners = [];
export const onChange = (f) => listeners.push(f);
export function change(what) {
  Object.assign(settings, what);
  try { localStorage.setItem('explorer-settings', JSON.stringify(settings)); } catch { /* private mode */ }
  for (const f of listeners) f(settings);
}
