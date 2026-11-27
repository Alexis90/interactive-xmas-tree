import { describe, it, expect, vi } from 'vitest';
import { GestureInterpreter, isOpenPalm, isPointing, type Landmark } from './gesture-interpreter';
import { DwellSelector } from './dwell-selector';

const FINGERS = { index: [8, 6], middle: [12, 10], ring: [16, 14], pinky: [20, 18] } as const;
type Finger = keyof typeof FINGERS;

/**
 * Hand with wrist at (wx, wy), fingers pointing up the image. `ext` lists extended fingers;
 * the rest are curled (tip closer to the wrist than the PIP joint). The index tip sits at
 * (wx, wy - 0.25) when extended. Thumb tip is out to the side (no pinch).
 */
function pose(ext: Finger[], wx = 0.5, wy = 0.8): Landmark[] {
  const l: Landmark[] = Array.from({ length: 21 }, () => ({ x: wx, y: wy, z: 0 }));
  (Object.keys(FINGERS) as Finger[]).forEach((f, k) => {
    const [tip, pip] = FINGERS[f];
    const x = wx + (k - 1.5) * 0.03;
    l[pip] = { x, y: wy - 0.15, z: 0 };
    l[tip] = { x, y: wy - (ext.includes(f) ? 0.25 : 0.08), z: 0 };
  });
  l[8].x = wx; // keep the index tip directly above the wrist for easy cursor math
  l[4] = { x: wx - 0.2, y: wy - 0.1, z: 0 };
  return l;
}

const ALL: Finger[] = ['index', 'middle', 'ring', 'pinky'];

describe('pose detection', () => {
  it('recognises index pointing', () => {
    expect(isPointing(pose(['index']))).toBe(true);
    expect(isPointing(pose(ALL))).toBe(false);
    expect(isPointing(pose(['index', 'middle']))).toBe(false);
  });

  it('recognises an open palm', () => {
    expect(isOpenPalm(pose(ALL))).toBe(true);
    expect(isOpenPalm(pose(['index']))).toBe(false);
  });
});

describe('GestureInterpreter pointer', () => {
  it('emits a mirrored fingertip position while pointing, then null', () => {
    const onPoint = vi.fn();
    const g = new GestureInterpreter({ onPoint });
    // Fingertip at camera x = 0.3 → user sees it on the right side of the screen.
    g.process([{ landmarks: pose(['index'], 0.3, 0.8) }], 0);
    const p = onPoint.mock.calls[0][0];
    expect(p.x).toBeGreaterThan(0.5);
    expect(p.y).toBeGreaterThanOrEqual(0);
    expect(p.y).toBeLessThanOrEqual(1);
    g.process([{ landmarks: pose(ALL) }], 16);
    expect(onPoint).toHaveBeenLastCalledWith(null);
  });

  it('fires onOpenPalm once after the hold time', () => {
    const onOpenPalm = vi.fn();
    const g = new GestureInterpreter({ onOpenPalm });
    g.process([{ landmarks: pose(ALL) }], 0);
    g.process([{ landmarks: pose(ALL) }], 300);
    expect(onOpenPalm).not.toHaveBeenCalled();
    g.process([{ landmarks: pose(ALL) }], 600);
    g.process([{ landmarks: pose(ALL) }], 900);
    expect(onOpenPalm).toHaveBeenCalledTimes(1);
  });

  it('a brief open palm does not fire', () => {
    const onOpenPalm = vi.fn();
    const g = new GestureInterpreter({ onOpenPalm });
    g.process([{ landmarks: pose(ALL) }], 0);
    g.process([{ landmarks: pose(['index']) }], 200);
    g.process([{ landmarks: pose(ALL) }], 400);
    g.process([{ landmarks: pose(ALL) }], 700);
    expect(onOpenPalm).not.toHaveBeenCalled();
  });
});

describe('DwellSelector', () => {
  it('fires once after resting on the same target for the dwell time', () => {
    const d = new DwellSelector<number>(1000);
    expect(d.update(3, 0)).toEqual({ progress: 0, fire: false });
    expect(d.update(3, 500).progress).toBeCloseTo(0.5);
    expect(d.update(3, 1000)).toEqual({ progress: 1, fire: true });
    expect(d.update(3, 1500).fire).toBe(false);
  });

  it('restarts when the target changes or is lost', () => {
    const d = new DwellSelector<number>(1000);
    d.update(1, 0);
    d.update(2, 800);
    expect(d.update(2, 1200).fire).toBe(false);
    d.update(null, 1300);
    d.update(2, 1400);
    expect(d.update(2, 2400).fire).toBe(true);
  });
});
