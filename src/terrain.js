import { noise2 } from './noise.js';
import { lerp, smoothstep } from './math.js';
import { FLOAT_LINEAR, UNITS, createTexture, gl, useProgram } from './gl.js';
import { createMesh } from './meshes.js';

export function landHeight(x, z) {
  const r = Math.hypot(x, z);
  let h =
    0.95 * noise2(x / 31 + 3, z / 31) +
    0.36 * noise2(x / 11, z / 11 + 9) +
    3.2 * Math.exp(-((x - 17) ** 2 + (z + 15) ** 2) / 120);
  if (r < 240) h += 0.085 * noise2(x / 3.6, z / 3.6) + 0.03 * noise2(x / 1.45 + 5, z / 1.45);
  // keep the land low where the sun rises and sets, so both are visible
  const az = Math.atan2(x, -z),
    gap = (d) => Math.exp(-(((((az - d + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) / 0.42) ** 2)),
    open = 1 - 0.9 * Math.max(gap(1.93), gap(-1.93));
  h +=
    smoothstep(26, 130, r) * (6 + 7 * noise2(x / 70, z / 70 + 4)) * lerp(0.45, 1, open) +
    smoothstep(110, 800, r) * 75 * (0.65 + noise2(x / 310 + 2, z / 310)) * open;
  if (r > 250) {
    const u = x + 260 * noise2(x / 900, z / 900 + 4),
      v = z + 260 * noise2(x / 900 + 9, z / 900);
    let a = 1,
      f = 1 / 1700,
      s = 0;
    for (let i = 0; i < 8; i++) {
      const n = noise2(u * f + i * 7, v * f) * 1.1;
      s += a * (1 - 2 * Math.sqrt(n * n + 0.004 * (i < 2 ? 4 : 1)));
      a *= 0.47;
      f *= 2.03;
    }
    h += smoothstep(350, 2700, r) * Math.max(0, s * 330 + 250) * open;
  }
  return h;
}

function bakeLand(n, size) {
  const a = new Float32Array(n * n * 4),
    e = size / n;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++)
      a[(j * n + i) * 4] = landHeight((i + 0.5) * e - size / 2, (j + 0.5) * e - size / 2);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = (j * n + i) * 4,
        x0 = Math.max(i - 1, 0),
        x1 = Math.min(i + 1, n - 1),
        y0 = Math.max(j - 1, 0),
        y1 = Math.min(j + 1, n - 1);
      a[k + 1] = (a[(j * n + x1) * 4] - a[(j * n + x0) * 4]) / ((x1 - x0) * e);
      a[k + 2] = (a[(y1 * n + i) * 4] - a[(y0 * n + i) * 4]) / ((y1 - y0) * e);
      a[k + 3] = 1;
    }
  return a;
}

const BASE_RES = 1024;
const BASE_SIZE = 480;
const baseMap = bakeLand(BASE_RES, BASE_SIZE);

createTexture(
  UNITS.uBase,
  BASE_RES,
  BASE_RES,
  FLOAT_LINEAR ? gl.RGBA32F : gl.RGBA16F,
  gl.RGBA,
  gl.FLOAT,
  baseMap,
);

createTexture(
  UNITS.uFar,
  512,
  512,
  FLOAT_LINEAR ? gl.RGBA32F : gl.RGBA16F,
  gl.RGBA,
  gl.FLOAT,
  bakeLand(512, 6144),
);

export function baseHeight(x, z) {
  const u = (x / BASE_SIZE + 0.5) * BASE_RES - 0.5,
    v = (z / BASE_SIZE + 0.5) * BASE_RES - 0.5,
    i = Math.floor(u),
    j = Math.floor(v),
    f = u - i,
    g = v - j,
    k = (j * BASE_RES + i) * 4,
    w = BASE_RES * 4;
  return lerp(lerp(baseMap[k], baseMap[k + 4], f), lerp(baseMap[k + w], baseMap[k + w + 4], f), g);
}

const GRID_CELLS = 160;
const grids = [];

{
  const v = [];
  for (let j = 0; j <= GRID_CELLS; j++)
    for (let i = 0; i <= GRID_CELLS; i++) v.push(i - GRID_CELLS / 2, j - GRID_CELLS / 2);
  for (let k = 0; k < 5; k++) {
    const ix = [],
      hx = GRID_CELLS / 4 + (k & 1),
      hz = GRID_CELLS / 4 + (k >> 1);
    for (let j = 0; j < GRID_CELLS; j++)
      for (let i = 0; i < GRID_CELLS; i++) {
        if (k < 4 && i >= hx && i < hx + GRID_CELLS / 2 && j >= hz && j < hz + GRID_CELLS / 2)
          continue;
        const a = j * (GRID_CELLS + 1) + i;
        ix.push(a, a + GRID_CELLS + 1, a + 1, a + 1, a + GRID_CELLS + 1, a + GRID_CELLS + 2);
      }
    grids.push(createMesh(v, ix, [[0, 2]]));
  }
}

// each ring's centre halves exactly, so the next ring's hole always fits
export function drawLand(P, mat, x, z, first, last, yo) {
  let i = Math.floor(x / (0.05 * 2 ** first)),
    j = Math.floor(z / (0.05 * 2 ** first)),
    m = grids[4];
  for (let l = first; l <= last; l++) {
    const s = 0.025 * 2 ** l;
    useProgram(P, {
      uMat: mat,
      uS: s,
      uC: [i * 2 * s, j * 2 * s],
      uEye: [x, z],
      uYo: yo,
    });
    gl.bindVertexArray(m.vao);
    gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0);
    m = grids[(i & 1) + 2 * (j & 1)];
    i >>= 1;
    j >>= 1;
  }
}
