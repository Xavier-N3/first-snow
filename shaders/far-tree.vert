in vec4 iP, iR;
uniform mat4 uMat;
out vec2 vUv;
out vec3 vW, vR;
flat out float vK;
void main() {
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec3 f = normalize(vec3(uCam.x - iP.x, 0, uCam.z - iP.z));
  vR = vec3(f.z, 0, -f.x);
  vW = iP.xyz + vR * (q.x * 2.0 - 1.0) * 3.2 * iP.w + vec3(0, (q.y * 10.8 - 0.2) * iP.w, 0);
  vUv = q;
  vK = iR.w;
  gl_Position = uMat * vec4(vW, 1);
}
