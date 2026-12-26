import './textures.js';
import {
  SCRATCH_UNIT,
  UNITS,
  bindTexture,
  createFramebuffer,
  createProgram,
  createTexture,
  gl,
  uniforms,
  useProgram,
} from './gl.js';
import { MAP_SIZE, TEXEL } from './snow.js';
import { updateInstances } from './meshes.js';
import { treeMeshes } from './treeModels.js';

export const programs = {
  env: createProgram(null, 'sky.frag'),
  land: createProgram('terrain.vert', 'terrain.frag'),
  landSh: createProgram('terrain.vert', null),
  tree: createProgram('tree.vert', 'tree.frag'),
  treeSh: createProgram('tree.vert', 'tree.frag', '#define SHADOW\n'),
  treeImp: createProgram('tree.vert', 'tree.frag', '#define IMP\n'),
  imp: createProgram('far-tree.vert', 'far-tree.frag'),
  prop: createProgram('prop.vert', 'prop.frag'),
  hands: createProgram(null, 'hands.frag'),
  comp: createProgram(null, 'composite.frag'),
  taa: createProgram(null, 'temporal.frag'),
  flake: createProgram('flake.vert', 'flake.frag'),
  puff: createProgram('powder.vert', 'powder.frag'),
  down: createProgram(null, 'bloom.frag'),
  final: createProgram(null, 'final.frag'),
};

export const emptyVao = gl.createVertexArray();

export const drawQuad = () => {
  gl.bindVertexArray(emptyVao);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
};

Object.assign(uniforms, {
  uMap: MAP_SIZE,
  uTexel: TEXEL,
  uT: 0,
  uFr: 0,
  uCam: [0, 0, 0],
  uWind: [0.6, 0.25],
  uTan: [1, 1],
  uSph: new Float32Array(64),
  uCap: new Float32Array(64),
  uSN: 0,
  uCN: 0,
  uSMr: 520,
});

// far trees are pictures of the near ones
{
  const a = createTexture(UNITS.uImpA, 1536, 1024, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null),
    n = createTexture(UNITS.uImpN, 1536, 1024, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null),
    d = createTexture(
      SCRATCH_UNIT,
      1536,
      1024,
      gl.DEPTH_COMPONENT24,
      gl.DEPTH_COMPONENT,
      gl.UNSIGNED_INT,
      null,
      {
        near: true,
      },
    );
  bindTexture(UNITS.uImpA, null);
  bindTexture(UNITS.uImpN, null);
  createFramebuffer([a, n], d);
  gl.clearColor(0, 0, 0, 0);
  gl.viewport(0, 0, 1536, 1024);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);
  const m = new Float32Array([
    1 / 3.2,
    0,
    0,
    0,
    0,
    2 / 10.8,
    0,
    0,
    0,
    0,
    -0.1,
    0,
    0,
    -1 + 0.4 / 10.8,
    0,
    1,
  ]);
  for (let k = 0; k < 3; k++) {
    gl.viewport(k * 512, 0, 512, 1024);
    useProgram(programs.treeImp, {
      uMat: m,
      uCam: [0, 5, 99],
    });
    updateInstances(treeMeshes[k], new Float32Array([0, 0, 0, 1, 1, 0, 1, 0]));
    gl.bindVertexArray(treeMeshes[k].vao);
    gl.drawElementsInstanced(gl.TRIANGLES, treeMeshes[k].n, gl.UNSIGNED_INT, 0, 1);
  }
  for (const [u, t] of [
    [UNITS.uImpA, a],
    [UNITS.uImpN, n],
  ]) {
    bindTexture(u, t);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }
}
