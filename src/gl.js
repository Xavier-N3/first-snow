import { $, canvas } from './page.js';
import { source } from './shaders.js';

export const gl = canvas.getContext('webgl2', {
  antialias: false,
  alpha: false,
  depth: false,
  powerPreference: 'high-performance',
});

if (!gl || !gl.getExtension('EXT_color_buffer_float')) {
  $('go').textContent = 'This browser can’t draw the snow. Try Chrome or Edge on a computer.';
  throw Error('WebGL2 float targets missing');
}

export const FLOAT_LINEAR = !!gl.getExtension('OES_texture_float_linear');

export const UNITS = {
  uBase: 0,
  uFar: 1,
  uSnow: 2,
  uNoise: 3,
  uSMc: 4,
  uSMd: 5,
  uEnvA: 6,
  uLeaf: 7,
  uAct: 8,
  uImpA: 9,
  uImpN: 10,
  uCol: 11,
  uDep: 12,
  uHist: 13,
  uBloom: 14,
};

const SETTERS = {
  [gl.FLOAT]: (l, v) => gl.uniform1f(l, v),
  [gl.INT]: (l, v) => gl.uniform1i(l, v),
  [gl.FLOAT_VEC2]: (l, v) => gl.uniform2fv(l, v),
  [gl.FLOAT_VEC3]: (l, v) => gl.uniform3fv(l, v),
  [gl.FLOAT_VEC4]: (l, v) => gl.uniform4fv(l, v),
  [gl.FLOAT_MAT4]: (l, v) => gl.uniformMatrix4fv(l, false, v),
};

const ATTRIBUTES = {
  aP: 0,
  aN: 1,
  aU: 2,
  iP: 3,
  iR: 4,
  iA: 3,
  iB: 4,
  iC: 5,
  iD: 6,
  iQ: 4,
};

const QUAD_VERTEX =
  'out vec2 vUv;void main(){vUv=vec2(gl_VertexID&1,gl_VertexID>>1);gl_Position=vec4(vUv*2.-1.,0,1);}';

export function createProgram(vs, fs, def = '') {
  const p = gl.createProgram(),
    head = '#version 300 es\n' + def + source['common.glsl'];
  for (const [t, s] of [
    [gl.VERTEX_SHADER, vs ? source[vs] : QUAD_VERTEX],
    [gl.FRAGMENT_SHADER, fs ? source[fs] : 'void main(){}'],
  ]) {
    const sh = gl.createShader(t);
    gl.shaderSource(
      sh,
      head.replace('\n', '\n' + (t == gl.FRAGMENT_SHADER ? '#define FRAGMENT\n' : '')) + s,
    );
    gl.compileShader(sh);
    p['s' + t] = sh;
    gl.attachShader(p, sh);
  }
  for (const a in ATTRIBUTES)
    if ((vs ? source[vs] : '').includes(a)) gl.bindAttribLocation(p, ATTRIBUTES[a], a);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS))
    throw Error(
      (vs || 'quad') +
        '/' +
        fs +
        ' ' +
        gl.getProgramInfoLog(p) +
        gl.getShaderInfoLog(p['s' + gl.VERTEX_SHADER]) +
        gl.getShaderInfoLog(p['s' + gl.FRAGMENT_SHADER]),
    );
  const u = [];
  gl.useProgram(p);
  for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) {
    const a = gl.getActiveUniform(p, i),
      n = a.name.replace('[0]', ''),
      l = gl.getUniformLocation(p, a.name);
    if (n in UNITS) gl.uniform1i(l, UNITS[n]);
    else u.push([n, l, SETTERS[a.type]]);
  }
  return {
    p,
    u,
  };
}

export const uniforms = {};

export function useProgram(P, extra = {}) {
  gl.useProgram(P.p);
  for (const [n, l, f] of P.u) {
    const v = extra[n] ?? uniforms[n];
    if (v !== undefined) f(l, v);
  }
}

export function createTexture(
  unit,
  w,
  h,
  int,
  fmt,
  type,
  data,
  { mip = false, wrap = gl.CLAMP_TO_EDGE, near = false } = {},
) {
  const t = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, int, w, h, 0, fmt, type, data);
  const f = near ? gl.NEAREST : gl.LINEAR;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : f);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  if (mip) gl.generateMipmap(gl.TEXTURE_2D);
  return t;
}

export const bindTexture = (unit, t) => {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, t);
};

export function createFramebuffer(cols, depth) {
  const f = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  cols.forEach((t, i) =>
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0),
  );
  if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
  gl.drawBuffers(cols.length ? cols.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]);
  return f;
}

// spare texture unit for creating things
export const SCRATCH_UNIT = 15;
