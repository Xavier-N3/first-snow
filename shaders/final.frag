in vec2 vUv;
out vec4 o;
uniform sampler2D uCol, uBloom;
vec3 film(vec3 v) {
  v =
    mat3(
      0.59719, 0.076  , 0.0284 ,
      0.35458, 0.90834, 0.13383,
      0.04823, 0.01566, 0.83777
    ) *
    v;
  v = (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081);
  v =
    mat3(
       1.60475, -0.10208, -0.00327,
      -0.53108,  1.10813, -0.07276,
      -0.07367, -0.00605,  1.07602
    ) *
    v;
  return pow(clamp(v, 0.0, 1.0), vec3(1.0 / 2.2));
}
void main() {
  vec2 e = 1.0 / uRes;
  vec3 c = textureLod(uCol, vUv, 0.0).rgb,
    b =
      (textureLod(uCol, vUv + vec2(e.x, 0), 0.0).rgb +
        textureLod(uCol, vUv - vec2(e.x, 0), 0.0).rgb +
        textureLod(uCol, vUv + vec2(0, e.y), 0.0).rgb +
        textureLod(uCol, vUv - vec2(0, e.y), 0.0).rgb) *
      0.25;
  c = max(c + clamp(c - b, -0.35 * c, 0.35 * c) * 0.55, 0.0);
  c = mix(c, textureLod(uBloom, vUv, 0.0).rgb / 5.0, 0.075);
  vec2 q = vUv - 0.5;
  c *= uTint * uExp * (1.0 - dot(q, q) * 0.38);
  c = max(mix(vec3(lum(c)), c, 1.16), 0.0);
  c = film(c);
  o = vec4(c + (hash3(vec3(gl_FragCoord.xy, mod(uFr, 97.0))).x - 0.5) * 0.011, 1);
}
