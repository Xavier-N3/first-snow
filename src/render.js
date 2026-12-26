import { IS_TOUCH, canvas } from './page.js';
import {
  SCRATCH_UNIT,
  UNITS,
  bindTexture,
  createFramebuffer,
  createTexture,
  gl,
  uniforms,
  useProgram,
} from './gl.js';
import { drawQuad, emptyVao, programs } from './programs.js';
import { balls, shots } from './snowballs.js';
import { decorations, propMeshes } from './props.js';
import { updateInstances } from './meshes.js';
import { uploadSnow } from './snow.js';
import { camera, gust, state, view, weather } from './state.js';
import { relight } from './sky.js';
import { updateBodyShadow, viewProjection } from './camera.js';
import { drawTrees } from './trees.js';
import { drawLand } from './terrain.js';
import { treeMeshes } from './treeModels.js';
import { hand, player } from './player.js';
import { dot } from './math.js';
import { MAX_GRAINS, grainMesh, grains } from './powder.js';

let targets = null;
let scale = IS_TOUCH ? 0.6 : 0.85;

let frame = 0,
  previousView = null,
  resetHistory = 1;

function resize() {
  const d = Math.min(devicePixelRatio || 1, 1.5),
    w = Math.max(64, Math.floor(innerWidth * d * scale)),
    h = Math.max(64, Math.floor(innerHeight * d * scale));
  if (targets && targets.w == w && targets.h == h) return;
  if (targets) {
    targets.all.forEach((t) => gl.deleteTexture(t));
    targets.f.forEach((f) => gl.deleteFramebuffer(f));
  }
  canvas.width = w;
  canvas.height = h;
  const hdr = (w, h) => createTexture(SCRATCH_UNIT, w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null);
  targets = {
    w,
    h,
    col: hdr(w, h),
    comp: hdr(w, h),
    h0: hdr(w, h),
    h1: hdr(w, h),
    out: hdr(w, h),
    dep: createTexture(
      SCRATCH_UNIT,
      w,
      h,
      gl.DEPTH_COMPONENT32F,
      gl.DEPTH_COMPONENT,
      gl.FLOAT,
      null,
      {
        near: true,
      },
    ),
    bl: [],
  };
  targets.main = createFramebuffer([targets.col], targets.dep);
  targets.fc = createFramebuffer([targets.comp]);
  targets.f0 = createFramebuffer([targets.h0]);
  targets.f1 = createFramebuffer([targets.h1]);
  targets.fo = createFramebuffer([targets.out]);
  let a = w,
    b = h;
  for (let i = 0; i < 6 && Math.min(a, b) > 8; i++) {
    a = a >> 1;
    b = b >> 1;
    const t = hdr(a, b);
    targets.bl.push({
      t,
      w: a,
      h: b,
      f: createFramebuffer([t]),
    });
  }
  targets.all = [
    targets.col,
    targets.comp,
    targets.h0,
    targets.h1,
    targets.out,
    targets.dep,
    ...targets.bl.map((b) => b.t),
  ];
  targets.f = [
    targets.main,
    targets.fc,
    targets.f0,
    targets.f1,
    targets.fo,
    ...targets.bl.map((b) => b.f),
  ];
  resetHistory = 1;
}

const halton = (i, b) => {
  let f = 1,
    r = 0;
  while (i) {
    f /= b;
    r += f * (i % b);
    i = Math.floor(i / b);
  }
  return r;
};

const propData = new Float32Array(16 * 64);

