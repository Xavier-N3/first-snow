in vec3 vW;
out vec4 o;
void main() {
  vec3 p = vW,
    to = uCam - p;
  float dist = length(to),
    px = dist * uPix;
  vec3 V = to / dist,
    b = baseHG(p.xz);
  vec2 g = b.yz;
  float n = ign(gl_FragCoord.xy),
    d = 0.0,
    ao = 1.0,
    sun = 1.0,
    dirt = 0.0,
    rough = 0.0;
  // skip the traced rays where nobody has disturbed the snow
  if (dist < 45.0 && textureLod(uAct, p.xz / uMap + 0.5, 0.0).r > 0.0) {
    float e = max(uTexel, px * 0.7);
    d = Dc(p.xz);
    vec2 dg =
      vec2(
        Dc(p.xz + vec2(e, 0)) - Dc(p.xz - vec2(e, 0)),
        Dc(p.xz + vec2(0, e)) - Dc(p.xz - vec2(0, e))
      ) /
      (2.0 * e);
    p.y = b.x + d;
    rough = sat(abs(d) * 12.0 + length(dg) * 2.0);
    dirt = smoothstep(0.47, 0.54, -d);
    float occ = 0.0;
    for (int i = 0; i < 6; i++) {
      float a = (float(i) + n) * 1.0472;
      vec2 r = vec2(cos(a), sin(a));
      float mh = 0.0,
        l = 0.022 * (0.75 + 0.5 * n);
      for (int j = 0; j < 4; j++) {
        float h = D(p.xz + r * l) - d;
        mh = max(mh, h / sqrt(h * h + l * l));
        l *= 2.6;
      }
      occ += mh * mh;
    }
    ao = 1.0 - occ / 6.0;
    float hz = max(length(uL.xz), 0.02),
      t = 0.014 * (1.0 + 0.3 * n);
    vec2 r = uL.xz / hz;
    float slope = uL.y / hz - dot(g, r);
    for (int i = 0; i < 22; i++) {
      float h = D(p.xz + r * t) - d;
      sun = min(sun, 0.5 + (t * slope + 0.004 - h) / (t * 0.05 + 0.006));
      t *= 1.27;
    }
    sun = smoothstep(0.0, 1.0, sun);
    g += dg;
  }
  if (length(p.xz) > 330.0) {
    float q = smoothstep(330.0, 900.0, length(p.xz));
    g +=
      q *
      ((texture(uNoise, p.xz * 0.0023).xy - 0.5) * 1.1 +
        (texture(uNoise, p.zx * 0.0091).xy - 0.5) * 1.3 +
        (texture(uNoise, p.xz * 0.037).xy - 0.5) * 0.9);
  }
  vec2 gb = g;
  vec3 t1 = texture(uNoise, p.xz * 0.9).xyz - 0.5,
    t2 = texture(uNoise, p.zx * 0.21 + 0.3).xyz - 0.5,
    t3 = texture(uNoise, p.xz * 3.7).xyz - 0.5;
  g +=
    (texture(uNoise, p.xz * 0.047 + 0.6).xy - 0.5) * 0.16 +
    t2.xy * 0.22 +
    t1.xy * mix(0.15, 0.3, rough) +
    t3.xy * mix(0.12, 0.28, rough);
  vec3 N = normalize(vec3(-g.x, 1, -g.y)),
    Ng = normalize(vec3(-gb.x, 1, -gb.y));
  float sh = sun;
  if (sh > 0.001) sh *= smSoft(p + Ng * 0.03, n);
  if (dist < 60.0 && sh > 0.001) sh *= rayObjects(p + Ng * 0.004);
  if (dist < 60.0) ao *= ballAO(p, Ng);
  vec3 c = snowLit(N, normalize(N + vec3(0, 1.6, 0)), V, sh, ao, px, p.xz);
  if (dirt > 0.0) {
    float k = texture(uNoise, p.xz * 2.3).b;
    vec3 a = mix(vec3(0.07, 0.06, 0.035), vec3(0.16, 0.13, 0.07), k);
    c = mix(c, a / PI * (uLc * sat(dot(N, uL)) * sh + irr(N) * ao), dirt * 0.93);
  }
  float far = smoothstep(230.0, 420.0, length(p.xz));
  if (far > 0.0) {
    float k = texture(uNoise, p.xz * 0.0031).b + 0.5 * texture(uNoise, p.xz * 0.013).b,
      sl = length(gb);
    vec3 E = uLc * sat(dot(Ng, uL) * 0.8 + 0.2) + irr(Ng);
    float rock = smoothstep(0.62, 0.95, sl + k * 0.5 - 0.3),
      wood = smoothstep(1.02, 0.8, k) * smoothstep(330.0, 170.0, p.y + k * 120.0);
    c = mix(
      c,
      mix(vec3(0.16, 0.155, 0.16), vec3(0.045, 0.06, 0.055) + 0.1 * k, wood) / PI * E,
      max(rock * 0.8, wood * 0.86) * far
    );
  }
  o = vec4(c, 1);
}
