import { createMesh } from './meshes.js';
import { uniforms } from './gl.js';
import { smoothstep } from './math.js';
import { groundHeight } from './snow.js';

export const MAX_GRAINS = 2600;
export const grains = new Float32Array(MAX_GRAINS * 8);
// vx, vy, vz, life, full life
const grainMotion = new Float32Array(MAX_GRAINS * 5);
export const grainMesh = createMesh(
  null,
  null,
  null,
  [
    [3, 4],
    [4, 4],
  ],
  MAX_GRAINS * 32,
);
let nextGrain = 0;

export function spray(x, y, z, n, o) {
  for (let i = 0; i < n; i++) {
    const k = (nextGrain = (nextGrain + 1) % MAX_GRAINS),
      q = k * 8,
      v = k * 5,
      mist = i % 5 == 0 ? 1 : 0,
      a = Math.random() * 2 * Math.PI,
      s = Math.sqrt(Math.random()) * (o.w ?? 0.1),
      e = Math.random();
    grains[q] = x + Math.cos(a) * s;
    grains[q + 1] = y + Math.random() * (o.h ?? 0.05);
    grains[q + 2] = z + Math.sin(a) * s;
    grains[q + 3] = mist
      ? (o.puff ?? 0.09) * (0.6 + Math.random())
      : 0.0035 + 0.012 * Math.random() ** 3;
    grains[q + 4] = mist ? 0.0 : 1;
    grains[q + 5] = mist;
    grains[q + 6] = Math.random();
    const f = mist ? 0.45 : 1;
    grainMotion[v] = (o.vx ?? 0) * f * (0.5 + e) + Math.cos(a) * (o.out ?? 0.5) * Math.random();
    grainMotion[v + 1] = (o.up ?? 1) * (0.3 + Math.random() * 0.9) * f;
    grainMotion[v + 2] = (o.vz ?? 0) * f * (0.5 + e) + Math.sin(a) * (o.out ?? 0.5) * Math.random();
    grainMotion[v + 3] = grainMotion[v + 4] = mist
      ? 1.2 + Math.random() * 1.6
      : 1.5 + Math.random() * 2.2;
  }
}

export function updatePowder(dt) {
  const wx = uniforms.uWind[0],
    wz = uniforms.uWind[1];
  for (let k = 0; k < MAX_GRAINS; k++) {
    const v = k * 5,
      q = k * 8;
    if (grainMotion[v + 3] <= 0) continue;
    grainMotion[v + 3] -= dt;
    const m = grains[q + 5],
      drag = Math.exp(-dt * (m ? 2.6 : 0.9 + (0.02 / (grains[q + 3] + 0.002)) * 0.3));
    grainMotion[v] = wx * 0.5 + (grainMotion[v] - wx * 0.5) * drag;
    grainMotion[v + 2] = wz * 0.5 + (grainMotion[v + 2] - wz * 0.5) * drag;
    grainMotion[v + 1] = (grainMotion[v + 1] - (m ? 0.25 : 6.5) * dt) * drag;
    grains[q] += grainMotion[v] * dt;
    grains[q + 1] += grainMotion[v + 1] * dt;
    grains[q + 2] += grainMotion[v + 2] * dt;
    const l = grainMotion[v + 3] / grainMotion[v + 4];
    if (m) {
      grains[q + 3] += dt * 0.16;
      grains[q + 4] = 0.34 * l * l * smoothstep(1, 0.9, l);
    } else {
      grains[q + 4] = Math.min(1, l * 4);
      if (grains[q + 1] < groundHeight(grains[q], grains[q + 2])) grainMotion[v + 3] = 0;
    }
    if (grainMotion[v + 3] <= 0) grains[q + 4] = 0;
  }
}
