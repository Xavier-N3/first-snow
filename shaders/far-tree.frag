in vec2 vUv;
in vec3 vW, vR;
flat in float vK;
uniform sampler2D uImpA, uImpN;
out vec4 o;
void main() {
  vec2 u = vec2((clamp(vUv.x, 0.01, 0.99) + vK) / 3.0, vUv.y);
  vec4 a = texture(uImpA, u);
  vec2 g = fwidth(vUv) * vec2(512, 1024);
  if (a.a * (1.0 + max(0.0, log2(max(g.x, g.y))) * 0.2) < mix(0.5, ign(gl_FragCoord.xy), 0.8))
    discard;
  vec4 t = texture(uImpN, u);
  vec3 n = t.xyz * 2.0 - 1.0,
    F = vec3(-vR.z, 0, vR.x),
    N = normalize(vR * n.x + vec3(0, n.y, 0) + F * n.z);
  vec3 al = a.rgb / max(a.a, 0.2);
  float ao = mix(0.35, 1.0, vUv.y) * (0.4 + 0.6 * t.a);
  float sh = smTap(vW + uL * 0.6);
  o = vec4(
    al /
      PI *
      (uLc * max((dot(N, uL) + 0.35) / 1.82, 0.0) * sh * mix(0.5, 1.0, vUv.y) + irr(N) * ao),
    1
  );
}
