// Cuts the big campus-wide shapes into map squares, so that everything behind you or
// outside the sun's shadow costs nothing to draw. It looks exactly the same.
import * as THREE from '../vendor/three.module.min.js';

const SIZE = 240;                           // metres
const key = (x, z) => `${Math.floor(x / SIZE)},${Math.floor(z / SIZE)}`;
const put = (map, k, v) => { if (map.has(k)) map.get(k).push(v); else map.set(k, [v]); };

export function cutIntoTiles(scene) {
  const big = [];
  scene.traverse((m) => {
    if (!m.isMesh || m.userData.tree || m.material.fog === false) return;
    const g = m.geometry, triangles = (g.index ?? g.attributes.position).count / 3;
    if (m.isInstancedMesh ? m.count >= 24 && triangles * m.count > 2000 : triangles > 2000) big.push(m);
  });
  for (const m of big) {
    const parts = m.isInstancedMesh ? copies(m) : pieces(m);
    if (parts.length < 2) continue;
    for (const p of parts) {
      p.castShadow = m.castShadow; p.receiveShadow = m.receiveShadow; p.renderOrder = m.renderOrder; Object.assign(p.userData, m.userData);
      p.position.copy(m.position); p.quaternion.copy(m.quaternion); p.scale.copy(m.scale); m.parent.add(p);
    }
    m.removeFromParent();
  }
}

// One shape: every piece shares the same corners and has its own list of triangles.
function pieces(m) {
  const g = m.geometry, pos = g.attributes.position, index = g.index, squares = new Map(), v = new THREE.Vector3();
  const n = (index ?? pos).count, at = (i) => (index ? index.getX(i) : i);
  for (let i = 0; i < n; i += 3) {
    const a = at(i), b = at(i + 1), c = at(i + 2);
    const k = key((pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3, (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3);
    if (!squares.has(k)) squares.set(k, []);
    squares.get(k).push(a, b, c);
  }
  return [...squares.values()].map((list) => {
    const part = new THREE.BufferGeometry(), box = new THREE.Box3();
    for (const [name, attribute] of Object.entries(g.attributes)) part.setAttribute(name, attribute);
    part.setIndex(new THREE.BufferAttribute(new Uint32Array(list), 1));
    for (const i of list) box.expandByPoint(v.fromBufferAttribute(pos, i));
    part.boundingBox = box; part.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    return new THREE.Mesh(part, m.material);
  });
}

// Many copies of one shape: sort the copies by where they stand.
function copies(m) {
  const squares = new Map(), matrix = new THREE.Matrix4(), color = new THREE.Color();
  for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, matrix); put(squares, key(matrix.elements[12], matrix.elements[14]), i); }
  return [...squares.values()].map((list) => {
    const part = new THREE.InstancedMesh(m.geometry, m.material, list.length);
    list.forEach((from, to) => {
      m.getMatrixAt(from, matrix); part.setMatrixAt(to, matrix);
      if (m.instanceColor) { m.getColorAt(from, color); part.setColorAt(to, color); }
    });
    part.computeBoundingSphere();
    return part;
  });
}
