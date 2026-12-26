import { spray } from './powder.js';
import { play, sounds } from './sound.js';
import { WALK_RADIUS, groundHeight, snowOffset, stamp } from './snow.js';
import { clamp, cross, dot, lerp, normalize, smoothstep } from './math.js';
import { heap, jitter } from './prints.js';
import { baseHeight } from './terrain.js';
import { heading, player } from './player.js';
import { dropSnow, nearTrees, trees } from './trees.js';
import { decorations, placeAlong } from './props.js';
import { state, weather } from './state.js';

export const balls = [];

export const shots = [];

function splat(s, x, y, z, hitSnow) {
  spray(x, y, z, 70, {
    up: 1.5,
    out: 1.7,
    vx: -s.vx * 0.05,
    vz: -s.vz * 0.05,
    w: 0.07,
    puff: 0.12,
  });
  play(sounds.thud, 0.7, 1.1);
  play(sounds.crunch, 0.25, 1.3);
  if (hitSnow) {
    const r = 0.09 + Math.hypot(s.vx, s.vy, s.vz) * 0.004;
    stamp(
      x,
      z,
      r * 2.4,
      (dx, dz, d) => {
        const q = Math.hypot(dx, dz) / r;
        return q < 1.2
          ? Math.min(d, d - 0.13 * smoothstep(1.2, 0.2, q) + jitter() * 0.012)
          : q < 2.4
            ? d + 0.018 * Math.random() * (2.4 - q)
            : d;
      },
      2,
    );
  }
}

// rolling a ball: it leaves a trench and grows by the snow it packs up
export function rollBall(b, nx, nz) {
  const dx = nx - b.x,
    dz = nz - b.z,
    ds = Math.hypot(dx, dz);
  if (ds > 1e-4) {
    const ux = dx / ds,
      uz = dz / ds,
      ahead =
        (snowOffset(nx + ux * b.r * 0.6, nz + uz * b.r * 0.6) +
          snowOffset(nx + ux * b.r * 0.8 - uz * b.r * 0.3, nz + uz * b.r * 0.8 + ux * b.r * 0.3) +
          snowOffset(nx + ux * b.r * 0.8 + uz * b.r * 0.3, nz + uz * b.r * 0.8 - ux * b.r * 0.3)) /
        3;
    const bottom = Math.min(ahead, -(0.035 + 0.22 * b.r)),
      bite = clamp(ahead - bottom, 0, b.r);
    b.x = nx;
    b.z = nz;
    b.bot = lerp(b.bot ?? bottom, bottom, Math.min(1, ds * 8));
    const chord = 2 * Math.sqrt(Math.max(0, b.r * b.r - (b.r - bite) ** 2));
    b.r = Math.min(0.6, b.r + (chord * bite * ds * 0.45) / (4 * Math.PI * b.r * b.r));
    const c = b.r + b.bot,
      r = b.r * 0.97;
    stamp(
      nx,
      nz,
      r,
      (px, pz, d) => {
        const q = px * px + pz * pz;
        return q < r * r ? Math.min(d, c - Math.sqrt(r * r - q) + Math.random() * 0.008) : d;
      },
      1,
    );
    // turn the ball by the ground it covered
    const a = ds / b.r,
      k = [uz, 0, -ux],
      C = Math.cos(a),
      Z = Math.sin(a);
    b.m = b.m.map((v) => {
      const kv = dot(k, v),
        x = cross(k, v);
      return v.map((q, i) => q * C + x[i] * Z + k[i] * kv * (1 - C));
    });
    b.roll = (b.roll || 0) + ds;
    if (b.roll > 0.16) {
      b.roll = 0;
      play(sounds.crunch, 0.16 + 0.3 * b.r, 0.75);
      if (bite > 0.02)
        spray(nx + ux * b.r * 0.7, b.y - b.r * 0.6, nz + uz * b.r * 0.7, 5, {
          up: 0.6,
          out: 0.4,
          w: b.r * 0.5,
          puff: 0.05,
        });
    }
  }
  b.y = baseHeight(b.x, b.z) + (b.bot ?? 0) + b.r;
}

