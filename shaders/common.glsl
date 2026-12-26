precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DShadow;
const float PI = 3.14159265;
uniform mat4 uVPn, uPVP, uSM;
uniform vec3 uCam, uCR, uCU, uCF, uL, uLc, uSunD, uSunC, uMoonD, uOvC, uCloudL, uAmb, uSH[9];
uniform float uT, uFr, uFog, uOver, uPix, uSMr, uNight, uTexel, uExp, uMap;
uniform vec3 uTint;
uniform vec2 uRes, uTan, uSMs, uWind;
uniform vec4 uSph[16], uCap[16];
uniform int uSN, uCN;
uniform sampler2D uBase, uFar, uSnow, uNoise, uSMd, uEnvA, uAct;
uniform sampler2DShadow uSMc;
float sat(float x) {
  return clamp(x, 0.0, 1.0);
}
float lum(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}
float ign(vec2 p) {
  p += 5.588238 * mod(uFr, 64.0);
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}
vec3 hash3(vec3 p) {
  p = fract(p * vec3(0.1031, 0.103, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
float corner(vec3 p) {
  return hash3(p).x;
}
float n3(vec3 p) {
  vec3 i = floor(p),
    f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(
      mix(corner(i + vec3(0)), corner(i + vec3(1, 0, 0)), f.x),
      mix(corner(i + vec3(0, 1, 0)), corner(i + vec3(1, 1, 0)), f.x),
      f.y
    ),
    mix(
      mix(corner(i + vec3(0, 0, 1)), corner(i + vec3(1, 0, 1)), f.x),
      mix(corner(i + vec3(0, 1, 1)), corner(i + vec3(1)), f.x),
      f.y
    ),
    f.z
  );
}
// irradiance arriving on a surface facing n, from sky plus snow bounce
vec3 irr(vec3 n) {
  return max(
    uSH[0] +
      uSH[1] * n.y +
      uSH[2] * n.z +
      uSH[3] * n.x +
      uSH[4] * n.x * n.y +
      uSH[5] * n.y * n.z +
      uSH[6] * (3.0 * n.z * n.z - 1.0) +
      uSH[7] * n.x * n.z +
      uSH[8] * (n.x * n.x - n.y * n.y),
    vec3(0)
  );
}
vec3 baseHG(vec2 p) {
  float k = smoothstep(200.0, 232.0, max(abs(p.x), abs(p.y)));
  vec3 a = k < 1.0 ? textureLod(uBase, p / 480.0 + 0.5, 0.0).xyz : vec3(0),
    b = k > 0.0 ? textureLod(uFar, p / 6144.0 + 0.5, 0.0).xyz : vec3(0);
  return mix(a, b, k);
}
float D(vec2 p) {
  return textureLod(uSnow, p / uMap + 0.5, 0.0).r;
}
// B-spline filtered depth, so texels never show as facets
float Dc(vec2 p) {
  float R = uMap / uTexel;
  vec2 u = (p / uMap + 0.5) * R - 0.5,
    i = floor(u),
    f = u - i,
    f2 = f * f,
    f3 = f2 * f;
  vec2 w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0,
    w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0,
    w3 = f3 / 6.0,
    w2 = 1.0 - w0 - w1 - w3,
    s0 = w0 + w1,
    s1 = w2 + w3;
  vec2 a = (i - 0.5 + w1 / s0) / R,
    b = (i + 1.5 + w3 / s1) / R;
  return s0.y *
    (s0.x * textureLod(uSnow, a, 0.0).r + s1.x * textureLod(uSnow, vec2(b.x, a.y), 0.0).r) +
  s1.y * (s0.x * textureLod(uSnow, vec2(a.x, b.y), 0.0).r + s1.x * textureLod(uSnow, b, 0.0).r);
}
vec3 toSM(vec3 p) {
  return (uSM * vec4(p, 1)).xyz;
}
float smTap(vec3 p) {
  vec3 q = toSM(p);
  if (any(greaterThan(abs(q - 0.5), vec3(0.495)))) return 1.0;
  return texture(uSMc, vec3(q.xy, q.z - 0.0004));
}
// tree and hill shadows: penumbra widens with the real distance to whatever blocks the sun
float smSoft(vec3 p, float n) {
  vec3 q = toSM(p);
  if (any(greaterThan(abs(q - 0.5), vec3(0.49)))) return 1.0;
  float bias = 0.00022,
    bd = 0.0,
    bc = 0.0;
  for (int i = 0; i < 6; i++) {
    float r = sqrt((float(i) + 0.5) / 6.0) * 0.32,
      a = float(i) * 2.39996 + n * 6.2832;
    float d = textureLod(uSMd, q.xy + vec2(cos(a), sin(a)) * r * uSMs, 0.0).r;
    if (d < q.z - bias) {
      bd += d;
      bc++;
    }
  }
  if (bc < 0.5) return texture(uSMc, vec3(q.xy, q.z - bias));
  float pen = clamp((q.z - bd / bc) * uSMr * 0.011, 0.022, 0.5),
    s = 0.0;
  for (int i = 0; i < 12; i++) {
    float r = sqrt((float(i) + 0.5) / 12.0) * pen,
      a = float(i) * 2.39996 + n * 6.2832;
    s += texture(uSMc, vec3(q.xy + vec2(cos(a), sin(a)) * r * uSMs, q.z - bias));
  }
  return s / 12.0;
}
float smQuick(vec3 p, float n) {
  vec3 q = toSM(p);
  if (any(greaterThan(abs(q - 0.5), vec3(0.49)))) return 1.0;
  float s = 0.0;
  for (int i = 0; i < 4; i++) {
    float r = sqrt((float(i) + 0.5) / 4.0) * 0.09,
      a = float(i) * 2.39996 + n * 6.2832;
    s += texture(uSMc, vec3(q.xy + vec2(cos(a), sin(a)) * r * uSMs, q.z - 0.00025));
  }
  return s * 0.25;
}
// rays from a surface point to the sun, against snowballs and the walker's own body
float rayBall(vec3 ro, vec3 rd, vec4 s) {
  vec3 oc = ro - s.xyz;
  float b = -dot(oc, rd);
  if (b < 0.0) return 1.0;
  float w = b * 0.008 + 0.004;
  return smoothstep(-w, w, length(oc + rd * b) - s.w);
}
float rayCap(vec3 ro, vec3 rd, vec4 A, vec4 B) {
  vec3 ba = B.xyz - A.xyz,
    oa = ro - A.xyz;
  float oad = dot(oa, rd),
    dba = dot(rd, ba),
    bb = dot(ba, ba),
    oab = dot(oa, ba);
  vec2 th = vec2(-oad * bb + dba * oab, oab - oad * dba) / max(bb - dba * dba, 1e-5);
  th.x = max(th.x, 0.0001);
  th.y = clamp(th.y, 0.0, 1.0);
  float w = th.x * 0.009 + 0.006;
  return smoothstep(-w, w, length(A.xyz + ba * th.y - ro - rd * th.x) - A.w);
}
float rayObjects(vec3 p) {
  float s = 1.0;
  for (int i = 0; i < uSN; i++) s = min(s, rayBall(p, uL, uSph[i]));
  for (int i = 0; i < uCN; i++) s *= rayCap(p, uL, uCap[i * 2], uCap[i * 2 + 1]);
  return s;
}
float ballAO(vec3 p, vec3 N) {
  float a = 1.0;
  for (int i = 0; i < uSN; i++) {
    vec3 d = uSph[i].xyz - p;
    float l = length(d),
      h = l / uSph[i].w;
    a *= 1.0 - sat(dot(N, d / l) * 0.8 + 0.2) / max(h * h, 1.0);
  }
  return a;
}
float glints(vec2 u, vec3 N, vec3 H, float px) {
  float lod = max(log2(px * 1.5 / 0.0022), 0.0),
    l0 = floor(lod),
    s = 0.0;
  for (int i = 0; i < 2; i++) {
    float c = 0.0022 * exp2(l0 + float(i));
    vec2 g = u / c,
      id = floor(g);
    vec3 h = hash3(vec3(id, l0 + float(i) + 7.0)),
      h2 = hash3(vec3(id.yx, l0 + float(i) + 31.0));
    float d = length(fract(g) - 0.5 - (h.xy - 0.5) * 0.5);
    vec3 n = normalize(N + (h2 - 0.5) * 1.5);
    s +=
      (i == 0
        ? 1.0 - fract(lod)
        : fract(lod)) *
      smoothstep(0.42, 0.12, d) *
      pow(sat(dot(n, H)), 700.0);
  }
  return s;
}
// snow: light sinks in and comes back out, losing red on the way, so shade and hollows go blue
vec3 snowLit(vec3 N, vec3 A, vec3 V, float sh, float ao, float px, vec2 gu) {
  const vec3 alb = vec3(0.9, 0.925, 0.95);
  vec3 w = vec3(0.1, 0.15, 0.24);
  vec3 dif =
    max((dot(N, uL) + w) / ((1.0 + w) * (1.0 + w)), 0.0) * pow(vec3(sh), vec3(1.2, 1.0, 0.82));
  vec3 c = alb / PI * (uLc * dif + irr(A) * ao / (1.0 - 0.68 * alb * (1.0 - ao)));
  float nv = sat(dot(N, V)),
    back = pow(sat(dot(-V, uL)), 5.0);
  c += uLc * sh * back * (1.0 - nv) * 0.1;
  vec3 H = normalize(V + uL);
  float nl = sat(dot(N, uL)),
    nh = sat(dot(N, H));
  float F = 0.02 + 0.98 * pow(1.0 - sat(dot(V, H)), 5.0);
  c += uLc * sh * nl * F * pow(nh, 14.0) * 0.35;
  if (px < 0.05)
    c += uLc * vec3(1.0, 0.98, 0.95) * sh * glints(gu, N, H, px) * 5.0 * smoothstep(0.05, 0.02, px);
  return c;
}
#ifdef FRAGMENT
vec3 bump(vec3 p, vec3 N, float h) {
  vec3 a = dFdx(p),
    b = dFdy(p),
    r1 = cross(b, N),
    r2 = cross(N, a);
  float d = dot(a, r1);
  return normalize(abs(d) * N - sign(d) * (dFdx(h) * r1 + dFdy(h) * r2) + N * 1e-12);
}
#endif
vec3 rayDir(vec2 uv) {
  vec2 n = (uv * 2.0 - 1.0) * uTan;
  return uCF + uCR * n.x + uCU * n.y;
}
float linZ(float d) {
  return 450.0 / (9000.0 - d * 8999.95);
}
vec3 skyBase(vec3 rd, float lod) {
  float y = clamp(rd.y, 0.0, 1.0);
  vec2 u = vec2(atan(rd.z, rd.x) / (2.0 * PI) + 0.5, sqrt(asin(y) / (PI * 0.5)));
  return mix(textureLod(uEnvA, u, lod).rgb, uOvC * (1.0 + 2.0 * y) / 3.0, uOver * 0.97);
}
float hg(float m, float g) {
  return (1.0 - g * g) / (4.0 * PI * pow(1.0 + g * g - 2.0 * g * m, 1.5));
}
