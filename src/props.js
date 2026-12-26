import { createMesh } from './meshes.js';
import { cross, normalize } from './math.js';

const PROP_LAYOUT = [
  [0, 3],
  [1, 3],
];

const PROP_INSTANCE = [
  [3, 4],
  [4, 4],
  [5, 4],
  [6, 4],
];
// balls, coal, carrot, twigs, scarf
export const propMeshes = [];

{
  const rev = (nu, nv, f) => {
    const o = {
      v: [],
      i: [],
    };
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) o.v.push(...f((i / nu) * 2 * Math.PI, j / nv));
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const a = j * (nu + 1) + i;
        o.i.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2);
      }
    return createMesh(o.v, o.i, PROP_LAYOUT, PROP_INSTANCE, 4 * 16 * 64);
  };
  const ball = rev(56, 36, (a, v) => {
    const p = [
      Math.sin(v * Math.PI) * Math.cos(a),
      Math.cos(v * Math.PI),
      Math.sin(v * Math.PI) * Math.sin(a),
    ];
    return [...p, ...p];
  });
  propMeshes.push(
    ball,
    rev(10, 8, (a, v) => {
      const p = [
        Math.sin(v * Math.PI) * Math.cos(a),
        Math.cos(v * Math.PI),
        Math.sin(v * Math.PI) * Math.sin(a),
      ];
      return [...p, ...p];
    }),
    rev(14, 6, (a, v) => [
      Math.cos(a) * (1 - v) ** 0.8,
      v,
      Math.sin(a) * (1 - v) ** 0.8,
      Math.cos(a),
      0.2,
      Math.sin(a),
    ]),
    rev(7, 5, (a, v) => [
      Math.cos(a) * (1 - v * 0.6) + Math.sin(v * 5) * 0.9,
      v,
      Math.sin(a) * (1 - v * 0.6) + Math.cos(v * 7) * 0.8,
      Math.cos(a),
      0,
      Math.sin(a),
    ]),
    rev(40, 12, (a, v) => {
      const b = v * 2 * Math.PI,
        r = 1 + 0.2 * Math.cos(b);
      return [
        r * Math.cos(a),
        0.24 * Math.sin(b),
        r * Math.sin(a),
        Math.cos(b) * Math.cos(a),
        Math.sin(b),
        Math.cos(b) * Math.sin(a),
      ];
    }),
  );
}

// { k: mesh, m: 3x4 matrix, r: radius }
export const decorations = [];

export function placeAlong(y, scale, pos) {
  const a = normalize(y),
    x = normalize(cross(a, Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])),
    z = cross(x, a);
  const s = scale;
  return [
    x[0] * s[0],
    a[0] * s[1],
    z[0] * s[2],
    pos[0],
    x[1] * s[0],
    a[1] * s[1],
    z[1] * s[2],
    pos[1],
    x[2] * s[0],
    a[2] * s[1],
    z[2] * s[2],
    pos[2],
  ];
}
