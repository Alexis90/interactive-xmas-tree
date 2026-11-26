const TORNADO_MAX_Y = 5.4;

export function tornadoPoints(count: number): Float32Array {
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const y = Math.random() * TORNADO_MAX_Y;
    const yNorm = y / TORNADO_MAX_Y;
    const radius = 0.6 + yNorm * 2.6;
    const theta = Math.random() * Math.PI * 2 + y * 2.2;
    const r = radius * Math.sqrt(Math.random());
    out[i * 3] = Math.cos(theta) * r;
    out[i * 3 + 1] = y;
    out[i * 3 + 2] = Math.sin(theta) * r;
  }
  return out;
}
