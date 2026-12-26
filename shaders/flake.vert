uniform vec3 uBox;
uniform float uSz, uAl;
uniform vec3 uVel, uAirV;
uniform vec2 uGust;
out vec2 vQ;
out vec3 vC;
out float vA, vZ;
void main() {
  vec3 h = hash3(vec3(gl_InstanceID, 3, 7)),
    k = hash3(vec3(gl_InstanceID, 11, 5));
  float sp = 0.65 + 0.75 * k.x;
  vec3 q = h * uBox;
  q.y -= uT * sp;
  q.xz += uGust * (0.75 + 0.5 * k.y);
  q.x += sin(uT * (0.5 + k.z) + h.x * 40.0) * 0.22;
  q.z += cos(uT * (0.4 + k.y) + h.z * 40.0) * 0.22;
  vec3 p = mod(q - uCam + uBox * 0.5, uBox) - uBox * 0.5,
    w = uCam + p;
  vec4 c = uVPn * vec4(w, 1);
  float z = max(c.w, 0.05),
    pp = 1.0 / (uPix * z);
  float r = mix(0.0024, 0.0075, k.z * k.z) * uSz * pp,
    coc = abs(1.0 / z - 1.0 / 5.0) * uRes.y * 0.0045,
    R = max(r, 0.62) + min(coc, uRes.y * 0.03);
  vec3 v = vec3(uAirV.x, -sp, uAirV.z) - uVel;
  vec2 sv = vec2(dot(v, uCR), dot(v, uCU)) * pp * 0.012;
  float sl = length(sv);
  vec2 dr = sl > 0.01 ? sv / sl : vec2(1, 0);
  sl = min(sl, R * 5.0);
  vec2 g = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  vQ = g;
  vec2 off = dr * g.x * (R + sl) + vec2(-dr.y, dr.x) * g.y * R;
  vA =
    min(1.0, r * r / (R * (R + sl)) * 2.3) *
    uAl *
    smoothstep(uBox.x * 0.5, uBox.x * 0.36, length(p.xz)) *
    smoothstep(0.12, 0.45, z);
  vec3 V = normalize(-p);
  float sh = smTap(w);
  vC = uLc * sh * (hg(dot(-V, uL), 0.55) * 2.6 + 0.16) + uAmb * 1.7;
  vZ = z;
  gl_Position =
    c.w < 0.08 || vA < 0.004
      ? vec4(2, 2, 2, 1)
      : vec4(c.xy + off * 2.0 / uRes * c.w, c.zw);
}