export const newBall = (x, z, r) => {
  const b = {
    x,
    z,
    y: 0,
    r,
    m: [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ],
    seed: Math.random() * 50,
    state: 'ground',
    bot: snowOffset(x, z) - 0.02,
  };
  b.y = baseHeight(x, z) + b.bot + r;
  balls.push(b);
  return b;
};

const ballOn = (b) => balls.find((o) => o.on === b);

export const topBall = (b) => {
  let t = b;
  while (ballOn(t)) t = ballOn(t);
  return t;
};

const bottomBall = (b) => {
  while (b.on) b = b.on;
  return b;
};

const stackSize = (b) => {
  let n = 1,
    t = bottomBall(b);
  while ((t = ballOn(t))) n++;
  return n;
};

function nearest(list, reach, ok) {
  const f = heading();
  let best = null,
    bd = reach;
  for (const o of list) {
    const dx = o.x - player.x,
      dz = o.z - player.z,
      d = Math.hypot(dx, dz) - (o.r || 0);
    if (d < bd && dx * f[0] + dz * f[1] > 0.25 * Math.hypot(dx, dz) && ok(o)) {
      bd = d;
      best = o;
    }
  }
  return best;
}

export const stackSpot = () =>
  player.pushing &&
  nearest(
    balls,
    1.5,
    (b) =>
      b !== player.pushing &&
      !b.on &&
      b.state == 'ground' &&
      stackSize(b) < 3 &&
      topBall(b).r > player.pushing.r * 0.75 &&
      !bottomBall(b).face,
  );
export const grabbable = () =>
  nearest(balls, 1.0, (b) => !b.on && !ballOn(b) && b.state == 'ground');
export const undressed = () =>
  nearest(balls, 1.7, (b) => !b.on && stackSize(b) == 3 && !b.face && topBall(b).state == 'stack');
export const shakeable = () =>
  nearest(
    nearTrees,
    3.6,
    (t) => t.load > 0.3 && Math.hypot(t.x - player.x, t.z - player.z) < 2.05 * t.s + 1.1,
  );

export function dress(b) {
  b.face = true;
  const m = ballOn(b),
    h = ballOn(m),
    f = normalize([player.x - h.x, 0, player.z - h.z]),
    s = [f[2], 0, -f[0]],
    at = (o, a, y, k = 1) => {
      const d = normalize([
        f[0] * Math.cos(a) + s[0] * Math.sin(a),
        y,
        f[2] * Math.cos(a) + s[2] * Math.sin(a),
      ]);
      return [d, [o.x + d[0] * o.r * k, o.y + d[1] * o.r * k, o.z + d[2] * o.r * k]];
    };
  const add = (k, m, r) =>
    decorations.push({
      k,
      m,
      r,
    });
  for (const a of [-0.36, 0.36]) {
    const [d, p] = at(h, a, 0.28, 1);
    add(1, placeAlong(d, [h.r * 0.12, h.r * 0.09, h.r * 0.12], p), h.r * 0.1);
  }
  for (let i = -2; i < 3; i++) {
    const [d, p] = at(h, i * 0.2, -0.42 + Math.abs(i) * 0.075, 1);
    add(1, placeAlong(d, [h.r * 0.07, h.r * 0.06, h.r * 0.07], p), h.r * 0.1);
  }
  {
    const [d, p] = at(h, 0, -0.02, 0.86);
    add(
      2,
      placeAlong([d[0], d[1] - 0.06, d[2]], [h.r * 0.13, h.r * 0.95, h.r * 0.13], p),
      h.r * 0.2,
    );
  }
  for (const y of [0.45, 0.12, -0.22]) {
    const [d, p] = at(m, 0, y, 1);
    add(1, placeAlong(d, [m.r * 0.085, m.r * 0.07, m.r * 0.085], p), m.r * 0.1);
  }
  for (const q of [-1, 1]) {
    const [d, p] = at(m, q * 1.45, 0.28, 0.85),
      u = normalize([d[0], 0.55, d[2]]);
    add(3, placeAlong(u, [0.013, m.r * 2.1, 0.013], p), 0.05);
    const e = [p[0] + u[0] * m.r * 1.45, p[1] + u[1] * m.r * 1.45, p[2] + u[2] * m.r * 1.45];
    for (const w of [-0.6, 0.6])
      add(
        3,
        placeAlong([u[0] + f[0] * w, u[1] + 0.35, u[2] + f[2] * w], [0.007, m.r * 0.6, 0.007], e),
        0.05,
      );
  }
  add(
    4,
    placeAlong(
      [f[0] * 0.1, 1, f[2] * 0.1],
      [h.r * 0.72, h.r * 0.72, h.r * 0.72],
      [h.x, h.y - h.r * 0.8, h.z],
    ),
    h.r,
  );
  play(sounds.crunch, 0.5, 1.2);
}

