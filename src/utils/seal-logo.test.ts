import { describe, it, expect } from 'vitest';
import { resolveLogoSource } from './seal-logo';

describe('resolveLogoSource', () => {
  it('passes URLs and paths through', () => {
    expect(resolveLogoSource('https://cdn.example.com/logo.svg')).toBe('https://cdn.example.com/logo.svg');
    expect(resolveLogoSource(' ./assets/logo.svg ')).toBe('./assets/logo.svg');
  });

  it('turns raw SVG markup into a data URL', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><circle r="1"/></svg>';
    const out = resolveLogoSource(svg);
    expect(out.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true);
    expect(decodeURIComponent(out.split(',')[1])).toBe(svg);
  });

  it('accepts markup with an XML prolog', () => {
    expect(resolveLogoSource('<?xml version="1.0"?>\n<svg></svg>').startsWith('data:image/svg+xml')).toBe(true);
  });
});
