// What you can see is solid. This keeps every wall, slab and ceiling of the finished 3D scene in a
// grid, so that nobody can walk or fly through one, however the buildings change. The rougher shapes
// in campus.js and skyline.js decide where you stand; this has the last word on where you can go.
import * as THREE from '../vendor/three.module.min.js';

const CELL = 4;                             // metres
const REACH = 0.3;                          // how far the body stays away from what it runs into

export class Solid {
  constructor(scene, campus) {
    this.campus = campus;
    this.nx = Math.ceil((campus.east - campus.west) / CELL); this.ny = Math.ceil((campus.north - campus.south) / CELL);
    const corners = [], matrix = new THREE.Matrix4(), v = new THREE.Vector3();
    scene.updateMatrixWorld(true);
    scene.traverse((m) => {
      // Leaves, grass, the sky and signs that turn with you are nothing to bump into.
      if (!m.isMesh || m.userData.tree || m.material.fog === false || m.material.isShaderMaterial) return;
      const { index, attributes: { position } } = m.geometry, n = (index ?? position).count, at = (i) => (index ? index.getX(i) : i);
      const world = new Float32Array(n * 3);
      for (let copy = 0; copy < (m.isInstancedMesh ? m.count : 1); copy++) {
        if (m.isInstancedMesh) { m.getMatrixAt(copy, matrix); matrix.premultiply(m.matrixWorld); } else matrix.copy(m.matrixWorld);
        for (let i = 0; i < n; i++) { v.fromBufferAttribute(position, at(i)).applyMatrix4(matrix); world[i * 3] = v.x; world[i * 3 + 1] = -v.z; world[i * 3 + 2] = v.y; }
        for (let i = 0; i < n * 3; i += 9) if (!this.isMinor(world, i)) for (let k = 0; k < 9; k++) corners.push(world[i + k]);
      }
    });
    this.corners = new Float32Array(corners);
    this.sort();
  }
  // Too small to stop anyone, or lying on the land, such as lawns, roads and paths. There are very many of those, and campus.js knows them already.
  isMinor(w, i) {
    const ax = w[i + 3] - w[i], ay = w[i + 4] - w[i + 1], az = w[i + 5] - w[i + 2], bx = w[i + 6] - w[i], by = w[i + 7] - w[i + 1], bz = w[i + 8] - w[i + 2];
    if (Math.max(Math.hypot(ax, ay, az), Math.hypot(bx, by, bz), Math.hypot(ax - bx, ay - by, az - bz)) < 0.5) return true;      // small decoration
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    if (Math.abs(nz) < 0.7 * Math.hypot(nx, ny, nz)) return Math.hypot(nx, ny, nz) < 1e-6;
    return [0, 3, 6].every((k) => w[i + k + 2] < this.campus.land(w[i + k], w[i + k + 1]) + 0.6);
  }
  // Which shapes are in which square of the grid, all in two long lists.
  sort() {
    const { corners: c, nx, ny, campus } = this, count = c.length / 9, start = new Uint32Array(nx * ny + 1);
    const squares = (t, each) => {
      const o = t * 9, i = (x) => Math.max(0, Math.min(nx - 1, Math.floor((x - campus.west) / CELL))), j = (y) => Math.max(0, Math.min(ny - 1, Math.floor((y - campus.south) / CELL)));
      const i1 = i(Math.max(c[o], c[o + 3], c[o + 6])), j1 = j(Math.max(c[o + 1], c[o + 4], c[o + 7]));
      for (let a = i(Math.min(c[o], c[o + 3], c[o + 6])); a <= i1; a++) for (let b = j(Math.min(c[o + 1], c[o + 4], c[o + 7])); b <= j1; b++) each(b * nx + a);
    };
    for (let t = 0; t < count; t++) squares(t, (k) => { start[k + 1]++; });
    for (let k = 0; k < nx * ny; k++) start[k + 1] += start[k];
    const fill = start.slice(), list = new Uint32Array(start[nx * ny]);
    for (let t = 0; t < count; t++) squares(t, (k) => { list[fill[k]++] = t; });
    this.start = start; this.list = list;
  }
  // The first thing in the way on a straight line: how far along (0 to 1) and which way its surface faces. Or null.
  hit(ax, ay, az, bx, by, bz) {
    const { corners: c, nx, ny, campus, start, list } = this, dx = bx - ax, dy = by - ay, dz = bz - az;
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - campus.west) / CELL)), i1 = Math.min(nx - 1, Math.floor((Math.max(ax, bx) - campus.west) / CELL));
    const j0 = Math.max(0, Math.floor((Math.min(ay, by) - campus.south) / CELL)), j1 = Math.min(ny - 1, Math.floor((Math.max(ay, by) - campus.south) / CELL));
    let best = 1.000001, found = -1;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let q = start[j * nx + i]; q < start[j * nx + i + 1]; q++) {
      const o = list[q] * 9;
      const ux = c[o + 3] - c[o], uy = c[o + 4] - c[o + 1], uz = c[o + 5] - c[o + 2], vx = c[o + 6] - c[o], vy = c[o + 7] - c[o + 1], vz = c[o + 8] - c[o + 2];
      const px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz;
      if (Math.abs(det) < 1e-10) continue;
      const sx = ax - c[o], sy = ay - c[o + 1], sz = az - c[o + 2], a = (sx * px + sy * py + sz * pz) / det;
      if (a < 0 || a > 1) continue;
      const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, b = (dx * qx + dy * qy + dz * qz) / det;
      if (b < 0 || a + b > 1) continue;
      const t = (vx * qx + vy * qy + vz * qz) / det;
      if (t >= 0 && t < best) { best = t; found = o; }
    }
    if (found < 0) return null;
    const o = found, ux = c[o + 3] - c[o], uy = c[o + 4] - c[o + 1], uz = c[o + 5] - c[o + 2], vx = c[o + 6] - c[o], vy = c[o + 7] - c[o + 1], vz = c[o + 8] - c[o + 2];
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    const l = Math.hypot(x, y, z) * (x * dx + y * dy + z * dz > 0 ? -1 : 1);
    return { t: best, x: x / l, y: y / l, z: z / l };
  }
  // Where someone ends up who wants to go from a to b: as far as the walls allow, sliding along them.
  // heights: which parts of the body to look at, in metres above the feet. A wall must stop all of them if `all` is set,
  // so that on foot a railing, a table or a low beam does not count.
  slide(a, b, heights, all = false) {
    let { x, y } = b;
    for (let turn = 0; turn < 3; turn++) {
      const dx = x - a.x, dy = y - a.y, d = Math.hypot(dx, dy);
      if (d < 1e-5) return { x: a.x, y: a.y, hit: turn > 0 };
      const ex = x + (dx / d) * REACH, ey = y + (dy / d) * REACH;
      let wall = null, hits = 0;
      for (const h of heights) {
        const w = this.hit(a.x, a.y, a.z + h, ex, ey, a.z + h);
        if (w && Math.abs(w.z) < 0.7) { hits++; if (!wall || w.t < wall.t) wall = w; }
      }
      if (!wall || (all && hits < heights.length)) return { x, y, hit: turn > 0 };
      const l = Math.hypot(wall.x, wall.y), nx = wall.x / l, ny = wall.y / l, into = dx * nx + dy * ny;
      x = a.x + dx - nx * into; y = a.y + dy - ny * into;             // what is left of the step runs along the wall
    }
    return { x: a.x, y: a.y, hit: true };
  }
}
