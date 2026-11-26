attribute vec3 color;
attribute float phase;
attribute float freq;
attribute float baseSize;
varying vec3 vColor;
varying float vIntensity;
uniform float uPixelRatio;
uniform float uTime;

void main() {
  vColor = color;
  float wave = 0.5 + 0.5 * sin(uTime * freq + phase);
  vIntensity = 0.35 + 0.6 * wave;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPos;
  float size = baseSize * uPixelRatio * (350.0 / -mvPos.z) * (0.75 + 0.25 * wave);
  gl_PointSize = clamp(size, 2.0, 48.0);
}
