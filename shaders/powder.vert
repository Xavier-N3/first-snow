in vec4 iP, iQ;
out vec2 vQ;
out vec3 vC;
out float vA, vZ, vK, vS;
void main() {
  vec4 c = uVPn * vec4(iP.xyz, 1);
  float z = max(c.w, 0.05),
    pp = 1.0 / (uPix * z),
    R = max(iP.w * pp, 0.7);
  vec2 g = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  float a = iQ.z * 6.28;
  vQ = g;
  vK = iQ.y;
  vS = iQ.z;
  vZ = z;
  vA = iQ.x * min(1.0, pow(iP.w * pp / R, 2.0)) * smoothstep(0.1, 0.4, z);
  g = mat2(cos(a), sin(a), -sin(a), cos(a)) * g;
  vec3 V = normalize(uCam - iP.xyz);
  vC = uLc * smTap(iP.xyz) * (iQ.y > 0.5 ? 0.1 + hg(dot(-V, uL), 0.6) * 1.1 : 0.3) + uAmb * 1.05;
  gl_Position = c.w < 0.08 ? vec4(2, 2, 2, 1) : vec4(c.xy + g * R * 2.0 / uRes * c.w, c.zw);
}
