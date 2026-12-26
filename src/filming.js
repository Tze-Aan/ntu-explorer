// Numbered pins on the spots that nobody has a photo of, so the game's version there is a guess.
// Off by default: Settings, or ?film at the end of the address. The list is in data/checked.json.
import * as THREE from '../vendor/three.module.min.js';
import { settings, onChange } from './settings.js';

export async function filmPins(scene, campus) {
  let group = null, busy = false;
  const show = async () => {
    if (settings.film && !group && !busy) {
      busy = true;
      try { const { film } = await (await fetch('data/checked.json')).json(); group = new THREE.Group(); film.forEach((f, i) => group.add(pin(f, i, campus))); scene.add(group); } catch { /* no connection: try again next time */ }
      busy = false;
    }
    if (group) group.visible = settings.film;
  };
  onChange(show); await show();
}

function pin(f, i, campus) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), font = '700 40px Overpass, Arial, sans-serif', text = `Film ${i + 1}: ${f.title}`;
  g.font = font; c.width = Math.ceil(g.measureText(text).width + 48); c.height = 72;
  g.font = font; g.fillStyle = '#c2255c'; g.beginPath(); g.roundRect(0, 0, c.width, 72, 16); g.fill(); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(text, 24, 39);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Sprite(new THREE.SpriteMaterial({ map, fog: false, depthTest: false, sizeAttenuation: false })), h = campus.height(f.x, f.y, f.h ?? undefined);
  board.scale.set((c.width / 72) * 0.05, 0.05, 1); board.position.set(f.x, h + 3.2, -f.y); board.renderOrder = 9;
  board.onBeforeRender = (_, __, camera) => { const d = camera.position.distanceTo(board.position); board.material.opacity = Math.min(1, Math.max(0, (260 - d) / 60)); };   // only the ones near you
  return board;
}
