in vec2 vUv;
out vec4 o;
uniform mat4 uHM[2];
uniform vec4 uHeld;
uniform vec3 uLv;
uniform float uHSh, uCrumb;
float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}
float ell(vec3 p, vec3 r) {
  float a = length(p / r),
    b = length(p / (r * r));
  return a * (a - 1.0) / b;
}
float cap(vec3 p, vec3 a, vec3 b, float r) {
  p -= a;
  b -= a;
  return length(p - b * sat(dot(p, b) / dot(b, b))) - r;
}
float knit(vec3 p) {
  vec2 k = p.xz * vec2(150.0, 125.0);
  k.y += abs(fract(k.x) - 0.5) * 1.1;
  return (1.0 - pow(abs(fract(k.x * 2.0) - 0.5) * 2.0, 2.0)) *
  (1.0 - pow(abs(fract(k.y) - 0.5) * 2.0, 2.0));
}
vec2 mitt(vec3 p) {
  float d = ell(p - vec3(0, 0, -0.012), vec3(0.05, 0.031, 0.068));
  d = smin(d, ell(p - vec3(-0.002, -0.006, -0.08), vec3(0.045, 0.025, 0.056)), 0.045);
  d = smin(d, cap(p, vec3(0.03, -0.006, 0.012), vec3(0.062, -0.014, -0.038), 0.0185), 0.022);
  d -= 0.0011 * knit(p);
  float a = atan(p.y, p.x),
    c = length(p.xy * vec2(1, 1.12)) - 0.042 - 0.0022 * sin(a * 22.0);
  c = max(c, abs(p.z - 0.076) - 0.026);
  float s = cap(
    p,
    vec3(0, 0.0, 0.125),
    vec3(0, -0.02, 0.55),
    0.053 + 0.025 * sat(p.z - 0.12) - 0.002 * sin(p.z * 70.0)
  );
  vec2 r = vec2(d, 1);
  if (c - 0.004 < r.x) r = vec2(c - 0.004, 2);
  if (s < r.x) r = vec2(s, 3);
  return r;
}
vec3 loc(int i, vec3 p) {
  vec3 q = (uHM[i] * vec4(p, 1)).xyz;
  q.x *= i == 0 ? -1.0 : 1.0;
  return q;
}
vec2 map(vec3 p) {
  vec2 r = mitt(loc(0, p)),
    b = mitt(loc(1, p));
  if (b.x < r.x) r = b;
  if (uHeld.w > 0.0) {
    float d = length(p - uHeld.xyz) - uHeld.w - (n3(p * 70.0) - 0.5) * 0.006;
    if (d < r.x) r = vec2(d, 4);
  }
  return r;
}
void main() {
  vec3 rd = normalize(vec3((vUv * 2.0 - 1.0) * uTan, -1.0));
  float t = 0.12;
  vec2 h;
  bool hit = false;
  for (int i = 0; i < 56; i++) {
    h = map(rd * t);
    if (h.x < 0.0007) {
      hit = true;
      break;
    }
    t += h.x * 0.85;
    if (t > 1.3) break;
  }
  if (!hit) discard;
  vec3 p = rd * t;
  vec2 e = vec2(0.0009, -0.0009);
  vec3 N = normalize(
    e.xyy * map(p + e.xyy).x +
      e.yyx * map(p + e.yyx).x +
      e.yxy * map(p + e.yxy).x +
      e.xxx * map(p + e.xxx).x
  );
  float sh = uHSh,
    l = 0.012;
  for (int i = 0; i < 9; i++) {
    sh = min(sh, 0.5 + map(p + uLv * l).x / (l * 0.12));
    l *= 1.45;
  }
  sh = sat(sh);
  float ao = sat(0.35 + 0.65 * map(p + N * 0.03).x / 0.03);
  vec3 Nw = uCR * N.x + uCU * N.y - uCF * N.z,
    V = -(uCR * rd.x + uCU * rd.y - uCF * rd.z);
  if (h.y > 3.5) {
    o = vec4(snowLit(Nw, Nw, V, sh, ao, 0.0012, p.xy * 1.7 + p.z), 0);
    return;
  }
  vec3 a = loc(0, p),
    b = loc(1, p),
    q = mitt(a).x < mitt(b).x ? a : b,
    al;
  if (h.y < 1.5) {
    float k = knit(q);
    float band =
      step(abs(q.z + 0.035), 0.011) * step(0.5, fract(q.x * 38.0 + step(0.0, q.z + 0.035) * 0.5));
    al = mix(vec3(0.42, 0.012, 0.02), vec3(0.8, 0.76, 0.7), band) * (0.45 + 0.7 * k);
  } else if (h.y < 2.5) al = vec3(0.36, 0.01, 0.017) * (0.6 + 0.4 * sin(atan(q.y, q.x) * 22.0));
  else al = vec3(0.028, 0.045, 0.085) * (0.85 + 0.3 * n3(q * 300.0));
  al = mix(
    al,
    vec3(0.85, 0.88, 0.92),
    smoothstep(0.7, 0.76, n3(q * 110.0) * 0.8 + 0.3 * n3(q * 330.0)) *
      min(uCrumb * 1.6, 1.0) *
      step(h.y, 2.5)
  );
  float w = 0.25,
    rim = pow(1.0 - sat(dot(N, -rd)), 3.0);
  o = vec4(
    al /
      PI *
      (uLc * max((dot(Nw, uL) + w) / ((1.0 + w) * (1.0 + w)), 0.0) * sh + irr(Nw) * ao) *
      (1.0 + rim * (h.y < 2.5 ? 1.6 : 0.3)),
    0
  );
}
