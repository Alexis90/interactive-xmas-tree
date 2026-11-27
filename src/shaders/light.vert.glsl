attribute vec3 color;
attribute float phase;
attribute float freq;
attribute float baseSize;
varying vec3 vColor;
varying float vIntensity;
uniform float uPixelRatio;
uniform float uTime;
uniform float uBrightnessMul;

void main() {
  vColor = color;
  float wave = 0.5 + 0.5 * sin(uTime * freq + phase);
  vIntensity = (0.18 + 0.82 * wave) * uBrightnessMul;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPos;
  float sizeBoost = 1.0 + 0.35 * (uBrightnessMul - 1.0);
  float size = baseSize * uPixelRatio * (350.0 / -mvPos.z) * (0.55 + 0.45 * wave) * sizeBoost;
  gl_PointSize = clamp(size, 2.0, 60.0);
}
