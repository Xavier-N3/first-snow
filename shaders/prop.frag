in vec3 vW, vO, vN;
flat in vec4 vD;
out vec4 o;
float lump(vec3 p, float s) {
  return n3(p * 2.3 + s) * 0.08 + n3(p * 6.1 + s) * 0.035;
}
void main() {
  vec3 N = normalize(vN),
    to = uCam - vW;
  float dist = length(to),
    n = ign(gl_FragCoord.xy);
  vec3 V = to / dist;
  float gy = vW.y - baseHG(vW.xz).x - D(vW.xz),
    ao = mix(1.0, smoothstep(-0.05, 0.5, gy / max(vD.y, 0.1)), sat(0.5 - N.y * 0.6));
  float sh = smSoft(vW + N * 0.03, n);
  for (int i = 0; i < uSN; i++)
    if (length(vW - uSph[i].xyz) > uSph[i].w * 1.12) sh *= rayBall(vW, uL, uSph[i]);
  for (int i = 0; i < uCN; i++) sh *= rayCap(vW, uL, uCap[i * 2], uCap[i * 2 + 1]);
  for (int i = 0; i < uSN; i++) {
    vec3 d = uSph[i].xyz - vW;
    float l = length(d),
      h = l / uSph[i].w;
    if (h > 1.12) ao *= 1.0 - sat(dot(N, d / l)) / max(h * h, 1.0);
  }
  if (vD.x < 0.5) {
    float r = vD.y;
    vec3 q = vO * r;
    N = bump(vW, N, (lump(vO, vD.z) + 0.0) * r + n3(q * 55.0) * 0.007 + n3(q * 130.0) * 0.003);
    o = vec4(
      snowLit(
        N,
        N,
        V,
        sh,
        ao,
        dist * uPix,
        abs(vO.y) > 0.7
          ? q.xz
          : vec2(atan(vO.z, vO.x) * r, q.y)
      ),
      1
    );
    return;
  }
  float k = n3(vO * vec3(9, 3, 9) + vD.z);
  vec3 a =
    vD.x < 1.5
      ? vec3(0.018)
      : vD.x < 2.5
        ? mix(vec3(0.75, 0.21, 0.03), vec3(0.9, 0.34, 0.06), k)
        : vD.x < 3.5
          ? mix(vec3(0.07, 0.045, 0.03), vec3(0.2, 0.14, 0.1), k)
          : vec3(0.5, 0.02, 0.03) * (0.7 + 0.5 * step(0.5, fract(atan(vO.z, vO.x) * 14.0)));
  vec3 H = normalize(V + uL);
  float nl = sat(dot(N, uL));
  o = vec4(
    a / PI * (uLc * nl * sh + irr(N) * ao) + uLc * sh * nl * pow(sat(dot(N, H)), 30.0) * 0.05,
    1
  );
}
