in vec2 vQ;
in vec3 vC;
in float vA, vZ;
out vec4 o;
uniform sampler2D uDep;
void main() {
  float r = length(vQ);
  if (r > 1.0 || linZ(texelFetch(uDep, ivec2(gl_FragCoord.xy), 0).r) < vZ) discard;
  o = vec4(vC, vA * smoothstep(1.0, 0.35, r));
}
