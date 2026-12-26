import { gl } from './gl.js';

export function createMesh(v, ix, comps, inst, instSize) {
  // comps/inst: [[location,size],...]
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const add = (list, stride, div) => {
    let o = 0;
    for (const [l, n] of list) {
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, n, gl.FLOAT, false, stride * 4, o);
      if (div) gl.vertexAttribDivisor(l, 1);
      o += n * 4;
    }
  };
  if (v) {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    add(
      comps,
      comps.reduce((a, c) => a + c[1], 0),
    );
  }
  let n = 0;
  if (ix) {
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(ix), gl.STATIC_DRAW);
    n = ix.length;
  }
  let ib = null;
  if (inst) {
    ib = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, ib);
    gl.bufferData(gl.ARRAY_BUFFER, instSize, gl.DYNAMIC_DRAW);
    add(
      inst,
      inst.reduce((a, c) => a + c[1], 0),
      1,
    );
  }
  gl.bindVertexArray(null);
  return {
    vao,
    n,
    ib,
    verts: v ? v.length / comps.reduce((a, c) => a + c[1], 0) : 0,
  };
}

export function updateInstances(m, data) {
  gl.bindBuffer(gl.ARRAY_BUFFER, m.ib);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
}