function drawProps(mat) {
  useProgram(programs.prop, {
    uMat: mat,
  });
  const row = (b, s) => {
    const m = b.m || [
        [1, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
      ],
      r = b.r;
    return [
      m[0][0] * r,
      m[1][0] * r,
      m[2][0] * r,
      b.x,
      m[0][1] * r,
      m[1][1] * r * s,
      m[2][1] * r,
      b.y,
      m[0][2] * r,
      m[1][2] * r,
      m[2][2] * r,
      b.z,
    ];
  };
  for (let k = 0; k < 5; k++) {
    let n = 0;
    if (!k) {
      for (const b of [...balls, ...shots].slice(-64))
        propData.set([...row(b, 1), 0, b.r, b.seed, 1], n++ * 16);
    } else
      for (const d of decorations)
        if (d.k == k && n < 64) propData.set([...d.m, k, d.r, n * 3.7, 1], n++ * 16);
    if (!n) continue;
    updateInstances(propMeshes[k], propData.subarray(0, n * 16));
    gl.bindVertexArray(propMeshes[k].vao);
    gl.drawElementsInstanced(gl.TRIANGLES, propMeshes[k].n, gl.UNSIGNED_INT, 0, n);
  }
}

export function draw(dt) {
  resize();
  uploadSnow();
  if (state.skyDirty) relight();
  const w = targets.w,
    h = targets.h,
    i = (frame % 16) + 1,
    vp = viewProjection(0, 0),
    vj = viewProjection(((halton(i, 2) - 0.5) * 2) / w, ((halton(i, 3) - 0.5) * 2) / h);
  Object.assign(uniforms, {
    uCam: camera,
    uCR: view.right,
    uCU: view.up,
    uCF: view.forward,
    uVPn: vp,
    uPVP: previousView || vp,
    uRes: [w, h],
    uTan: [view.tanX, view.tanY],
    uPix: (2 * view.tanY) / h,
    uT: state.time,
    uFr: frame,
  });
  const bs = [...shots, ...balls]
    .sort(
      (a, b) =>
        Math.hypot(a.x - camera[0], a.z - camera[2]) - Math.hypot(b.x - camera[0], b.z - camera[2]),
    )
    .slice(0, 16);
  bs.forEach((b, i) => uniforms.uSph.set([b.x, b.y, b.z, b.r], i * 4));
  uniforms.uSN = bs.length;
  updateBodyShadow();
  bindTexture(UNITS.uCol, null);
  bindTexture(UNITS.uDep, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, targets.main);
  gl.viewport(0, 0, w, h);
  gl.enable(gl.DEPTH_TEST);
  gl.depthMask(true);
  gl.depthFunc(gl.LEQUAL);
  gl.disable(gl.BLEND);
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  drawTrees(programs.tree, vj, true);
  drawProps(vj);
  drawLand(programs.land, vj, camera[0], camera[2], 0, 11, 0);
  useProgram(programs.imp, {
    uMat: vj,
  });
  gl.bindVertexArray(treeMeshes.imp.vao);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, treeMeshes.imp.count);
  gl.disable(gl.DEPTH_TEST);
  if (state.playing) {
    const M = new Float32Array(32);
    for (let i = 0; i < 2; i++) {
      let [x, y, z, pt, yw, rl] = hand.pose[i];
      if (i) {
        x = -x;
        yw = -yw;
        rl = -rl;
      }
      const [a, b] = [Math.cos(yw), Math.sin(yw)],
        [c, d] = [Math.cos(pt), Math.sin(pt)],
        [e, f] = [Math.cos(rl), Math.sin(rl)];
      const R = [
        [a * e + b * d * f, c * f, -b * e + a * d * f],
        [-a * f + b * d * e, c * e, b * f + a * d * e],
        [b * c, -d, a * c],
      ];
      for (let r = 0; r < 3; r++) {
        for (let q = 0; q < 3; q++) M[i * 16 + q * 4 + r] = R[r][q];
        M[i * 16 + 12 + r] = -(R[r][0] * x + R[r][1] * y + R[r][2] * z);
      }
      M[i * 16 + 15] = 1;
    }
    const ch = hand.mode == 'charge' || hand.mode == 'throw',
      r = hand.pose[0],
      held =
        hand.ball > 0.004
          ? ch
            ? [r[0] - 0.02, r[1] + 0.05, r[2] - 0.05, hand.ball]
            : [(hand.pose[0][0] - hand.pose[1][0]) / 2, r[1] + 0.032, r[2] - 0.045, hand.ball]
          : [0, 0, 0, 0];
    useProgram(programs.hands, {
      uHM: M,
      uHeld: held,
      uLv: [
        dot(uniforms.uL, view.right),
        dot(uniforms.uL, view.up),
        -dot(uniforms.uL, view.forward),
      ],
      uHSh: 1,
      uCrumb: hand.crumb,
    });
    drawQuad();
  }
  bindTexture(UNITS.uCol, targets.col);
  bindTexture(UNITS.uDep, targets.dep);
  gl.bindFramebuffer(gl.FRAMEBUFFER, targets.fc);
  useProgram(programs.comp);
  drawQuad();
  const [hf, ht, ho] =
    frame & 1 ? [targets.f1, targets.h1, targets.h0] : [targets.f0, targets.h0, targets.h1];
  bindTexture(UNITS.uCol, targets.comp);
  bindTexture(UNITS.uHist, ho);
  gl.bindFramebuffer(gl.FRAMEBUFFER, hf);
  useProgram(programs.taa, {
    uReset: resetHistory,
  });
  drawQuad();
  resetHistory = 0;
  // falling snow goes in after the temporal filter, or it would smear
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, hf);
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, targets.fo);
  gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, targets.fo);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
  useProgram(programs.puff);
  updateInstances(grainMesh, grains);
  gl.bindVertexArray(grainMesh.vao);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, MAX_GRAINS);
  if (weather.snowfall > 0) {
    const q = IS_TOUCH ? 0.35 : 1,
      air = [uniforms.uWind[0] * 1.2, 0, uniforms.uWind[1] * 1.2],
      v = [player.vx, 0, player.vz];
    gl.bindVertexArray(emptyVao);
    useProgram(programs.flake, {
      uBox: [58, 26, 58],
      uSz: 2.3,
      uAl: 0.8,
      uVel: v,
      uAirV: air,
      uGust: gust,
    });
    gl.drawArraysInstanced(
      gl.TRIANGLE_STRIP,
      0,
      4,
      Math.floor(q * (4000 + 56000 * weather.snowfall ** 1.3)),
    );
    useProgram(programs.flake, {
      uBox: [18, 12, 18],
      uSz: 1 + 0.5 * weather.snowfall,
      uAl: 1,
      uVel: v,
      uAirV: air,
      uGust: gust,
    });
    gl.drawArraysInstanced(
      gl.TRIANGLE_STRIP,
      0,
      4,
      Math.floor(q * (2500 + 60000 * weather.snowfall ** 1.5)),
    );
  }
  gl.disable(gl.BLEND);
  bindTexture(UNITS.uBloom, targets.out);
  let pw = w,
    ph = h;
  for (const b of targets.bl) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, b.f);
    gl.viewport(0, 0, b.w, b.h);
    useProgram(programs.down, {
      uPx: [1 / pw, 1 / ph],
      uUp: 0,
    });
    drawQuad();
    bindTexture(UNITS.uBloom, b.t);
    pw = b.w;
    ph = b.h;
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  for (let i = targets.bl.length - 1; i > 0; i--) {
    const s = targets.bl[i],
      d = targets.bl[i - 1];
    bindTexture(UNITS.uBloom, s.t);
    gl.bindFramebuffer(gl.FRAMEBUFFER, d.f);
    gl.viewport(0, 0, d.w, d.h);
    useProgram(programs.down, {
      uPx: [1 / s.w, 1 / s.h],
      uUp: 1,
    });
    drawQuad();
  }
  gl.disable(gl.BLEND);
  bindTexture(UNITS.uBloom, targets.bl[0].t);
  bindTexture(UNITS.uCol, targets.out);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, w, h);
  useProgram(programs.final);
  drawQuad();
  previousView = vp;
  frame++;
}

let slowFrames = 0,
  quickFrames = 0,
  scaleLimit = 1;

export function adaptResolution(ms) {
  // trade resolution for smoothness, and remember a level that proved too slow
  slowFrames = ms > 24 ? slowFrames + 1 : Math.max(0, slowFrames - 0.5);
  quickFrames = ms < 18.5 ? quickFrames + 1 : 0;
  if (slowFrames > 24 && scale > 0.4) {
    scaleLimit = scale - 0.02;
    scale = Math.max(0.4, scale - 0.1);
    slowFrames = quickFrames = 0;
  } else if (quickFrames > 360 && scale + 0.1 <= scaleLimit) {
    scale += 0.1;
    quickFrames = 0;
  }
}
