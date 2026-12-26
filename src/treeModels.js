import { clamp, cross, lerp, normalize, seeded, setSeed } from './math.js';
import { createMesh } from './meshes.js';

const TREE_LAYOUT = [
  [0, 3],
  [1, 3],
  [2, 4],
];

export const TREE_INSTANCE = [
  [3, 4],
  [4, 4],
];

function addSheet(o, nu, nv, mat, f) {
  const at = o.v.length / 10,
    P = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(i / nu, j / nv));
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const g = (a, b) => P[clamp(b, 0, nv) * (nu + 1) + clamp(a, 0, nu)],
        p = g(i, j),
        a = g(i + 1, j),
        b = g(i - 1, j),
        c = g(i, j + 1),
        d = g(i, j - 1);
      let n = normalize(
        cross([c[0] - d[0], c[1] - d[1], c[2] - d[2]], [a[0] - b[0], a[1] - b[1], a[2] - b[2]]),
      );
      if (n[1] < 0 && mat > 0.5 && mat < 2.5) n = n.map((t) => -t);
      o.v.push(p[0], p[1], p[2], ...n, p[3], p[4], mat, p[5]);
    }
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const a = at + j * (nu + 1) + i;
      o.i.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2);
    }
}

function makeTree(s, far) {
  setSeed(s);
  const o = {
      v: [],
      i: [],
    },
    H = 10;
  addSheet(o, 7, 8, 0, (u, v) => {
    const r = 0.17 * (1 - v) ** 0.8 + 0.012,
      a = u * 2 * Math.PI;
    return [Math.cos(a) * r + Math.sin(v * 4 + s) * 0.05, v * H, Math.sin(a) * r, u, v, 0.7];
  });
  for (
    let y = 0.42 + seeded() * 0.15;
    y < H * 0.975;
    y += (far ? 0.62 : 0.29) * (1.15 - (0.45 * y) / H)
  ) {
    const t = y / H,
      nb = far ? 5 : 6,
      a0 = seeded() * 7;
    for (let b = 0; b < nb; b++) {
      const a = a0 + (b / nb) * 2 * Math.PI + (seeded() - 0.5) * 0.6,
        L = ((1 - t) ** 0.82 * 2.35 + 0.16) * (0.72 + seeded() * 0.42),
        y0 = y + (seeded() - 0.5) * 0.2,
        tilt = lerp(-0.3, 0.55, t ** 1.3) + (seeded() - 0.5) * 0.14,
        sag = 0.17 + seeded() * 0.1,
        wd = L * (far ? 0.95 : 0.72) * (0.85 + seeded() * 0.3);
      const dx = Math.cos(a),
        dz = Math.sin(a),
        ax = (v) => [dx * L * v, y0 + L * (tilt * v - sag * v * v + 0.1 * v ** 4), dz * L * v],
        roll = (seeded() - 0.5) * 0.3,
        thick = (0.06 + 0.065 * L) * (0.6 + seeded() * 0.8);
      const at = (u, v, up) => {
        const c = ax(v),
          w = u * wd * 0.5;
        return [c[0] - dz * w, c[1] - 0.24 * wd * u * u + roll * w + up, c[2] + dx * w];
      };
      addSheet(o, 2, far ? 2 : 4, 1, (u, v) => [
        ...at(u * 2 - 1, v, 0),
        u,
        v,
        clamp(0.2 + 0.8 * v, 0, 1) * (0.6 + 0.4 * t),
      ]);
      if (!far)
        addSheet(o, 1, 4, 1, (u, v) => {
          const p = at(0, v, 0);
          p[1] -= u * wd * 0.3;
          return [
            ...p,
            0.5 + u * 0.42,
            v,
            clamp(0.12 + 0.6 * v, 0, 1) * (1 - 0.45 * u) * (0.6 + 0.4 * t),
          ];
        });
      addSheet(o, far ? 2 : 4, far ? 3 : 6, 2, (u, v) => {
        const q = (u * 2 - 1) * 0.94,
          e =
            Math.sqrt(Math.max(0, 1 - (u * 2 - 1) ** 2)) *
            Math.sin(Math.PI * clamp(v * 0.96 + 0.05, 0, 1)) ** 0.45;
        return [
          ...at(q, v, 0.012 + thick * e),
          (q + 1) / 2,
          v,
          (0.45 + 0.55 * v) * (0.7 + 0.3 * t),
        ];
      });
    }
  }
  return o;
}

const tuft = {
  v: [],
  i: [],
};

setSeed(5);

for (let k = 0; k < 13; k++) {
  const a = seeded() * 7,
    l = 0.22 + seeded() * 0.38,
    b = seeded() * 0.22,
    x = (seeded() - 0.5) * 0.16,
    z = (seeded() - 0.5) * 0.16;
  addSheet(tuft, 1, 4, 3, (u, v) => [
    x + Math.cos(a) * (b * v * v + 0.02) + (u - 0.5) * 0.007 * (1 - v) * -Math.sin(a),
    v * l - 0.05,
    z + Math.sin(a) * (b * v * v + 0.02) + (u - 0.5) * 0.007 * (1 - v) * Math.cos(a),
    u,
    v,
    0.8,
  ]);
}

export const treeMeshes = [
  ...[101, 202, 303].map((s) => makeTree(s, false)),
  ...[101, 202, 303].map((s) => makeTree(s, true)),
  tuft,
].map((o) => ({
  ...createMesh(o.v, o.i, TREE_LAYOUT, TREE_INSTANCE, 4 * 8 * 420),
  list: [],
}));
