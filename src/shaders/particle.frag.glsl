varying vec3 vColor;
uniform float uIntensity;

void main() {
  vec2 c = gl_PointCoord - vec2(0.5);
  float d = length(c);
  float falloff = smoothstep(0.5, 0.0, d);
  float alpha = falloff * uIntensity;
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(vColor * falloff, alpha);
}
