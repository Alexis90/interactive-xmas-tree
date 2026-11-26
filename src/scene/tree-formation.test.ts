import { describe, it, expect } from 'vitest';
import { sampleTreePoints, generateBranchAnchors } from './tree-formation';

describe('tree formation', () => {
  it('samples N points inside the tree bounding cone', () => {
    const pts = sampleTreePoints(3000);
    expect(pts.length).toBe(9000);
    for (let i = 0; i < pts.length; i += 3) {
      const y = pts[i + 1];
      expect(y).toBeGreaterThanOrEqual(-0.1);
      expect(y).toBeLessThanOrEqual(5.5);
    }
  });

  it('is deterministic for the same count', () => {
    const a = sampleTreePoints(1000);
    const b = sampleTreePoints(1000);
    expect(Array.from(a)).toEqual(Array.from(b));
  });

  it('generates the requested number of anchors', () => {
    expect(generateBranchAnchors(40).length).toBe(40);
  });
});
