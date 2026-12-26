import { hand, heading, player } from './player.js';
import { REDUCED_MOTION, canvas } from './page.js';
import { cross, dot, lerp, smoothstep } from './math.js';
import { baseHeight } from './terrain.js';
import { camera, state, view } from './state.js';
import { groundHeight } from './snow.js';
import { uniforms } from './gl.js';

export function updateCamera() {
  const sp = Math.hypot(player.vx, player.vz),
    run = sp > 2.4,
    b = (player.walk / (run ? 0.98 : 0.64)) * Math.PI,
    amt = REDUCED_MOTION || player.air ? 0 : Math.min(1, sp / 1.4);
  let y = player.yaw,
    p = player.pitch,
    roll = 0,
    x = player.x,
    z = player.z,
    ey =
      player.ground +
      1.66 +
      player.jump +
      (Math.sin(b) * (run ? 0.055 : 0.032) - 0.02) * amt -
      (hand.mode == 'scoop' ? Math.sin(Math.PI * Math.min(1, hand.t / 0.55)) * 0.34 : 0) -
      (hand.mode == 'dig' ? Math.sin(Math.PI * Math.min(1, hand.t / 0.5)) * 0.16 : 0) -
      (player.pushing ? 0.18 + 0.35 * (0.6 - player.pushing.r) : 0);
  roll = Math.sin(b) * 0.006 * player.side * amt;
  if (player.mode == 'angel' || player.mode == 'rise') {
    const f = [Math.sin(player.angelYaw), -Math.cos(player.angelYaw)],
      e =
        player.mode == 'angel'
          ? smoothstep(0.05, 0.75, player.modeTime)
          : 1 - smoothstep(0.1, 1.4, player.modeTime),
      lx = player.angelX - f[0] * 1.55,
      lz = player.angelZ - f[1] * 1.55,
      ly = baseHeight(lx, lz) + 0.12;
    if (player.mode == 'angel') {
      x = lerp(player.angelX, lx, e);
      z = lerp(player.angelZ, lz, e);
      ey = lerp(player.ground + 1.66, ly, e * e);
      p = e < 1 ? lerp(player.fromPitch, 1.12, e) : player.pitch;
      if (e < 1) player.pitch = p;
    } else {
      const ex = player.angelX + f[0] * 0.95,
        ez = player.angelZ + f[1] * 0.95;
      x = lerp(ex, lx, e);
      z = lerp(ez, lz, e);
      ey = lerp(baseHeight(ex, ez) - 0.15 + 1.66, ly, e) + Math.sin(Math.PI * (1 - e)) * 0.12;
      p = lerp(-0.78, player.fromPitch, e);
      let d =
        ((((player.angelYaw + Math.PI - player.fromYaw) % (2 * Math.PI)) + 3 * Math.PI) %
          (2 * Math.PI)) -
        Math.PI;
      y = player.fromYaw + d * (1 - e);
      player.yaw = player.modeTime > 1.45 ? y : player.yaw;
      player.pitch = p;
      player.x = ex;
      player.z = ez;
      player.ground = baseHeight(ex, ez) - 0.15;
    }
  }
  camera[0] = x;
  camera[1] = Math.max(ey, groundHeight(x, z) + 0.09);
  camera[2] = z;
  const c = Math.cos(p);
  view.forward = [Math.sin(y) * c, Math.sin(p), -Math.cos(y) * c];
  const r = [Math.cos(y), 0, Math.sin(y)],
    u = cross(r, view.forward);
  view.right = r.map((v, i) => v * Math.cos(roll) + u[i] * Math.sin(roll));
  view.up = cross(view.right, view.forward);
  view.tanY = Math.tan(((canvas.width < canvas.height ? 39 : 32) * Math.PI) / 180);
  view.tanX = (view.tanY * canvas.width) / canvas.height;
}

export function viewProjection(jx, jy) {
  const N = 0.05,
    F = 9000,
    r = view.right,
    u = view.up,
    f = view.forward,
    t = (a) => -dot(a, camera),
    a = 1 / view.tanX,
    b = 1 / view.tanY,
    z = (F + N) / (F - N),
    w = (2 * F * N) / (F - N);
  const row = [
    [...r.map((v) => v * a), t(r) * a],
    [...u.map((v) => v * b), t(u) * b],
    [...f.map((v) => v * z), t(f) * z - w],
    [...f, t(f)],
  ];
  for (let i = 0; i < 4; i++) {
    row[0][i] += jx * row[3][i];
    row[1][i] += jy * row[3][i];
  }
  const m = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) m[c * 4 + r] = row[r][c];
  return m;
}

// your own body, as capsules, so the sun throws your shadow on the snow
export function updateBodyShadow() {
  const a = uniforms.uCap;
  let n = 0;
  const c = (p, q, r) => {
    a.set([...p, r, ...q, 0], n++ * 8);
  };
  if (player.mode != 'walk' || !state.playing) {
    uniforms.uCN = 0;
    return;
  }
  const f = heading(),
    r = [-f[1], f[0]],
    y = camera[1],
    L = (s, u, b) => [
      player.x + r[0] * s + f[0] * (b - 0.06),
      u,
      player.z + r[1] * s + f[1] * (b - 0.06),
    ],
    w =
      Math.sin((player.walk / 0.8) * Math.PI) *
      0.24 *
      Math.min(1, Math.hypot(player.vx, player.vz)) *
      player.side,
    g = player.ground + player.jump;
  c(L(0, y - 0.62, 0), L(0, y - 0.32, 0), 0.19);
  c(L(0, y - 0.01, 0), L(0, y + 0.07, 0), 0.125);
  for (const s of [-1, 1]) {
    c(L(s * 0.1, y - 0.72, 0), L(s * 0.11, g + 0.08, w * s), 0.082);
    const h = hand.pose[s > 0 ? 0 : 1],
      hx = h[0] * s,
      W = (i) => camera[i] + view.right[i] * hx + view.up[i] * h[1] - view.forward[i] * h[2];
    c(L(s * 0.24, y - 0.3, 0), [W(0), W(1), W(2)], 0.06);
  }
  uniforms.uCN = n;
}