export function updateWorld(dt) {
  for (let i = shots.length; i--;) {
    const s = shots[i];
    s.vy -= 9.8 * dt;
    let dead = false;
    const n = 4;
    for (let q = 0; q < n && !dead; q++) {
      s.x += (s.vx * dt) / n;
      s.y += (s.vy * dt) / n;
      s.z += (s.vz * dt) / n;
      if (s.y < groundHeight(s.x, s.z)) {
        splat(s, s.x, groundHeight(s.x, s.z), s.z, true);
        dead = true;
        break;
      }
      for (const b of balls)
        if (Math.hypot(s.x - b.x, s.y - b.y, s.z - b.z) < b.r + s.r) {
          splat(s, s.x, s.y, s.z, false);
          b.r = Math.min(0.62, b.r + 0.0015);
          dead = true;
          break;
        }
      if (!dead)
        for (const t of trees) {
          const dx = s.x - t.x,
            dz = s.z - t.z,
            h = (s.y - t.y) / t.s,
            d = Math.hypot(dx, dz);
          if (
            (d < 3 &&
              h > 0.8 &&
              h < 10 &&
              d < ((1 - h / 10) ** 0.82 * 1.9 + 0.1) * t.s &&
              Math.random() < 0.35) ||
            (d < 0.2 * t.s && h > 0 && h < 10)
          ) {
            splat(s, s.x, s.y, s.z, false);
            dropSnow(t, 0.22);
            dead = true;
            break;
          }
        }
    }
    if (dead || Math.hypot(s.x, s.z) > 200) shots.splice(i, 1);
  }
  for (const t of trees)
    if (t.shed > 0) {
      const a = Math.min(t.shed, dt * 0.55);
      t.shed -= a;
      for (let i = 0; i < 9; i++) {
        const h = 1.2 + Math.random() * 7,
          r = (1 - h / 10) ** 0.82 * 2.1 * t.s * Math.sqrt(Math.random()),
          q = Math.random() * 7,
          x = t.x + Math.cos(q) * r,
          z = t.z + Math.sin(q) * r;
        spray(x, t.y + h * t.s, z, 4, {
          up: -0.6,
          out: 0.25,
          w: 0.12,
          puff: 0.2,
        });
        if (Math.hypot(x, z) < WALK_RADIUS && i < 3) heap(x, z, 0.09 + Math.random() * 0.1, 0.05);
      }
      if (Math.random() < 0.25) play(sounds.thud, 0.25, 0.8);
      if (t.shed <= 0) state.skyDirty = true;
    } else if (t.load < 1) t.load = Math.min(1, t.load + dt * weather.snowfall * 0.004);
  for (const b of balls)
    if (b.state == 'lift') {
      b.t += dt / 0.9;
      const t = Math.min(1, b.t),
        e = t * t * (3 - 2 * t),
        o = b.on,
        y = o.y + (o.r + b.r) * 0.86;
      b.x = lerp(b.from[0], o.x, e);
      b.z = lerp(b.from[2], o.z, e);
      b.y = lerp(b.from[1], y, Math.min(1, e * 1.25)) + Math.sin(Math.PI * t) * 0.18;
      if (t >= 1) {
        b.state = 'stack';
        b.y = y;
        play(sounds.thud, 0.6, 0.9);
        play(sounds.crunch, 0.6, 0.8);
        spray(b.x, o.y + o.r * 0.95, b.z, 40, {
          up: 0.5,
          out: 0.9,
          w: b.r * 0.7,
          puff: 0.05,
        });
      }
    }
}
