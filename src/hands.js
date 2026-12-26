import { hand, heading, player, reachPoint } from './player.js';
import { dig, heap } from './prints.js';
import { spray } from './powder.js';
import { groundHeight } from './snow.js';
import { play, sounds } from './sound.js';
import { shots } from './snowballs.js';
import { camera, state, view } from './state.js';
import { REDUCED_MOTION } from './page.js';
import { clamp } from './math.js';

// [right, left], or one pose mirrored for both: x, y, z, then three angles
const POSES = {
  idle: [[0.27, -0.375, -0.44, 0.3, 0.25, -0.25]],
  hold: [[0.066, -0.205, -0.375, 0.25, 0.42, -2.0]],
  scoop: [[0.11, -0.46, -0.5, -0.75, 0.35, -1.7]],
  push: [[0.17, -0.235, -0.5, 1.12, 0.12, 0.12]],
  charge: [
    [0.31, 0.02, -0.3, 1.35, 0.2, -0.5],
    [0.2, -0.24, -0.46, 0.35, 0.3, -0.6],
  ],
  throw: [
    [0.06, -0.14, -0.7, -0.35, 0.35, -0.3],
    [0.3, -0.4, -0.4, 0.3, 0.2, -0.2],
  ],
  dig: [[0.13, -0.4, -0.56, -0.65, 0.25, -1.6]],
  toss: [[0.13, -0.1, -0.58, 0.55, 0.2, -2.3]],
  spread: [[0.34, -0.1, -0.45, 0.9, -0.4, -0.3]],
};

export function updateHands(dt) {
  hand.t += dt;
  let pose = POSES.idle;
  if (hand.mode == 'scoop') {
    pose = hand.t < 0.34 ? POSES.scoop : POSES.hold;
    if (hand.t > 0.26 && !hand.dug) {
      hand.dug = true;
      const [x, z] = reachPoint();
      dig(x, z, 0.13, 0.1);
      spray(x, groundHeight(x, z) + 0.08, z, 26, {
        up: 0.9,
        out: 0.4,
        w: 0.1,
        puff: 0.05,
      });
      play(sounds.crunch, 0.55, 1.1);
      hand.crumb = 1;
    }
    if (hand.t > 0.42) hand.ball = 0.05 * Math.min(1, (hand.t - 0.42) / 0.5);
    if (hand.t > 0.55 && !hand.finished) {
      hand.finished = true;
      play(sounds.crunch, 0.4, 1.35);
    }
    if (hand.t > 1) {
      hand.mode = 'idle';
      hand.dug = hand.finished = false;
    }
  } else if (hand.mode == 'charge') pose = POSES.charge;
  else if (hand.mode == 'throw') {
    pose = POSES.throw;
    if (hand.ball && hand.t > 0.05) {
      const v = hand.v;
      shots.push({
        x: camera[0] + view.forward[0] * 0.5 + view.right[0] * 0.12,
        y: camera[1] + view.forward[1] * 0.5 + 0.02,
        z: camera[2] + view.forward[2] * 0.5 + view.right[2] * 0.12,
        vx: view.forward[0] * v + player.vx,
        vy: view.forward[1] * v + 1.3,
        vz: view.forward[2] * v + player.vz,
        r: 0.05,
        seed: Math.random() * 50,
      });
      hand.ball = 0;
      play(sounds.woosh, 0.6, 1.2);
    }
    if (hand.t > 0.32) hand.mode = 'idle';
  } else if (hand.mode == 'dig') {
    pose = hand.t < 0.24 ? POSES.dig : POSES.toss;
    if (hand.t > 0.18 && !hand.dug) {
      hand.dug = true;
      const [x, z] = reachPoint(),
        f = heading();
      dig(x, z, 0.2, 0.13);
      play(sounds.crunch, 0.6, 0.9);
      hand.crumb = 1;
      hand.at = [x, z];
    }
    if (hand.t > 0.3 && !hand.finished) {
      hand.finished = true;
      const f = heading(),
        [x, z] = hand.at;
      spray(camera[0] + f[0] * 0.6, camera[1] - 0.25, camera[2] + f[1] * 0.6, 130, {
        up: 2.6,
        out: 0.7,
        vx: f[0] * 1.8,
        vz: f[1] * 1.8,
        w: 0.14,
        puff: 0.13,
      });
      play(sounds.woosh, 0.3, 0.9);
      heap(x + f[0] * 0.75, z + f[1] * 0.75, 0.22, 0.075);
    }
    if (hand.t > 0.62) {
      hand.dug = hand.finished = false;
      hand.mode = 'idle';
    }
  } else if (hand.digging && !hand.ball && !player.pushing && player.mode == 'walk') {
    hand.mode = 'dig';
    hand.t = 0;
  } else if (player.mode == 'angel') pose = POSES.spread;
  else if (player.pushing) pose = POSES.push;
  else if (hand.ball) pose = POSES.hold;
  hand.crumb = Math.max(0.25, hand.crumb - dt * 0.02);
  const sp = Math.hypot(player.vx, player.vz),
    k =
      1 -
      Math.exp(
        -dt * (hand.mode == 'throw' ? 26 : hand.mode == 'dig' || hand.mode == 'scoop' ? 15 : 9),
      ),
    b = (player.walk / (sp > 2.4 ? 0.98 : 0.64)) * Math.PI,
    s = REDUCED_MOTION ? 0 : Math.min(1, sp / 1.5);
  for (let i = 0; i < 2; i++) {
    const t = (pose[i] || pose[0]).slice(),
      q = (i ? -1 : 1) * player.side;
    t[1] +=
      Math.sin(b) * 0.016 * s * q + (REDUCED_MOTION ? 0 : Math.sin(state.time * 1.3 + i) * 0.003);
    t[2] += Math.sin(b) * 0.03 * s * q * (pose == POSES.idle ? 1 : 0.2);
    if (hand.mode == 'scoop' && hand.t > 0.45) t[0] += Math.sin(hand.t * 22 + i * 2) * 0.012;
    if (pose == POSES.push) t[0] = clamp(player.pushing.r * 0.45, 0.09, 0.22);
    if (player.mode == 'angel') t[1] += player.arm * 0.12;
    for (let j = 0; j < 6; j++) hand.pose[i][j] += (t[j] - hand.pose[i][j]) * k;
  }
}
