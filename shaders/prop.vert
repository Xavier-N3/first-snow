in vec3 aP, aN;
in vec4 iA, iB, iC, iD;
uniform mat4 uMat;
out vec3 vW, vO, vN;
flat out vec4 vD;
float lump(vec3 p, float s) {
  return n3(p * 2.3 + s) * 0.08 + n3(p * 6.1 + s) * 0.035 - 0.0575;
}
void main() {
  vec3 p = aP;
  if (iD.x < 0.5) p *= 1.0 + lump(p, iD.z);
  vec4 q = vec4(p, 1);
  vW = vec3(dot(iA, q), dot(iB, q), dot(iC, q));
  vN = vec3(dot(iA.xyz, aN), dot(iB.xyz, aN), dot(iC.xyz, aN));
  vO = aP;
  vD = iD;
  gl_Position = uMat * vec4(vW, 1);
}
