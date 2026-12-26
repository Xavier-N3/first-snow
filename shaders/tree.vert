in vec3 aP, aN;
in vec4 aU, iP, iR;
uniform mat4 uMat;
out vec3 vW, vN, vO;
out vec4 vU;
out float vLoad;
void main() {
  vec3 p = aP,
    n = aN;
  float m = aU.z;
  if (m > 1.5 && m < 2.5) p.y -= (1.0 - iR.z) * 0.05;
  float s =
    sin(uT * 1.1 + iR.w * 9.0 + p.y * 0.4) * 0.012 + sin(uT * 2.7 + iR.w * 5.0 + p.x * 2.0) * 0.005;
  p.x += s * p.y * 0.12 * (1.0 + length(uWind));
  if (m > 2.5) p.xz += s * p.y * 4.0;
  mat2 R = mat2(iR.x, iR.y, -iR.y, iR.x);
  p.xz = R * p.xz;
  n.xz = R * n.xz;
  vO = aP;
  vW = iP.xyz + p * iP.w;
  vN = n;
  vU = aU;
  vLoad = iR.z;
  gl_Position = uMat * vec4(vW, 1);
}
