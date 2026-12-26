in vec2 vUv;
out vec4 o;
uniform sampler2D uCol, uDep, uHist;
uniform float uReset;
vec3 tm(vec3 c) {
  c *= uExp;
  return c / (1.0 + lum(c));
}
vec3 im(vec3 c) {
  return c / max(1.0 - lum(c), 0.002) / uExp;
}
vec3 yc(vec3 c) {
  return vec3(dot(c, vec3(0.25, 0.5, 0.25)), c.r - c.b, c.g - 0.5 * (c.r + c.b));
}
vec3 rg(vec3 c) {
  float t = c.x - 0.5 * c.z,
    g = c.x + 0.5 * c.z;
  return vec3(t + 0.5 * c.y, g, t - 0.5 * c.y);
}
vec3 hist(vec2 uv) {
  vec2 p = uv * uRes,
    q = floor(p - 0.5) + 0.5,
    f = p - q,
    w0 = f * (-0.5 + f * (1.0 - 0.5 * f)),
    w1 = 1.0 + f * f * (-2.5 + 1.5 * f),
    w2 = f * (0.5 + f * (2.0 - 1.5 * f)),
    w3 = f * f * (-0.5 + 0.5 * f),
    w = w1 + w2;
  vec2 a = (q - 1.0) / uRes,
    b = (q + w2 / w) / uRes,
    c = (q + 2.0) / uRes;
  vec3 r =
    textureLod(uHist, b, 0.0).rgb * w.x * w.y +
    textureLod(uHist, vec2(b.x, a.y), 0.0).rgb * w.x * w0.y +
    textureLod(uHist, vec2(b.x, c.y), 0.0).rgb * w.x * w3.y +
    textureLod(uHist, vec2(a.x, b.y), 0.0).rgb * w0.x * w.y +
    textureLod(uHist, vec2(c.x, b.y), 0.0).rgb * w3.x * w.y;
  return max(r / (w.x * w.y + w.x * w0.y + w.x * w3.y + w0.x * w.y + w3.x * w.y), 0.0);
}
void main() {
  ivec2 ip = ivec2(gl_FragCoord.xy),
    mx = ivec2(uRes) - 1;
  vec4 c0 = texelFetch(uCol, ip, 0);
  vec3 a = vec3(0),
    b = vec3(0);
  float dm = 1.0;
  for (int y = -1; y < 2; y++)
    for (int x = -1; x < 2; x++) {
      ivec2 q = clamp(ip + ivec2(x, y), ivec2(0), mx);
      vec3 s = yc(tm(texelFetch(uCol, q, 0).rgb));
      a += s;
      b += s * s;
      dm = min(dm, texelFetch(uDep, q, 0).r);
    }
  a /= 9.0;
  vec3 sd = sqrt(max(b / 9.0 - a * a, 0.0));
  vec3 w = uCam + rayDir(vUv) * linZ(dm);
  vec4 p = uVPn * vec4(w, 1),
    q = uPVP * vec4(w, 1);
  vec2 v = (p.xy / p.w - q.xy / q.w) * 0.5;
  if (c0.a < 0.5) v = vec2(0);
  vec2 hu = vUv - v;
  float k = 0.065;
  if (uReset > 0.5 || any(lessThan(hu, vec2(0))) || any(greaterThan(hu, vec2(1)))) k = 1.0;
  k = max(k, min(length(v * uRes) * 0.006, 0.12));
  vec3 h = yc(tm(hist(hu)));
  vec3 lo = a - sd * 1.3,
    hi = a + sd * 1.3;
  vec3 ce = (lo + hi) * 0.5,
    ex = (hi - lo) * 0.5 + 1e-4,
    dv = h - ce,
    ts = abs(dv / ex);
  float mt = max(ts.x, max(ts.y, ts.z));
  if (mt > 1.0) h = ce + dv / mt;
  o = vec4(im(max(rg(mix(h, yc(tm(c0.rgb)), k)), 0.0)), c0.a);
}
