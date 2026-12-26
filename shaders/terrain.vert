in vec2 aP;
uniform mat4 uMat;
uniform float uS, uYo;
uniform vec2 uC, uEye;
out vec3 vW;
void main() {
  vec2 w = uC + aP * uS,
    d = abs(w - uEye) / (uS * 80.0);
  float m = sat((max(d.x, d.y) - 0.72) / 0.2);
  w -= fract(aP * 0.5) * 2.0 * uS * m;
  vW = vec3(w.x, baseHG(w).x + uYo, w.y);
  if (uS < 1.0) vW.y += Dc(w);
  gl_Position = uMat * vec4(vW, 1);
}
