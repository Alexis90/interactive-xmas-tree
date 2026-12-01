import { describe, it, expect } from 'vitest';
import { sampleTextPoints, layoutText, tokenize } from './text-formation';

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

describe('layoutText (wrapping)', () => {
  // Monospace stand-in: each character is 0.5em wide.
  const measure = (s: string, size: number): number => s.length * 0.5 * size;

  it('keeps a short sentence on one line in a wide box', () => {
    const { lines } = layoutText('Merry Christmas', { width: 20, height: 2 }, measure, 1);
    expect(lines).toEqual(['Merry Christmas']);
  });

  it('wraps a long sentence into balanced, centred lines in a narrow box', () => {
    const text = 'Alexis, thank you for a wonderful year';
    const { lines, fontSize } = layoutText(text, { width: 6, height: 3.3 }, measure, 0.8);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join(' ')).toBe(text);
    for (const l of lines) expect(measure(l, fontSize)).toBeLessThanOrEqual(6);
    expect(lines.length * fontSize * 1.22).toBeLessThanOrEqual(3.3 + 1e-9);
    // Balanced: no line is less than half as long as the longest.
    const lens = lines.map((l) => l.length);
    expect(Math.min(...lens)).toBeGreaterThanOrEqual(Math.max(...lens) / 2);
  });

  it('breaks Chinese between characters and keeps punctuation off line starts', () => {
    expect(tokenize('Alexis，感谢这美好的一年')).toEqual(['Alexis，', '感', '谢', '这', '美', '好', '的', '一', '年']);
    const { lines } = layoutText('Alexis，感谢这美好的一年', { width: 3, height: 4 }, measure, 0.6);
    expect(lines.length).toBeGreaterThan(1);
    for (const l of lines) expect(l.startsWith('，')).toBe(false);
  });
});

describe('sampleTextPoints in a narrow box', () => {
  it('keeps every point inside the bounds', () => {
    const bounds = { width: 5, height: 3.5 };
    const r = sampleTextPoints('Alexis, thank you for a wonderful year and a happy new one', 2000, bounds);
    for (let i = 0; i < r.length; i += 3) {
      expect(Math.abs(r[i])).toBeLessThanOrEqual(bounds.width / 2 + 1e-6);
      expect(Math.abs(r[i + 1])).toBeLessThanOrEqual(bounds.height / 2 + 1e-6);
    }
  });
});
