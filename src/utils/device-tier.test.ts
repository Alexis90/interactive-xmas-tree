import { describe, it, expect } from 'vitest';
import { detectDeviceTier, particleBudget } from './device-tier';

describe('device tier', () => {
  it('reports desktop for wide + fine pointer', () => {
    expect(detectDeviceTier(1440, true)).toBe('desktop');
  });
  it('reports mobile for narrow viewport', () => {
    expect(detectDeviceTier(390, false)).toBe('mobile');
  });
  it('desktop budget is 3000..5000', () => {
    expect(particleBudget('desktop')).toEqual({ min: 3000, max: 5000 });
  });
  it('mobile budget is 800..1500', () => {
    expect(particleBudget('mobile')).toEqual({ min: 800, max: 1500 });
  });
});
