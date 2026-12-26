import { baseHeight } from './terrain.js';
import { groundHeight, snowOffset } from './snow.js';
import { camera, view } from './state.js';
import { clamp } from './math.js';

export const player = {
  x: -1.5,
  z: 7,
  vx: 0,
  vz: 0,
  yaw: -1.05,
  pitch: -0.07,
  ground: 0,
  jump: 0,
  jumpSpeed: 0,
  air: false,
  walk: 0,
  side: 1,
  bob: 0,
  mode: 'walk',
  modeTime: 0,
  arm: 0,
  pushing: null,
};

player.ground = baseHeight(player.x, player.z);

export const keys = new Set();

export const stick = {
  x: 0,
  y: 0,
};

export const hand = {
  mode: 'idle',
  t: 0,
  ball: 0,
  charge: 0,
  crumb: 0,
  pose: [
    [0.3, -0.5, -0.4, 0.3, 0.2, -0.2],
    [0.3, -0.5, -0.4, 0.3, 0.2, -0.2],
  ],
};

export const heading = () => [Math.sin(player.yaw), -Math.cos(player.yaw)];
export const inFreshSnow = () => snowOffset(player.x, player.z) > -0.1;

function aimPoint(reach) {
  let t = 0.4;
  for (; t < reach; t += 0.06) {
    const x = camera[0] + view.forward[0] * t,
      y = camera[1] + view.forward[1] * t,
      z = camera[2] + view.forward[2] * t;
    if (y < groundHeight(x, z)) break;
  }
  return [
    camera[0] + view.forward[0] * t,
    camera[1] + view.forward[1] * t,
    camera[2] + view.forward[2] * t,
  ];
}

export function reachPoint() {
  const p = aimPoint(2.3),
    d = Math.hypot(p[0] - player.x, p[2] - player.z),
    k = clamp(d, 0.6, 1.7) / Math.max(d, 0.01),
    f = heading();
  return d < 0.05
    ? [player.x + f[0] * 0.7, player.z + f[1] * 0.7]
    : [player.x + (p[0] - player.x) * k, player.z + (p[2] - player.z) * k];
}
