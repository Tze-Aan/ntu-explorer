// What surfaces look like up close: weathered concrete, windows that reflect the sky, leaves, grass and the sky itself.
// Everything is worked out by the graphics chip from one small noise picture, so there is nothing to download.
import * as THREE from '../vendor/three.module.min.js';
import { PHONE } from './config.js';

export const SUN = new THREE.Vector3(170, 235, 165).normalize();        // where the sun stands: x is east, z is south
export const HAZE = '#cfe2ee';                                          // the colour everything fades to far away

// How bright light turns into colour on the screen. Very bright things ease towards white instead of burning out;
// everything else keeps its own colour.
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',
  `vec3 CustomToneMapping( vec3 color ) {
    float peak = max(color.r, max(color.g, color.b)), knee = 0.62;
    if (peak < knee) return color;
    float room = 1.0 - knee, to = 1.0 - room * room / (peak + room - knee);
    return mix(color * to / peak, vec3(to), 1.0 - 1.0 / (0.18 * (peak - to) + 1.0));
  }`);
export const TONE = THREE.CustomToneMapping;
// The same sum for one colour. Fog is mixed in after this step, so it needs a colour that has already been through it.
export function toned(hex) {
  const c = new THREE.Color(hex), knee = 0.62, room = 1 - knee, peak = Math.max(c.r, c.g, c.b);
  if (peak < knee) return c;
  const to = 1 - (room * room) / (peak + room - knee);
  return c.multiplyScalar(to / peak).lerp(new THREE.Color(to, to, to), 1 - 1 / (0.18 * (peak - to) + 1));
}

const vec = (hex) => { const c = new THREE.Color(hex); return `vec3(${[c.r, c.g, c.b].map((v) => v.toFixed(4)).join(', ')})`; };

