import { seeded, setSeed, smoothstep } from './math.js';
import { baseHeight, landHeight } from './terrain.js';
import { TREE_INSTANCE, treeMeshes } from './treeModels.js';
import { WALK_RADIUS } from './snow.js';
import { noise2 } from './noise.js';
import { createMesh, updateInstances } from './meshes.js';
import { gl, useProgram } from './gl.js';
import { camera, view } from './state.js';

export const trees = [];
export const nearTrees = [];

{
  setSeed(77);
  const cell = new Map(),
    key = (x, z) => Math.floor(x / 3) + ',' + Math.floor(z / 3),
    free = (x, z, d) => {
      for (let i = -1; i < 2; i++)
        for (let j = -1; j < 2; j++)
          for (const t of cell.get(key(x + i * 3, z + j * 3)) || [])
            if (Math.hypot(t[0] - x, t[1] - z) < d) return false;
      return true;
    };
  const plant = (x, z, s, k, imp) => {
    const t = {
      x,
      z,
      y: 0,
      s,
      a: seeded() * 7,
      k,
      load: 1,
      seed: seeded() * 9,
    };
    const q = key(x, z);
    cell.has(q) ? cell.get(q).push([x, z]) : cell.set(q, [[x, z]]);
    if (imp) t.y = landHeight(x, z) - 0.1;
    else {
      t.y = baseHeight(x, z) - 0.12;
      treeMeshes[k].list.push(t);
      trees.push(t);
      if (Math.hypot(x, z) < WALK_RADIUS + 4) nearTrees.push(t);
    }
    return t;
  };
  for (const [x, z, s] of [
    [-7, -9, 0.62],
    [9.5, 4, 0.5],
    [-13, 6, 0.8],
    [4, -17, 0.7],
    [21, -9, 0.55],
  ])
    plant(x, z, s, Math.floor(seeded() * 3));
  for (let i = 0; i < 1500; i++) {
    const r = 20 + 80 * Math.sqrt(seeded()),
      a = seeded() * 2 * Math.PI,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    if (seeded() > smoothstep(18, 46, r) * 0.9 + 0.05 || !free(x, z, r < 45 ? 3 : 2.7)) continue;
    plant(x, z, 0.55 + seeded() * 0.95, Math.floor(seeded() * 3) + (r < 39 ? 0 : 3));
  }
  const far = [];
  for (let i = 0; i < 70000 && far.length < 20000 * 8; i++) {
    const r = Math.sqrt(seeded() * (900 ** 2 - 1e4) + 1e4),
      a = seeded() * 2 * Math.PI,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    if (noise2(x / 90, z / 90) < -0.22 || !free(x, z, 2.6)) continue;
    const t = plant(x, z, 0.7 + seeded() * 1.0, 0, true);
    if (t.y < 230) far.push(t.x, t.y, t.z, t.s, 0, 0, 0, Math.floor(seeded() * 3));
  }
  treeMeshes.imp = createMesh(null, null, null, TREE_INSTANCE, far.length * 4);
  updateInstances(treeMeshes.imp, new Float32Array(far));
  treeMeshes.imp.count = far.length / 8;
  for (let i = 0; i < 260; i++) {
    const r = 5 + 38 * Math.sqrt(seeded()),
      a = seeded() * 2 * Math.PI;
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    treeMeshes[6].list.push({
      x,
      z,
      y: baseHeight(x, z),
      s: 0.7 + seeded() * 0.7,
      a: seeded() * 7,
      load: 1,
      seed: seeded() * 9,
    });
  }
}

const instanceData = new Float32Array(8 * 420);

export function drawTrees(P, mat, cull, only) {
  useProgram(P, {
    uMat: mat,
  });
  for (let k = 0; k < 7; k++) {
    if (only && k > 5) continue;
    const m = treeMeshes[k];
    let n = 0;
    if (cull && k < 6) {
      for (const t of m.list) t.d = (t.x - camera[0]) ** 2 + (t.z - camera[2]) ** 2;
      m.list.sort((a, b) => a.d - b.d);
    }
    for (const t of m.list) {
      if (cull) {
        const R = (k > 5 ? 0.6 : 6) * t.s,
          dx = t.x - camera[0],
          dy = t.y + R * 0.8 - camera[1],
          dz = t.z - camera[2],
          f = dx * view.forward[0] + dy * view.forward[1] + dz * view.forward[2];
        if (
          f < -R ||
          (k > 5 && f > 38) ||
          Math.abs(dx * view.right[0] + dz * view.right[2]) > f * view.tanX + R * 1.7
        )
          continue;
      }
      instanceData.set([t.x, t.y, t.z, t.s, Math.cos(t.a), Math.sin(t.a), t.load, t.seed], n++ * 8);
    }
    if (!n) continue;
    updateInstances(m, instanceData.subarray(0, n * 8));
    gl.bindVertexArray(m.vao);
    gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0, n);
  }
}

export function dropSnow(t, amount) {
  if (t.load < 0.12) return false;
  t.load = Math.max(0.05, t.load - amount);
  t.shed = (t.shed || 0) + amount;
  return true;
}
