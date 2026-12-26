in vec2 vUv;
out vec4 o;
uniform vec2 uE0;
const float Re = 6360e3,
  Ra = 6420e3;
const vec3 bR = vec3(5.8e-6, 13.5e-6, 33.1e-6),
  bO = vec3(0.65e-6, 1.881e-6, 0.085e-6);
const float bM = 6e-6;
vec2 rs(vec3 p, vec3 d, float R) {
  float b = dot(p, d),
    h = b * b - dot(p, p) + R * R;
  if (h < 0.0) return vec2(1e9, -1e9);
  h = sqrt(h);
  return vec2(-b - h, -b + h);
}
vec3 dens(float h) {
  h = max(h, 0.0);
  return vec3(exp(-h / 8000.0), exp(-h / 1200.0), max(0.0, 1.0 - abs(h - 25000.0) / 15000.0));
}
vec3 ext(vec3 d) {
  return bR * d.x + vec3(bM * 1.1) * d.y + bO * d.z;
}
vec3 scat(vec3 rd, vec3 s) {
  vec3 ro = vec3(0, Re + 300.0, 0);
  float t1 = rs(ro, rd, Ra).y,
    mu = dot(rd, s),
    tp = 0.0;
  vec3 od = vec3(0),
    A = vec3(0),
    B = vec3(0),
    M = vec3(0);
  for (int i = 0; i < 32; i++) {
    float a = (float(i) + 1.0) / 32.0,
      t = t1 * a * a,
      ds = t - tp;
    vec3 p = ro + rd * (t - ds * 0.5);
    tp = t;
    vec3 d = dens(length(p) - Re) * ds;
    od += d;
    float b = dot(p, s),
      lit = b > 0.0 ? 1.0 : smoothstep(-3000.0, 5000.0, sqrt(max(dot(p, p) - b * b, 0.0)) - Re);
    vec3 ol = vec3(0);
    float tl = rs(p, s, Ra).y / 10.0;
    for (int j = 0; j < 10; j++) ol += dens(length(p + s * tl * (float(j) + 0.5)) - Re) * tl;
    vec3 T = exp(-ext(od)),
      L = exp(-ext(ol)) * lit;
    A += d.x * T * L;
    B += d.y * T * L;
    M += (bR * d.x + bM * d.y) * T * exp(-ext(ol) * 0.35) * lit;
  }
  float g = 0.76;
  return A * bR * 0.0596831 * (1.0 + mu * mu) + B * bM * hg(mu, g) + M * 0.045;
}
void main() {
  float el = vUv.y * vUv.y * PI * 0.5,
    az = (vUv.x - 0.5) * 2.0 * PI;
  vec3 rd = vec3(cos(el) * cos(az), sin(el), cos(el) * sin(az));
  o = vec4(
    scat(rd, uSunD) * uE0.x +
      scat(rd, uMoonD) * uE0.y * vec3(0.8, 0.95, 1.15) +
      vec3(0.35, 0.5, 1.0) * 0.00045,
    1
  );
}