// Red: soft clouds of light and dark. Green: fine grain. Blue: leaf-sized dabs. It repeats without a seam.
function grainTexture() {
  const N = 256, data = new Uint8Array(N * N * 4);
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const layer = (cells) => {
    const g = Float32Array.from({ length: cells * cells }, random), out = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = (x / N) * cells, v = (y / N) * cells, i = Math.floor(u), j = Math.floor(v);
      const a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), i1 = (i + 1) % cells, j1 = (j + 1) % cells;
      out[y * N + x] = (g[j * cells + i] * (1 - s) + g[j * cells + i1] * s) * (1 - t) + (g[j1 * cells + i] * (1 - s) + g[j1 * cells + i1] * s) * t;
    }
    return out;
  };
  const [a, b, c, d, e, f] = [4, 8, 16, 32, 64, 128].map(layer);
  for (let i = 0; i < N * N; i++) {
    data[i * 4] = 255 * (a[i] * 0.42 + b[i] * 0.27 + c[i] * 0.17 + d[i] * 0.09 + e[i] * 0.05);
    data[i * 4 + 1] = 255 * (e[i] * 0.35 + f[i] * 0.4 + random() * 0.25);
    data[i * 4 + 2] = 255 * Math.max(0, Math.min(1, (d[i] * 0.4 + e[i] * 0.6 - 0.5) * 1.7 + 0.5));
    data[i * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(data, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
const shared = { grain: { value: grainTexture() }, clock: { value: 0 }, seeThrough: { value: 0 }, near: { value: 2.4 }, sunWay: { value: SUN } };
export const seeThrough = (metres) => { shared.seeThrough.value = metres; };       // see "leaf" below
// People, name boards and speech bubbles closer to the camera than this fade out, so they never fill the screen.
export const nearest = (metres) => { shared.near.value = metres; };
export function fadeNear(material, times = 1) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.near = shared.near;
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying float vAway;\nvoid main() {').replace('#include <fog_vertex>', '#include <fog_vertex>\nvAway = -mvPosition.z;');
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `varying float vAway; uniform float near;
      void main() {
        float dots = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
        if (smoothstep(near * ${(times * 0.65).toFixed(2)}, near * ${times.toFixed(2)}, vAway) <= dots * 0.98) discard;`);
  };
  material.customProgramCacheKey = () => `near${times}`;
  return material;
}
export const tick = (seconds) => { shared.clock.value = seconds; };

// The sky, seen in one direction. Windows and water use it for their reflections.
const SKY = `
  vec3 skyIn(vec3 d) {
    vec3 c = mix(${vec(HAZE)}, ${vec('#86bfe8')}, smoothstep(0.0, 0.3, d.y));
    return mix(c, ${vec('#2f7fc9')}, smoothstep(0.22, 0.95, d.y));
  }`;

// Extra steps for each kind of surface. "tone" is the colour before light falls on it.
const KINDS = {
  // Concrete and paint: patches, rain streaks, and dirt near the ground. The dark blue parts of a wall picture are glass.
  wall: `
    vec3 up = inverseTransformDirection(normalize(vNormal), viewMatrix);
    float side = 1.0 - smoothstep(0.6, 0.8, abs(up.y));
    float along = abs(up.x) > abs(up.z) ? place.z : place.x;
    vec2 at = mix(place.xz, vec2(along, place.y), step(0.5, side));
    float patchy = texture2D(grain, at * 0.021).r, streak = texture2D(grain, vec2(along * 0.11, place.y * 0.008)).r, fine = ${PHONE ? '0.5' : 'texture2D(grain, at * 0.35).g'};
    float dirt = (patchy - 0.5) * 0.34 + (streak - 0.5) * 0.42 * side + (fine - 0.5) * 0.12;
    #ifdef USE_MAP
      glass = smoothstep(0.3, 0.42, 1.0 - sampledDiffuseColor.r / (sampledDiffuseColor.b + 0.004)) * side;
    #endif
    tone *= 1.0 + dirt * (1.0 - glass);
    #ifdef RISE
      tone *= mix(vec3(0.66, 0.64, 0.6), vec3(1.0), smoothstep(-0.4, 2.6 + patchy * 2.0, rise));
    #endif`,
  // Small things: just a little unevenness.
  thing: 'tone *= 0.9 + 0.2 * texture2D(grain, (place.xz + place.y * vec2(0.7, 0.4)) * 0.09).r;',
  // Lawns: patches of lush and dry grass, so no two spots look alike.
  grass: `
    float wide = texture2D(grain, place.xz * 0.0045).r, mid = texture2D(grain, place.xz * 0.031).r, close = texture2D(grain, place.xz * 0.55).g;
    tone *= vec3(0.86, 0.94, 0.9) * (0.66 + 0.68 * mid);
    tone = mix(tone, tone * vec3(1.2, 1.0, 0.78), smoothstep(0.42, 0.75, wide));
    tone *= mix(1.0, 0.55 + 0.9 * close, smoothstep(60.0, 8.0, vViewPosition.z));`,
  // Tarmac and paving: worn patches and stains.
  paving: `
    float worn = texture2D(grain, place.xz * 0.017).r, spot = ${PHONE ? 'worn' : 'texture2D(grain, place.xz * 0.13).r'}, grit = texture2D(grain, place.xz * 0.9).g;
    tone *= 0.72 + 0.34 * worn + 0.22 * spot;
    tone *= mix(1.0, 0.82 + 0.36 * grit, smoothstep(40.0, 5.0, vViewPosition.z));`,
  water: `
    vec2 drift = vec2(clock * 0.012, clock * 0.007);
    float ripple = texture2D(grain, place.xz * 0.06 + drift).r - texture2D(grain, place.xz * 0.083 - drift).r;
    glass = 0.85; wobble = vec3(ripple * 0.35, 0.0, ripple * 0.25);`,
  // Leaves: clumps of light and dark, and a ragged outline. Those between the camera and the player fade out.
  leaf: `
    float dots = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
    if (smoothstep(seeThrough * 0.9, seeThrough * 1.3, vViewPosition.z) <= dots * 0.98) discard;
    vec3 out3 = normalize(vNormal), flat3 = abs(inverseTransformDirection(out3, viewMatrix));
    vec2 q = flat3.y > 0.62 ? place.xz : flat3.x > flat3.z ? place.zy : place.xy;
    vec4 leafy = texture2D(grain, q * 0.085), clump = texture2D(grain, q * 0.023);
    float small = mix(0.5, texture2D(grain, q * 0.29).b, smoothstep(45.0, 12.0, vViewPosition.z)), dab = leafy.b * 0.55 + small * 0.45;
    float edge = abs(dot(out3, normalize(vViewPosition)));
    if (edge < dab * 0.56 - 0.06) discard;
    tone *= 0.5 + 0.62 * dab + 0.6 * (clump.r - 0.35);
    tone = mix(tone, tone * vec3(1.25, 1.12, 0.6), clump.g * 0.35);
    bend = (vec3(leafy.r, dab, leafy.g) - 0.5) * 1.1;`,
  bark: `
    float dots = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
    if (smoothstep(seeThrough * 0.9, seeThrough * 1.3, vViewPosition.z) <= dots * 0.98) discard;
    tone *= 0.55 + 0.9 * texture2D(grain, vec2((place.x + place.z) * 0.6, place.y * 0.06)).r;`,
};

// Gives a material one of the looks above.
export function dress(material, kind, rise = false) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `varying vec3 place;\n${rise ? 'attribute float rise; varying float vRise;' : ''}\nvoid main() {`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 spot = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          spot = instanceMatrix * spot;
        #endif
        place = (modelMatrix * spot).xyz;
        ${rise ? 'vRise = rise;' : ''}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${rise ? '#define RISE\nvarying float vRise;\n#define rise vRise' : ''}
        varying vec3 place; uniform sampler2D grain; uniform float clock, seeThrough; uniform vec3 sunWay;
        ${SKY}
        void main() {
          float glass = 0.0; vec3 bend = vec3(0.0), wobble = vec3(0.0);`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 tone = diffuseColor.rgb; ${KINDS[kind]}
        diffuseColor.rgb = tone; }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + bend);')
      .replace('#include <opaque_fragment>', `${kind === 'wall' || kind === 'water' ? `
        if (glass > 0.01) {
          vec3 face = normalize(inverseTransformDirection(normal, viewMatrix) + wobble), look = normalize(place - cameraPosition), back = reflect(look, face);
          float skim = pow(1.0 - abs(dot(look, face)), 4.0);
          vec3 seen = back.y > 0.0 ? skyIn(back) : ${vec('#6f7d6a')};
          // The trees and buildings opposite, as a dark uneven line along the horizon.
          float line = 0.03 + 0.16 * texture2D(grain, vec2(atan(back.x, back.z) * 0.6, 0.3)).r;
          seen = mix(${vec('#5d7058')}, seen, smoothstep(line - 0.02, line + 0.03, back.y));
          seen += vec3(1.0, 0.86, 0.62) * pow(max(0.0, dot(back, sunWay)), 380.0) * 5.0;
          outgoingLight = mix(outgoingLight, seen, glass * (${kind === 'water' ? '0.35 + 0.55' : '0.2 + 0.7'} * skim));
        }` : ''}
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `${kind}${rise}`;
  return material;
}

// The sky dome: a deep blue overhead, haze at the horizon, a sun, and clouds that drift slowly.
export function skyDome() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: shared,
    vertexShader: 'varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }',
    fragmentShader: `varying vec3 way; uniform sampler2D grain; uniform float clock; uniform vec3 sunWay; ${SKY}
      float puff(vec2 p) { return texture2D(grain, p).r * 0.62 + texture2D(grain, p * 2.7 + 0.31).r * 0.27 + texture2D(grain, p * 7.3 + 0.17).r * 0.11; }
      void main() {
        vec3 d = normalize(way), c = skyIn(d);
        float glow = max(0.0, dot(d, sunWay));
        c += vec3(1.0, 0.82, 0.55) * (pow(glow, 6.0) * 0.12 + pow(glow, 60.0) * 0.22 + smoothstep(0.9993, 0.9997, glow) * 3.0);
        if (d.y > 0.015) {
          vec2 p = d.xz / (d.y + 0.16) * 0.085 + vec2(clock * 0.0004, 0.11);
          float thick = puff(p), body = smoothstep(0.5, 0.66, thick);
          float lit = clamp(0.5 + (thick - puff(p + normalize(sunWay.xz) * 0.012)) * 7.0, 0.0, 1.0);
          vec3 cloud = mix(${vec('#b4c3d3')}, ${vec('#ffffff')}, 0.35 + 0.65 * lit);
          c = mix(c, mix(${vec(HAZE)}, cloud, smoothstep(0.02, 0.22, d.y)), body * smoothstep(0.015, 0.12, d.y) * 0.95);
        }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  m.renderOrder = -30; m.frustumCulled = false;
  return m;
}

// Softer shadow edges where there is power to spare.
export const SHADOWS = PHONE ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
