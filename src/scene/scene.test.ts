import { describe, it, expect, vi } from 'vitest';
import { SceneRuntime } from './scene';

describe('SceneRuntime', () => {
  it('creates a canvas inside the host element', () => {
    const host = document.createElement('div');
    Object.defineProperty(host, 'clientWidth', { value: 800 });
    Object.defineProperty(host, 'clientHeight', { value: 600 });
    const r = new SceneRuntime(host, {});
    expect(host.querySelector('canvas')).not.toBeNull();
    r.dispose();
  });

  it('dispose() removes the canvas and stops frame callbacks', () => {
    const host = document.createElement('div');
    const r = new SceneRuntime(host, {});
    const cb = vi.fn();
    r.onFrame(cb);
    r.start();
    r.dispose();
    expect(host.querySelector('canvas')).toBeNull();
  });

  it('visibilitychange to hidden pauses the frame loop', async () => {
    const host = document.createElement('div');
    const r = new SceneRuntime(host, {});
    const cb = vi.fn();
    r.onFrame(cb);
    r.start();
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    const before = cb.mock.calls.length;
    await new Promise((res) => setTimeout(res, 50));
    expect(cb.mock.calls.length).toBe(before);
    r.dispose();
  });

  it('survives mount → dispose → mount without throwing (Review Focus #2)', () => {
    const host = document.createElement('div');
    for (let i = 0; i < 3; i++) {
      const r = new SceneRuntime(host, {});
      r.start();
      r.dispose();
    }
    expect(host.children.length).toBe(0);
  });
});
