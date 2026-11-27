import { describe, it, expect, vi } from 'vitest';
import { GestureInterpreter, type Landmark, type TrackedHand } from './gesture-interpreter';

/** Build 21 landmarks with thumb tip (4) and index tip (8) around (x, y). */
function hand(id: string, x: number, y: number, pinched: boolean): TrackedHand {
  const landmarks: Landmark[] = Array.from({ length: 21 }, () => ({ x, y, z: 0 }));
  const gap = pinched ? 0.01 : 0.2;
  landmarks[4] = { x: x - gap / 2, y, z: 0 };
  landmarks[8] = { x: x + gap / 2, y, z: 0 };
  return { id, landmarks };
}

describe('GestureInterpreter', () => {
  it('fires onPinch once on the rising edge of a pinch', () => {
    const onPinch = vi.fn();
    const g = new GestureInterpreter({ onPinch });
    g.process([hand('R', 0.5, 0.5, false)], 0);
    g.process([hand('R', 0.5, 0.5, true)], 100);
    g.process([hand('R', 0.5, 0.5, true)], 200);
    g.process([hand('R', 0.5, 0.5, true)], 900);
    expect(onPinch).toHaveBeenCalledTimes(1);
  });

  it('one-hand pinch-drag orbits with mirrored x', () => {
    const onOrbit = vi.fn();
    const g = new GestureInterpreter({ onOrbit });
    g.process([hand('R', 0.5, 0.5, true)], 0);
    // Hand moves toward lower image x = user's right in a mirror view.
    g.process([hand('R', 0.4, 0.5, true)], 16);
    expect(onOrbit).toHaveBeenCalled();
    const [dx, dy] = onOrbit.mock.calls[0];
    expect(dx).toBeGreaterThan(0);
    expect(dy).toBeCloseTo(0);
  });

  it('does not orbit when the hand moves without pinching', () => {
    const onOrbit = vi.fn();
    const g = new GestureInterpreter({ onOrbit });
    g.process([hand('R', 0.5, 0.5, false)], 0);
    g.process([hand('R', 0.3, 0.3, false)], 16);
    expect(onOrbit).not.toHaveBeenCalled();
  });

  it('two-hand pinch spread zooms in, squeeze zooms out', () => {
    const onZoom = vi.fn();
    const onOrbit = vi.fn();
    const g = new GestureInterpreter({ onZoom, onOrbit });
    g.process([hand('L', 0.4, 0.5, true), hand('R', 0.6, 0.5, true)], 0);
    g.process([hand('L', 0.3, 0.5, true), hand('R', 0.7, 0.5, true)], 16);
    g.process([hand('L', 0.45, 0.5, true), hand('R', 0.55, 0.5, true)], 32);
    expect(onOrbit).not.toHaveBeenCalled();
    expect(onZoom.mock.calls[0][0]).toBeGreaterThan(1);
    expect(onZoom.mock.calls[onZoom.mock.calls.length - 1][0]).toBeLessThan(1);
  });

  it('zooms correctly when MediaPipe labels both hands with the same handedness', () => {
    const run = (labelA: string, labelB: string): number[] => {
      const onZoom = vi.fn();
      const g = new GestureInterpreter({ onZoom });
      [0.1, 0.2, 0.3, 0.35].forEach((half, i) => {
        g.process([hand(labelA, 0.5 - half, 0.5, true), hand(labelB, 0.5 + half, 0.5, true)], i * 16);
      });
      return onZoom.mock.calls.map((c) => c[0] as number);
    };
    const distinct = run('Left', 'Right');
    const collided = run('Right', 'Right');
    expect(distinct.length).toBeGreaterThan(1);
    expect(collided).toEqual(distinct);
  });

  it('reports active start/end and does not jump when switching modes', () => {
    const onActiveChange = vi.fn();
    const onOrbit = vi.fn();
    const g = new GestureInterpreter({ onActiveChange, onOrbit });
    g.process([hand('L', 0.2, 0.5, true), hand('R', 0.8, 0.5, true)], 0);
    // Drop to one hand far from where it was — must not emit a big orbit delta.
    g.process([hand('R', 0.8, 0.5, true)], 16);
    expect(onOrbit).not.toHaveBeenCalled();
    g.process([], 32);
    expect(onActiveChange.mock.calls).toEqual([[true], [false]]);
  });
});
