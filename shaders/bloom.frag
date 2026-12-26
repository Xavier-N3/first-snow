in vec2 vUv;
out vec4 o;
uniform sampler2D uBloom;
uniform vec2 uPx;
uniform float uUp;
void main() {
  vec3 c = vec3(0);
  if (uUp < 0.5) {
    for (int i = 0; i < 4; i++)
      c +=
        min(textureLod(uBloom, vUv + uPx * (vec2(i & 1, i >> 1) * 2.0 - 1.0), 0.0).rgb, vec3(400)) *
        0.25;
  } else
    for (int y = -1; y < 2; y++)
      for (int x = -1; x < 2; x++)
        c +=
          textureLod(uBloom, vUv + uPx * vec2(x, y) * 1.2, 0.0).rgb *
          float((2 - abs(x)) * (2 - abs(y))) /
          16.0;
  o = vec4(c, 1);
}
