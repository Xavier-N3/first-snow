import { IS_TOUCH } from './page.js';
import {
  UNITS,
  bindTexture,
  createFramebuffer,
  createTexture,
  gl,
  uniforms,
  useProgram,
} from './gl.js';
import { cross, dot, lerp, luminance, normalize, smoothstep } from './math.js';
import { state, weather } from './state.js';
import { drawQuad, programs } from './programs.js';
import { drawTrees } from './trees.js';
import { drawLand } from './terrain.js';

const SHADOW_RES = IS_TOUCH ? 2048 : 4096;

const skyTexture = createTexture(UNITS.uEnvA, 256, 128, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null, {
  mip: true,
});

gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);

const skyTarget = createFramebuffer([skyTexture]);
const skyReadTarget = gl.createFramebuffer();

gl.bindFramebuffer(gl.FRAMEBUFFER, skyReadTarget);

gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, skyTexture, 3);

const shadowTexture = createTexture(
  UNITS.uSMd,
  SHADOW_RES,
  SHADOW_RES,
  gl.DEPTH_COMPONENT32F,
  gl.DEPTH_COMPONENT,
  gl.FLOAT,
  null,
  {
    near: true,
  },
);

bindTexture(UNITS.uSMc, shadowTexture);

const shadowTarget = createFramebuffer([], shadowTexture);

{
  const s = gl.createSampler();
  for (const [a, b] of [
    [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE],
    [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL],
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ])
    gl.samplerParameteri(s, a, b);
  gl.bindSampler(UNITS.uSMc, s);
}

function skyDirection(hour, dec) {
  const f = (47 * Math.PI) / 180,
    d = (dec * Math.PI) / 180,
    H = ((hour - 12) * Math.PI) / 12;
  return normalize([
    -Math.cos(d) * Math.sin(H),
    Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(H),
    -(Math.cos(f) * Math.sin(d) - Math.sin(f) * Math.cos(d) * Math.cos(H)),
  ]);
}

function transmittance(y, alt) {
  // what survives of sunlight after the air it crosses
  const Re = 6360e3,
    r0 = Re + alt,
    b = r0 * y,
    h = b * b - r0 * r0 + 6420e3 ** 2,
    t = -b + Math.sqrt(h),
    o = [0, 0, 0];
  if (y < 0 && r0 * r0 - b * b < (Re - 1500) ** 2) return [0, 0, 0];
  for (let i = 0; i < 48; i++) {
    const a = ((i + 0.5) / 48) * t,
      q = Math.max(0, Math.sqrt(r0 * r0 + a * a + 2 * a * b) - Re),
      d = t / 48;
    o[0] += Math.exp(-q / 8000) * d;
    o[1] += Math.exp(-q / 1200) * d;
    o[2] += Math.max(0, 1 - Math.abs(q - 25000) / 15000) * d;
  }
  return [
    [5.8e-6, 0.65e-6],
    [13.5e-6, 1.881e-6],
    [33.1e-6, 0.085e-6],
  ].map(([r, z]) => Math.exp(-(r * o[0] + 6.6e-6 * o[1] + z * o[2])));
}

const skyPixels = new Float32Array(32 * 16 * 4);

