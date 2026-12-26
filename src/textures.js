import { clamp, lerp, seeded, smoothstep } from './math.js';
import { UNITS, createTexture, gl } from './gl.js';

{
  const N = 512,
    a = new Uint8Array(N * N * 4),
    h = new Float32Array(N * N);
  const lat = (p) => {
    const l = new Float32Array(p * p);
    for (let i = 0; i < p * p; i++) l[i] = seeded();
    return (x, y) => {
      const i = Math.floor(x),
        j = Math.floor(y),
        f = x - i,
        g = y - j,
        u = f * f * (3 - 2 * f),
        v = g * g * (3 - 2 * g),
        a = i % p,
        b = (i + 1) % p,
        c = (j % p) * p,
        d = ((j + 1) % p) * p;
      return lerp(lerp(l[c + a], l[c + b], u), lerp(l[d + a], l[d + b], u), v);
    };
  };
  [
    [6, 0.5],
    [13, 0.26],
    [29, 0.13],
    [61, 0.07],
    [127, 0.045],
    [256, 0.03],
  ].forEach(([p, w]) => {
    const f = lat(p);
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) h[j * N + i] += w * f((i * p) / N, (j * p) / N);
  });
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const k = j * N + i,
        q = k * 4,
        X = h[j * N + ((i + 1) % N)] - h[j * N + ((i + N - 1) % N)],
        Y = h[((j + 1) % N) * N + i] - h[((j + N - 1) % N) * N + i];
      a[q] = clamp(128 + X * 1900, 0, 255);
      a[q + 1] = clamp(128 + Y * 1900, 0, 255);
      a[q + 2] = clamp((h[k] / 1.035 - 0.5) * 1.7 * 255 + 128, 0, 255);
      a[q + 3] = 255 * seeded();
    }
  createTexture(UNITS.uNoise, N, N, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, a, {
    mip: true,
    wrap: gl.REPEAT,
  });
}

{
  // spruce branch seen from above: left half needles, right half the snow lying on it
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 1024;
  const g = c.getContext('2d');
  g.scale(2, 2);
  g.fillStyle = '#000';
  g.fillRect(512, 0, 512, 512);
  const blobs = [];
  const twig = (x, y, a, len, w) => {
    const n = Math.floor(len / 2.1);
    let px = x,
      py = y;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      a += (seeded() - 0.5) * 0.03;
      const nx = px + Math.cos(a) * 2.1,
        ny = py + Math.sin(a) * 2.1;
      g.strokeStyle = '#3a2a1c';
      g.lineWidth = w * (1 - t * 0.7);
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(nx, ny);
      g.stroke();
      for (const s of [-1, 1]) {
        const b = a + s * (0.55 + seeded() * 0.6),
          l = (6.5 + seeded() * 6) * (1 - t * 0.35);
        g.strokeStyle = `hsl(${118 + seeded() * 40},${24 + seeded() * 20}%,${7 + seeded() ** 2 * 21}%)`;
        g.lineWidth = 0.95;
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(px + Math.cos(b) * l, py + Math.sin(b) * l);
        g.stroke();
      }
      if (i % 7 == 0 && t < 0.86) blobs.push([px, py, (13 + seeded() * 15) * (1 - t * 0.45)]);
      px = nx;
      py = ny;
    }
  };
  g.lineCap = 'round';
  twig(256, 508, -Math.PI / 2, 490, 6);
  for (let i = 0; i < 25; i++) {
    const t = i / 25,
      s = i & 1 ? 1 : -1,
      y = 500 - t * 462,
      L = (1 - t) ** 0.75 * 225 * (0.6 + seeded() * 0.5) * smoothstep(-0.06, 0.16, t) + 16,
      a = -Math.PI / 2 + s * (1.02 - t * 0.3 + seeded() * 0.12);
    twig(256, y, a, L, 2.6);
    for (let k = 1; k < 5; k++)
      if ((L * k) / 5 > 24)
        for (const q of [-1, 1])
          twig(
            256 + (Math.cos(a) * L * k) / 5,
            y + (Math.sin(a) * L * k) / 5,
            a + q * 0.75,
            L * 0.24 * (1 - k / 7) + 7,
            1.2,
          );
  }
  g.globalCompositeOperation = 'lighter';
  for (const [x, y, r] of blobs) {
    const q = g.createRadialGradient(x + 512, y, 0, x + 512, y, r * 1.35);
    q.addColorStop(0, 'rgba(92,0,0,1)');
    q.addColorStop(0.5, 'rgba(48,0,0,1)');
    q.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = q;
    g.save();
    g.beginPath();
    g.rect(513, 0, 511, 512);
    g.clip();
    g.fillRect(x + 512 - r * 1.4, y - r * 1.4, r * 2.8, r * 2.8);
    g.restore();
  }
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  createTexture(UNITS.uLeaf, 2048, 1024, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c, {
    mip: true,
  });
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
}
