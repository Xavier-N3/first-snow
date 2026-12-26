in vec2 vQ;
in vec3 vC;
in float vA, vZ, vK, vS;
out vec4 o;
uniform sampler2D uDep;
void main() {
  float r = length(vQ),
    z = linZ(texelFetch(uDep, ivec2(gl_FragCoord.xy), 0).r);
  if (r > 1.0 || z < vZ) discard;
  float a =
    vK > 0.5
      ? pow(1.0 - r, 1.4) * (0.35 + 1.1 * texture(uNoise, vQ * 0.13 + vS).b) * sat((z - vZ) * 5.0)
      : smoothstep(1.0, 0.5, r + (texture(uNoise, vQ * 0.2 + vS).b - 0.5) * 0.9);
  o = vec4(vC, vA * a);
}
