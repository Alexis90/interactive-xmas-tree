import { describe, it, expect } from 'vitest';
import { sampleTextPoints } from './text-formation';

describe('sampleTextPoints', () => {
  it('empty string → all zeros (Review Focus #4)', () => {
    const r = sampleTextPoints('', 100, { width: 10, height: 2 });
    expect(r.length).toBe(300);
    expect(Array.from(r).every((v) => v === 0)).toBe(true);
  });

  it('whitespace-only string → all zeros (I4)', () => {
    const r = sampleTextPoints('   \t\n ', 100, { width: 10, height: 2 });
    expect(Array.from(r).every((v) => v === 0)).toBe(true);
  });

  it('fits a long string inside the bounds (Review Focus #4)', () => {
    const r = sampleTextPoints('a'.repeat(200), 1000, { width: 10, height: 2 });
    let maxX = -Infinity;
    for (let i = 0; i < r.length; i += 3) maxX = Math.max(maxX, r[i]);
    expect(maxX).toBeLessThanOrEqual(5.0);
  });

  it('normal greeting produces points within bounds', () => {
    const r = sampleTextPoints('Thank you for a wonderful year', 2000, { width: 10, height: 2 });
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < r.length; i += 3) {
      minY = Math.min(minY, r[i + 1]);
      maxY = Math.max(maxY, r[i + 1]);
    }
    expect(maxY - minY).toBeLessThanOrEqual(2.0);
  });
});
