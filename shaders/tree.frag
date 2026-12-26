in vec3 vW, vN, vO;
in vec4 vU;
in float vLoad;
uniform sampler2D uLeaf;
#ifdef IMP
layout(location = 0) out vec4 o;
layout(location = 1) out vec4 oN;
#else
out vec4 o;
#endif
void main() {
  float m = vU.z,
    n = ign(gl_FragCoord.xy);
  vec3 N = normalize(vN),
    alb;
  #ifdef SHADOW
  n = 0.5;
  #endif
  float h = 0.0;
  if (m > 0.5 && m < 1.5) {
    vec4 t = texture(uLeaf, vec2(vU.x * 0.496 + 0.002, vU.y));
    vec2 g = fwidth(vU.xy) * 1024.0;
    float a = t.a * (1.0 + max(0.0, log2(max(g.x, g.y))) * 0.19);
    if (a < mix(0.5, n, 0.7)) discard;
    alb = t.rgb / max(t.a, 0.05);
  } else if (m > 1.5 && m < 2.5) {
    h = texture(uLeaf, vec2(vU.x * 0.496 + 0.502, vU.y)).r;
    if (h < mix(0.8, 0.3, vLoad) + (n - 0.5) * 0.06) discard;
  }
  #ifdef SHADOW
  o = vec4(1);
  #else
  vec3 to = uCam - vW;
  float dist = length(to);
  vec3 V = to / dist;
  if (dot(N, V) < 0.0 && m < 1.5) N = -N;
  float fz = texture(uNoise, vW.xz * 0.7 + vW.y * 0.4).b;
  if (m < 0.5) {
    float k = texture(uNoise, vec2(atan(vO.z, vO.x) * 0.5, vO.y * 0.35)).b;
    alb = mix(vec3(0.05, 0.036, 0.028), vec3(0.17, 0.135, 0.11), k * k * 1.4);
    alb = mix(alb, vec3(0.86), smoothstep(0.1, 0.35, N.x * 0.6 + k - 0.55) * 0.8);
  } else if (m > 2.5) alb = mix(vec3(0.3, 0.22, 0.11), vec3(0.5, 0.42, 0.27), vU.y);
  else if (m < 1.5)
    alb = mix(
      alb,
      vec3(0.8, 0.84, 0.88),
      smoothstep(0.45, 0.75, fz + 0.25 * vU.w + 0.1 * N.y) * 0.32 * vLoad
    );
  #ifdef IMP
  o = vec4(m > 1.5 ? vec3(0.9) : alb, 1);
  oN = vec4(N * 0.5 + 0.5, vU.w);
  #else
  float sh = smQuick(vW + N * 0.05 + uL * 0.12, n),
    ao = vU.w;
  if (m > 1.5 && m < 2.5) {
    N = bump(vW, N, min(h, 0.9) * 0.075 + fz * 0.035);
    o = vec4(snowLit(N, N, V, sh, ao, max(dist * uPix, 0.004), vW.xz + vW.y), 1);
    return;
  }
  float w = 0.5,
    nl = (dot(N, uL) + w) / ((1.0 + w) * (1.0 + w));
  vec3 c = alb / PI * (uLc * max(nl, 0.0) * sh + irr(N) * ao * ao);
  if (m > 0.5) c += alb * vec3(1.1, 1.2, 0.7) * uLc * sh * pow(sat(dot(-V, uL)), 4.0) * 0.12;
  o = vec4(c, 1);
  #endif
  #endif
}