export function relight() {
  const sun = skyDirection(weather.hour, -14),
    moon = skyDirection(weather.hour + 12, 14),
    el = (Math.asin(sun[1]) * 180) / Math.PI,
    over = smoothstep(0.35, 0.95, weather.snowfall),
    night = smoothstep(-3, -11, el),
    byMoon = el < -3.2;
  const E0 = 20,
    M0 = 0.05 * smoothstep(-3, -9, el);
  uniforms.uSunD = sun;
  uniforms.uMoonD = moon;
  uniforms.uOver = over;
  uniforms.uNight = night;
  uniforms.uE0 = [E0, M0];
  const st = transmittance(sun[1], 300).map((v) => v * E0 * smoothstep(-1.3, 0.6, el));
  uniforms.uSunC = st;
  const L = byMoon ? moon : normalize([sun[0], Math.max(sun[1], 0.012), sun[2]]),
    mt = transmittance(moon[1], 300),
    clear = byMoon ? [0.55, 0.78, 1.2].map((c, i) => c * mt[i] * M0) : st;
  uniforms.uL = L;
  uniforms.uLc = clear.map((v) => v * (1 - over) ** 1.7 * (1 - 0.25 * weather.snowfall));
  uniforms.uCloudL = byMoon
    ? [0.72, 0.88, 1.12].map((c) => c * M0)
    : transmittance(sun[1], 4500).map((v) => v * E0 * smoothstep(-5, -1, el));
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND);
  bindTexture(UNITS.uEnvA, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, skyTarget);
  gl.viewport(0, 0, 256, 128);
  useProgram(programs.env);
  drawQuad();
  bindTexture(UNITS.uEnvA, skyTexture);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.bindFramebuffer(gl.FRAMEBUFFER, skyReadTarget);
  gl.readPixels(0, 0, 32, 16, gl.RGBA, gl.FLOAT, skyPixels);
  const dirs = [];
  let E = [0, 0, 0];
  for (let j = 0; j < 16; j++)
    for (let i = 0; i < 32; i++) {
      const v = (j + 0.5) / 16,
        e = (v * v * Math.PI) / 2,
        a = ((i + 0.5) / 32 - 0.5) * 2 * Math.PI,
        y = Math.sin(e),
        w = (((Math.cos(e) * Math.PI * v) / 16) * 2 * Math.PI) / 32,
        k = (j * 32 + i) * 4;
      dirs.push([Math.cos(e) * Math.cos(a), y, Math.cos(e) * Math.sin(a), w, k]);
      for (let c = 0; c < 3; c++) E[c] += skyPixels[k + c] * y * w;
    }
  const all = E.map((v, c) => v + clear[c] * Math.max(L[1], 0.02)),
    grey = luminance(all) * 0.42;
  uniforms.uOvC = [0.93, 0.98, 1.06].map(
    (t, c) => (lerp(grey * t, all[c] * 0.42, 0.35) * 9) / (7 * Math.PI),
  );
  const sh = new Float32Array(27),
    Y = (d) => [
      0.282095,
      0.488603 * d[1],
      0.488603 * d[2],
      0.488603 * d[0],
      1.092548 * d[0] * d[1],
      1.092548 * d[1] * d[2],
      0.315392 * (3 * d[2] * d[2] - 1),
      1.092548 * d[0] * d[2],
      0.546274 * (d[0] * d[0] - d[1] * d[1]),
    ],
    A = [
      Math.PI,
      (2 * Math.PI) / 3,
      (2 * Math.PI) / 3,
      (2 * Math.PI) / 3,
      Math.PI / 4,
      Math.PI / 4,
      Math.PI / 4,
      Math.PI / 4,
      Math.PI / 4,
    ],
    C = [0.282095, 0.488603, 0.488603, 0.488603, 1.092548, 1.092548, 0.315392, 1.092548, 0.546274];
  const sky = (c) => (d) =>
    lerp(skyPixels[d[4] + c], (uniforms.uOvC[c] * (1 + 2 * d[1])) / 3, over);
  let up = [0, 0, 0];
  for (let c = 0; c < 3; c++) for (const d of dirs) up[c] += sky(c)(d) * d[1] * d[3];
  const gnd = up.map(
    (u, c) =>
      (0.8 / Math.PI) * (u * 0.62 + uniforms.uLc[c] * Math.max(L[1], 0) * 0.6) * [0.93, 0.97, 1][c],
  );
  for (let c = 0; c < 3; c++)
    for (const d of dirs) {
      const s = sky(c)(d) * d[3],
        b = Y(d),
        g = gnd[c] * d[3],
        m = Y([d[0], -d[1], d[2]]);
      for (let i = 0; i < 9; i++) sh[i * 3 + c] += (b[i] * s + m[i] * g) * A[i] * C[i];
    }
  uniforms.uSH = sh;
  uniforms.uAmb = up.map((u, c) => ((u + gnd[c] * Math.PI) * 0.5) / Math.PI);
  const ref = luminance(up) + luminance(uniforms.uLc) * Math.max(L[1], 0.13);
  uniforms.uExp =
    ((4.7 * (1 - 0.1 * over)) / ref ** 0.84) *
    lerp(
      lerp(lerp(0.62, 1, smoothstep(0, 15, el)), 0.44, smoothstep(0, -5, el)),
      0.86,
      smoothstep(-6, -12, el),
    );
  uniforms.uTint = [1, 1, 1].map((v, c) =>
    lerp(v, [0.8, 0.97, 1.22][c], smoothstep(1, -5, el) * (1 - 0.45 * night)),
  );
  uniforms.uFog = 0.0003 + 0.015 * weather.snowfall ** 2.1;
  // sun shadow map; the frame squashes with the sun so evening shadows stay crisp
  const r = normalize(cross([0, 1, 0], L)),
    u = cross(L, r),
    sx = 66,
    sy = 66 * L[1] + 15,
    c = [0, 4, 0],
    z = uniforms.uSMr;
  uniforms.uSMs = [0.5 / sx, 0.5 / sy];
  const mk = (a, k, o) => [a[0] * k, a[1] * k, a[2] * k, -dot(a, c) * k + o],
    R = [mk(r, 0.5 / sx, 0.5), mk(u, 0.5 / sy, 0.5), mk(L, -1 / z, 0.5)],
    cl = [mk(r, 1 / sx, 0), mk(u, 1 / sy, 0), mk(L, -2 / z, 0)];
  const col = (q) =>
    new Float32Array([
      q[0][0],
      q[1][0],
      q[2][0],
      0,
      q[0][1],
      q[1][1],
      q[2][1],
      0,
      q[0][2],
      q[1][2],
      q[2][2],
      0,
      q[0][3],
      q[1][3],
      q[2][3],
      1,
    ]);
  uniforms.uSM = col(R);
  const mat = col(cl);
  bindTexture(UNITS.uSMd, null);
  bindTexture(UNITS.uSMc, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadowTarget);
  gl.viewport(0, 0, SHADOW_RES, SHADOW_RES);
  gl.enable(gl.DEPTH_TEST);
  gl.depthMask(true);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.POLYGON_OFFSET_FILL);
  gl.polygonOffset(1.5, 2);
  drawTrees(programs.treeSh, mat, false, true);
  gl.polygonOffset(3, 4);
  drawLand(programs.landSh, mat, 0, 0, 5, 8, -0.45);
  gl.disable(gl.POLYGON_OFFSET_FILL);
  bindTexture(UNITS.uSMd, shadowTexture);
  bindTexture(UNITS.uSMc, shadowTexture);
  state.skyDirty = false;
}
