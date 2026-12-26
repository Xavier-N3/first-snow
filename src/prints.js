import { stamp } from './snow.js';
import { clamp, smoothstep } from './math.js';
import { player } from './player.js';

export const jitter = () => Math.random() - 0.5;

export function bootPrint(x, z, yaw, deep) {
  const f = [Math.sin(yaw), -Math.cos(yaw)];
  stamp(
    x,
    z,
    0.3,
    (dx, dz, d) => {
      const a = dx * f[0] + dz * f[1],
        b = dx * -f[1] + dz * f[0],
        w = a > 0 ? 0.052 : 0.043,
        q = Math.hypot(Math.max(Math.abs(a) - 0.095, 0), b) - w;
      const to = d < -0.13 ? d - 0.012 : -deep;
      if (q < 0.032) {
        const k = smoothstep(0.032, -0.012, q);
        return Math.min(d, d * (1 - k) + (to + jitter() * 0.006) * k);
      }
      return q < 0.1 && d > -0.06
        ? d + 0.018 * (1 - Math.abs(q - 0.062) / 0.04) * (Math.random() * 0.8 + 0.2)
        : d;
    },
    3,
  );
  // the toe drags a groove on the way out
  stamp(x + f[0] * 0.22, z + f[1] * 0.22, 0.16, (dx, dz, d) => {
    const a = dx * f[0] + dz * f[1],
      b = dx * -f[1] + dz * f[0],
      k = smoothstep(0.055, 0.0, Math.hypot(Math.max(Math.abs(a) - 0.07, 0), b));
    return Math.min(d, d - 0.055 * k + jitter() * 0.01 * k);
  });
}

export function dig(x, z, r, depth) {
  stamp(
    x,
    z,
    r * 1.6,
    (dx, dz, d) => {
      const q = Math.hypot(dx, dz) / r;
      return q < 1.05
        ? d - depth * (1 - q * q * 0.9) * (0.85 + Math.random() * 0.3)
        : q < 1.5 && d > -0.1
          ? d + 0.012 * Math.random()
          : d;
    },
    3,
  );
}

export function heap(x, z, r, h) {
  stamp(
    x,
    z,
    r * 1.3,
    (dx, dz, d) => {
      const q = Math.hypot(dx, dz) / r;
      return q < 1.3 ? d + h * Math.exp(-q * q * 3) * (0.6 + Math.random() * 0.8) : d;
    },
    2,
  );
}

export function pressAngel() {
  const f = [Math.sin(player.angelYaw), -Math.cos(player.angelYaw)],
    ox = player.angelX - f[0] * 0.75,
    oz = player.angelZ - f[1] * 0.75,
    A1 = 0.28 + player.arm * 1.5,
    L1 = 0.07 + player.arm * 0.42;
  const seg = (px, py, ax, ay, bx, by, r) => {
    const bax = bx - ax,
      bay = by - ay,
      h = clamp(((px - ax) * bax + (py - ay) * bay) / (bax * bax + bay * bay), 0, 1);
    return Math.hypot(px - ax - bax * h, py - ay - bay * h) - r;
  };
  stamp(
    ox,
    oz,
    1.25,
    (dx, dz, d) => {
      const y = dx * f[0] + dz * f[1],
        x = Math.abs(dx * -f[1] + dz * f[0]);
      const arm = seg(
          x,
          y,
          0.17,
          -0.55,
          0.17 + Math.sin(A1) * 0.6,
          -0.55 + Math.cos(A1) * 0.6,
          0.065,
        ),
        leg = seg(x, y, 0.1, 0.08, 0.1 + Math.sin(L1) * 0.8, 0.08 + Math.cos(L1) * 0.8, 0.085),
        torso = seg(x, y, 0, -0.52, 0, 0.05, 0.185),
        head = Math.hypot(x, y + 0.86) - 0.115;
      const q = (e, k) => smoothstep(0.035, -0.03, e) * k;
      const t = Math.max(q(torso, 0.25), q(head, 0.21), q(leg, 0.18), q(arm, 0.16));
      return t > 0.001 ? Math.min(d, -t + jitter() * 0.008) : d;
    },
    1,
  );
}
