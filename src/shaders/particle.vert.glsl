attribute vec3 color;
varying vec3 vColor;
uniform float uPixelRatio;
uniform float uSize;

void main() {
  vColor = color;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  float size = uSize * uPixelRatio * (300.0 / -mvPosition.z);
  gl_PointSize = clamp(size, 1.0, 64.0);
}
