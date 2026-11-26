varying vec3 vColor;
varying float vIntensity;

void main() {
  vec2 c = gl_PointCoord - vec2(0.5);
  float d = length(c);
  float core = smoothstep(0.5, 0.0, d);
  float halo = smoothstep(0.5, 0.15, d) * 0.6;
  float alpha = (core * 0.9 + halo) * vIntensity;
  if (alpha < 0.01) discard;
  vec3 rgb = vColor * (core * 1.2 + halo * 0.6) * (0.8 + 0.5 * vIntensity);
  gl_FragColor = vec4(rgb, alpha);
}
