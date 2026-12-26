import { hand, heading, player } from './player.js';
import {
  dress,
  grabbable,
  newBall,
  shakeable,
  stackSpot,
  topBall,
  undressed,
} from './snowballs.js';
import { play, sounds } from './sound.js';
import { dropSnow } from './trees.js';
import { dig } from './prints.js';
import { state } from './state.js';

export function useKey() {
  if (player.mode != 'walk') return;
  if (player.pushing) {
    const b = stackSpot();
    if (b) {
      const t = topBall(b);
      Object.assign(player.pushing, {
        state: 'lift',
        t: 0,
        on: t,
        from: [player.pushing.x, player.pushing.y, player.pushing.z],
      });
      play(sounds.woosh, 0.5, 0.7);
    }
    player.pushing = null;
    return;
  }
  const u = undressed();
  if (u) return dress(u);
  const g = grabbable();
  if (g) {
    player.pushing = g;
    hand.ball = 0;
    hand.mode = 'idle';
    return;
  }
  const t = !hand.ball && shakeable();
  if (t) {
    dropSnow(t, 0.75);
    play(sounds.thud, 0.6, 0.8);
    play(sounds.crunch, 0.5, 0.6);
    return;
  }
  const f = heading(),
    x = player.x + f[0] * 0.75,
    z = player.z + f[1] * 0.75;
  dig(x + f[0] * 0.1, z + f[1] * 0.1, 0.17, 0.08);
  player.pushing = newBall(x, z, 0.12);
  hand.ball = 0;
  hand.mode = 'idle';
  play(sounds.crunch, 0.6);
}

export function angelKey() {
  if (player.mode == 'walk') {
    if (player.air || player.pushing) return;
    Object.assign(player, {
      mode: 'angel',
      modeTime: 0,
      arm: 0,
      angelX: player.x,
      angelZ: player.z,
      angelYaw: player.yaw,
      fromPitch: player.pitch,
      vx: 0,
      vz: 0,
    });
    hand.ball = 0;
    hand.mode = 'idle';
  } else if (player.mode == 'angel' && player.modeTime > 1.2) {
    Object.assign(player, {
      mode: 'rise',
      modeTime: 0,
      fromPitch: player.pitch,
      fromYaw: player.yaw,
    });
    play(sounds.crunch, 0.7, 0.8);
  }
}

export function press() {
  if (!state.playing || player.mode == 'angel') return;
  if (player.pushing) return;
  if (hand.mode == 'idle' && !hand.ball) {
    hand.mode = 'scoop';
    hand.t = 0;
  } else if (hand.ball && hand.mode == 'idle') {
    hand.mode = 'charge';
    hand.t = 0;
  }
}

export function release() {
  if (hand.mode == 'charge') {
    const v = 8 + 11 * Math.min(1, hand.t / 0.8);
    hand.mode = 'throw';
    hand.t = 0;
    hand.v = v;
  }
}
