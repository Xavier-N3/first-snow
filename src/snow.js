import { IS_TOUCH } from './page.js';
import { UNITS, createTexture, gl } from './gl.js';
import { clamp, lerp } from './math.js';
import { baseHeight } from './terrain.js';
import { state, weather } from './state.js';

export const MAP_SIZE = 80;
const MAP_RES = IS_TOUCH ? 2048 : 4096;
export const TEXEL = MAP_SIZE / MAP_RES;
const MAX_DEPTH = 0.56;
export const WALK_RADIUS = 31;
const TILES = 64;
const TILE_TEXELS = MAP_RES / TILES;
const snowMap = new Float32Array(MAP_RES * MAP_RES);
const tileActive = new Uint8Array(TILES * TILES);
const tileTime = new Float32Array(TILES * TILES);
let dirty = [];
let tilesDirty = true;

createTexture(UNITS.uSnow, MAP_RES, MAP_RES, gl.R16F, gl.RED, gl.FLOAT, snowMap);

const tileTexture = createTexture(
  UNITS.uAct,
  TILES,
  TILES,
  gl.R8,
  gl.RED,
  gl.UNSIGNED_BYTE,
  tileActive,
);

export function snowOffset(x, z) {
  const u = (x / MAP_SIZE + 0.5) * MAP_RES - 0.5,
    v = (z / MAP_SIZE + 0.5) * MAP_RES - 0.5,
    i = Math.floor(u),
    j = Math.floor(v);
  if (i < 0 || j < 0 || i > MAP_RES - 2 || j > MAP_RES - 2) return 0;
  const f = u - i,
    g = v - j,
    k = j * MAP_RES + i;
  return lerp(
    lerp(snowMap[k], snowMap[k + 1], f),
    lerp(snowMap[k + MAP_RES], snowMap[k + MAP_RES + 1], f),
    g,
  );
}

export const groundHeight = (x, z) => baseHeight(x, z) + snowOffset(x, z);

function markDirty(x0, z0, x1, z1) {
  dirty.push([x0, z0, x1, z1]);
  for (
    let j = Math.max(0, Math.floor(z0 / TILE_TEXELS) - 1);
    j <= Math.min(TILES - 1, Math.floor(z1 / TILE_TEXELS) + 1);
    j++
  )
    for (
      let i = Math.max(0, Math.floor(x0 / TILE_TEXELS) - 1);
      i <= Math.min(TILES - 1, Math.floor(x1 / TILE_TEXELS) + 1);
      i++
    )
      if (!tileActive[j * TILES + i]) {
        tileActive[j * TILES + i] = 255;
        tileTime[j * TILES + i] = state.time;
        tilesDirty = true;
      }
}

export function stamp(cx, cz, r, f, crumble = 1) {
  const x0 = Math.max(2, Math.floor((cx - r) / TEXEL + MAP_RES / 2)),
    x1 = Math.min(MAP_RES - 3, Math.floor((cx + r) / TEXEL + MAP_RES / 2)),
    z0 = Math.max(2, Math.floor((cz - r) / TEXEL + MAP_RES / 2)),
    z1 = Math.min(MAP_RES - 3, Math.floor((cz + r) / TEXEL + MAP_RES / 2));
  if (x1 <= x0 || z1 <= z0) return;
  for (let j = z0; j <= z1; j++)
    for (let i = x0, k = j * MAP_RES + x0; i <= x1; i++, k++)
      snowMap[k] = clamp(
        f((i + 0.5 - MAP_RES / 2) * TEXEL - cx, (j + 0.5 - MAP_RES / 2) * TEXEL - cz, snowMap[k]),
        -MAX_DEPTH,
        0.7,
      );
  // powder won't hold a cliff: slide anything steeper than its angle of repose
  const lim = 1.55 * TEXEL;
  for (let n = 0; n < crumble; n++)
    for (let j = z0; j < z1; j++)
      for (let i = x0, k = j * MAP_RES + x0; i < x1; i++, k++)
        for (const o of [1, MAP_RES]) {
          const d = snowMap[k] - snowMap[k + o];
          if (Math.abs(d) > lim) {
            const m = (d - Math.sign(d) * lim) * 0.3;
            snowMap[k] -= m;
            snowMap[k + o] += m;
          }
        }
  markDirty(x0, z0, x1, z1);
}

export function uploadSnow() {
  if (dirty.length) {
    gl.activeTexture(gl.TEXTURE0 + UNITS.uSnow);
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, MAP_RES);
    for (const [x0, z0, x1, z1] of dirty) {
      gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x0);
      gl.pixelStorei(gl.UNPACK_SKIP_ROWS, z0);
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        x0,
        z0,
        x1 - x0 + 1,
        z1 - z0 + 1,
        gl.RED,
        gl.FLOAT,
        snowMap,
      );
    }
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
    gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
    dirty = [];
  }
  if (tilesDirty) {
    gl.activeTexture(gl.TEXTURE0 + UNITS.uAct);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, TILES, TILES, gl.RED, gl.UNSIGNED_BYTE, tileActive);
    tilesDirty = false;
  }
}

let tileAt = 0;

export function refill() {
  // falling snow slowly softens and buries tracks, a few tiles per frame
  for (let n = 0, seen = 0; n < TILES * TILES && seen < 5; n++) {
    const t = (tileAt = (tileAt + 1) % (TILES * TILES));
    if (!tileActive[t]) continue;
    seen++;
    const dt = state.time - tileTime[t];
    if (dt < 0.8) continue;
    tileTime[t] = state.time;
    const add = dt * weather.snowfall * 0.0007,
      x0 = Math.max(1, (t % TILES) * TILE_TEXELS),
      z0 = Math.max(1, Math.floor(t / TILES) * TILE_TEXELS),
      x1 = Math.min(MAP_RES - 2, x0 + TILE_TEXELS - 1),
      z1 = Math.min(MAP_RES - 2, z0 + TILE_TEXELS - 1);
    if (!add) continue;
    for (let j = z0; j <= z1; j++)
      for (let i = x0, k = j * MAP_RES + x0; i <= x1; i++, k++) {
        const s = snowMap[k];
        if (s) {
          const a =
            (snowMap[k - 1] + snowMap[k + 1] + snowMap[k - MAP_RES] + snowMap[k + MAP_RES]) * 0.25;
          snowMap[k] =
            s < 0
              ? Math.min(0, s + add + (a - s) * add * 4)
              : Math.max(0, s - add * 0.25 + (a - s) * add * 4);
        }
      }
    dirty.push([x0, z0, x1, z1]);
  }
}
