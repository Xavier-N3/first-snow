import { hand, heading, inFreshSnow, keys, player, stick } from './player.js';
import { bootPrint, pressAngel } from './prints.js';
import { spray } from './powder.js';
import { WALK_RADIUS, groundHeight, snowOffset } from './snow.js';
import { play, sounds } from './sound.js';
import { state } from './state.js';
import { nearTrees } from './trees.js';
import { balls, rollBall } from './snowballs.js';
import { baseHeight } from './terrain.js';
import { lerp } from './math.js';

export function move(dt) {
  const f = heading(),
    k = (c) => (keys.has(c) ? 1 : 0);
  let ix = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft') + stick.x,
    iz = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown') + stick.y;
  const l = Math.hypot(ix, iz);
  if (l > 1) {
    ix /= l;
    iz /= l;
  }
  if (player.mode != 'walk') {
    player.modeTime += dt;
    if (player.mode == 'angel') {
      if (player.modeTime > 0.55 && !player.lying) {
        player.lying = true;
        player.arm = 0;
        pressAngel();
        spray(
          player.angelX - f[0] * 0.7,
          groundHeight(player.angelX, player.angelZ) + 0.1,
          player.angelZ - f[1] * 0.7,
          190,
          {
            up: 1.5,
            out: 1.6,
            w: 0.8,
            puff: 0.22,
          },
        );
        play(sounds.thud, 1, 0.6);
        play(sounds.crunch, 0.9, 0.6);
      }
      if (player.lying && (l > 0.1 || state.mouseDown)) {
        player.sweep = (player.sweep || 0) + dt * 3.1;
        const a = 0.5 - 0.5 * Math.cos(player.sweep);
        if (Math.abs(a - player.arm) > 0.02) {
          player.arm = a;
          pressAngel();
        }
        if ((player.sweepSound = (player.sweepSound || 0) + dt) > 0.33) {
          player.sweepSound = 0;
          play(sounds.crunch, 0.3, 0.6);
        }
      }
    } else if (player.modeTime > 1.5) {
      player.mode = 'walk';
      player.lying = false;
      player.ground = groundHeight(player.x, player.z);
    }
    return;
  }
  const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || stick.run,
    deep = inFreshSnow();
  let sp = (run ? 3.5 : 1.75) * (deep ? 0.82 : 1);
  if (player.pushing) sp = 1.55 * (1 - player.pushing.r * 0.85);
  if (hand.mode == 'scoop') sp *= 0.3;
  const tx = (f[0] * iz - f[1] * ix) * sp,
    tz = (f[1] * iz + f[0] * ix) * sp,
    a = 1 - Math.exp(-dt * (player.air ? 1 : 7));
  player.vx += (tx - player.vx) * a;
  player.vz += (tz - player.vz) * a;
  let nx = player.x + player.vx * dt,
    nz = player.z + player.vz * dt;
  for (const t of nearTrees) {
    const R = 2.05 * t.s + 0.1,
      dx = nx - t.x,
      dz = nz - t.z,
      d = Math.hypot(dx, dz);
    if (d < R && d > 0.001) {
      nx = t.x + (dx / d) * R;
      nz = t.z + (dz / d) * R;
    }
  }
  for (const b of balls)
    if (b !== player.pushing && !b.on && b.r > 0.14) {
      const R = b.r + 0.3,
        dx = nx - b.x,
        dz = nz - b.z,
        d = Math.hypot(dx, dz);
      if (d < R && d > 0.001) {
        nx = b.x + (dx / d) * R;
        nz = b.z + (dz / d) * R;
      }
    }
  const r = Math.hypot(nx, nz);
  if (r > WALK_RADIUS) {
    nx *= WALK_RADIUS / r;
    nz *= WALK_RADIUS / r;
  }
  const ds = Math.hypot(nx - player.x, nz - player.z);
  player.x = nx;
  player.z = nz;
  if (player.air) {
    player.jumpSpeed -= 9.8 * dt;
    player.jump += player.jumpSpeed * dt;
    if (player.jump <= 0) {
      player.jump = 0;
      player.air = false;
      const s = [-f[1], f[0]];
      bootPrint(nx + s[0] * 0.13, nz + s[1] * 0.13, player.yaw + 0.12, 0.33);
      bootPrint(nx - s[0] * 0.13, nz - s[1] * 0.13, player.yaw - 0.12, 0.33);
      spray(nx, groundHeight(nx, nz) + 0.15, nz, 150, {
        up: 2,
        out: 1.6,
        w: 0.3,
        puff: 0.16,
      });
      play(sounds.thud, 0.9, 0.8);
      play(sounds.crunch, 0.9, 0.8);
      player.ground -= 0.1;
    }
  } else if (ds > 1e-5) {
    player.walk += ds;
    const stride = run ? 0.98 : 0.64;
    if (player.walk > stride) {
      player.walk = 0;
      player.side *= -1;
      const v = Math.hypot(player.vx, player.vz) || 1,
        ux = player.vx / v,
        uz = player.vz / v,
        sx = -f[1] * player.side * 0.115,
        sz = f[0] * player.side * 0.115,
        x = nx + sx + ux * 0.13,
        z = nz + sz + uz * 0.13,
        was = snowOffset(x, z);
      bootPrint(x, z, player.yaw + player.side * 0.09, run ? 0.23 : 0.175 + Math.random() * 0.04);
      const soft = was > -0.1;
      if (soft)
        spray(x + ux * 0.12, groundHeight(x, z) + 0.17, z + uz * 0.12, run ? 34 : 14, {
          up: run ? 1.3 : 0.75,
          out: 0.35,
          vx: player.vx * 0.7,
          vz: player.vz * 0.7,
          w: 0.09,
          puff: run ? 0.09 : 0.05,
        });
      play(
        sounds.crunch,
        (run ? 0.62 : 0.42) * (soft ? 1 : 0.75),
        soft ? 0.86 : 1.1,
        player.side * 0.18,
      );
    }
  }
  const under = snowOffset(nx, nz),
    want = baseHeight(nx, nz) + (under > -0.1 ? -0.17 : Math.max(under, -0.5));
  player.ground += (want - player.ground) * (1 - Math.exp(-dt * 8));
  if (keys.has('Space') && !player.air && !player.pushing) {
    player.air = true;
    player.jumpSpeed = 3.1;
    play(sounds.crunch, 0.4, 1.2);
  }
  if (player.pushing) {
    const R = 0.5 + player.pushing.r;
    let bx = nx + f[0] * R,
      bz = nz + f[1] * R;
    for (const b of balls)
      if (b !== player.pushing && !b.on) {
        const m = (b.r + player.pushing.r) * 0.98,
          dx = bx - b.x,
          dz = bz - b.z,
          d = Math.hypot(dx, dz);
        if (d < m && d > 0.001) {
          bx = b.x + (dx / d) * m;
          bz = b.z + (dz / d) * m;
        }
      }
    const g = 1 - Math.exp(-dt * 9);
    rollBall(player.pushing, lerp(player.pushing.x, bx, g), lerp(player.pushing.z, bz, g));
  }
}
