import { lerp, seeded } from './math.js';

const PERM = new Uint8Array(512);

const GX = new Float32Array(256);
const GY = new Float32Array(256);

{
  const a = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(seeded() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  for (let i = 0; i < 512; i++) PERM[i] = a[i & 255];
  for (let i = 0; i < 256; i++) {
    GX[i] = Math.cos((i / 256) * 2 * Math.PI);
    GY[i] = Math.sin((i / 256) * 2 * Math.PI);
  }
}

export function noise2(x, y) {
  const xi = Math.floor(x),
    yi = Math.floor(y),
    fx = x - xi,
    fy = y - yi,
    X = xi & 255,
    Y = yi & 255,
    X1 = (X + 1) & 255,
    Y1 = (Y + 1) & 255;
  const a = PERM[PERM[X] + Y],
    b = PERM[PERM[X1] + Y],
    c = PERM[PERM[X] + Y1],
    d = PERM[PERM[X1] + Y1],
    u = fx * fx * fx * (fx * (fx * 6 - 15) + 10),
    v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  return (
    1.5 *
    lerp(
      lerp(GX[a] * fx + GY[a] * fy, GX[b] * (fx - 1) + GY[b] * fy, u),
      lerp(GX[c] * fx + GY[c] * (fy - 1), GX[d] * (fx - 1) + GY[d] * (fy - 1), u),
      v,
    )
  );
}
