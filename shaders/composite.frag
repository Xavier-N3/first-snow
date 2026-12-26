in vec2 vUv;
out vec4 o;
uniform sampler2D uCol, uDep;
float fb(vec2 p) {
  return texture(uNoise, p).b * 0.52 +
  texture(uNoise, p * 2.13 + 0.17).b * 0.27 +
  texture(uNoise, p * 4.7 + 0.4).b * 0.14 +
  texture(uNoise, p * 11.0 + 0.7).b * 0.07;
}
vec3 sky(vec3 rd) {
  vec3 c = skyBase(rd, 0.0);
  float clr = 1.0 - uOver;
  float ms = dot(rd, uSunD),
    mm = dot(rd, uMoonD);
  c += uSunC * clr * (hg(ms, 0.985) * 0.012 + hg(ms, 0.9) * 0.006);
  if (uNight > 0.0) {
    vec3 q = rd * 150.0,
      h = hash3(floor(q));
    float s = smoothstep(0.34, 0.0, length(fract(q) - 0.5 - (h - 0.5) * 0.3)) * step(0.975, h.x);
    c +=
      mix(vec3(1.0, 0.8, 0.6), vec3(0.7, 0.85, 1.0), h.y) *
      s *
      (h.z * h.z * h.z + 0.05) *
      0.07 *
      uNight *
      clr *
      smoothstep(0.0, 0.2, rd.y);
    float r = acos(clamp(mm, -1.0, 1.0)) / 0.0085;
    if (r < 1.4) {
      vec3 u = normalize(cross(uMoonD, vec3(0, 1, 0)));
      vec2 k = vec2(dot(rd, u), dot(rd, cross(u, uMoonD))) * 30.0;
      c +=
        vec3(0.95, 0.97, 1.0) *
        smoothstep(1.05, 0.93, r) *
        (0.45 + 0.75 * texture(uNoise, k * 0.35 + 0.2).b) *
        0.22 *
        uNight *
        clr;
    }
    c += vec3(0.6, 0.75, 1.0) * hg(mm, 0.97) * 0.0001 * uNight * clr;
  }
  float disc = smoothstep(0.99994, 0.99998, ms);
  if (rd.y > 0.004) {
    vec2 p = rd.xz / (rd.y + 0.1) * 0.055 + uWind * uT * 0.0006;
    float cv = mix(0.4, 0.95, uOver),
      k = smoothstep(1.0 - cv, 1.35 - cv, fb(p));
    float k2 = smoothstep(1.0 - cv, 1.35 - cv, fb(p + uL.xz * 0.018));
    float lit = exp(-k2 * 2.2);
    vec3 cc =
      uCloudL * (lit * (0.07 + hg(dot(rd, uL), 0.6) * 0.7) + 0.02) + uAmb * (0.75 - 0.25 * k);
    cc = mix(cc, skyBase(rd, 2.0) * (1.08 - 0.35 * k), uOver);
    float a = k * smoothstep(0.004, 0.16, rd.y) * mix(0.9, 0.75, uOver);
    c = mix(c, cc, a);
    disc *= 1.0 - a;
  }
  return c + uSunC * disc * 220.0 * clr * clr;
}
void main() {
  vec4 s = texelFetch(uCol, ivec2(gl_FragCoord.xy), 0);
  if (s.a < 0.5) {
    o = s;
    return;
  }
  float d = texelFetch(uDep, ivec2(gl_FragCoord.xy), 0).r,
    z = linZ(d);
  vec3 r = rayDir(vUv);
  float L = length(r);
  vec3 rd = r / L;
  float dist = z * L;
  vec3 c = s.rgb;
  if (d >= 1.0) {
    c = sky(rd);
    dist = 9000.0;
  }
  // light shafts: march the view ray and ask, at every step, whether the sun reaches that bit of air
  float n = ign(gl_FragCoord.xy + 17.0),
    far = min(dist, 70.0),
    in_ = 0.0;
  for (int i = 0; i < 14; i++) {
    float a = (float(i) + n) / 14.0;
    vec3 p = uCam + rd * far * a * a;
    in_ += smTap(p) * 2.0 * a / 14.0 * exp(-uFog * far * a * a);
  }
  float mu = dot(rd, uL),
    ph = hg(mu, 0.72) * 0.6 + hg(mu, 0.2) * 0.4;
  float hf = d >= 1.0 ? exp(-max(rd.y, 0.0) * 22.0) : 1.0;
  float opt =
    uFog *
    min(dist, 4000.0) *
    exp(-max(rd.y * min(dist, 900.0), 0.0) / 160.0) *
    (d >= 1.0
      ? hf * 0.8
      : 1.0);
  float T = exp(-opt);
  vec3 fc = mix(
    uAmb,
    skyBase(normalize(vec3(rd.x, max(rd.y, 0.03), rd.z)), 3.0),
    1.0 - exp(-dist / 350.0)
  );
  c = c * T + fc * (1.0 - T);
  c += uLc * ph * in_ * far * (uFog * 0.55 + 0.0007);
  o = vec4(clamp(c, 0.0, 6e4), 1);
}
