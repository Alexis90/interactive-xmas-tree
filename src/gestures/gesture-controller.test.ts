import { describe, it, expect, vi, afterEach } from 'vitest';
import { loadGestureController } from './gesture-controller';

describe('gesture controller', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('resolves to a noop disposer if getUserMedia rejects', async () => {
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: () => Promise.reject(new Error('denied')) },
      configurable: true,
    });
    const onPinch = vi.fn();
    const g = await loadGestureController(onPinch);
    expect(typeof g.dispose).toBe('function');
    g.dispose();
    expect(onPinch).not.toHaveBeenCalled();
  });

  it('resolves to a noop disposer if mediaDevices is undefined', async () => {
    Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true });
    const onPinch = vi.fn();
    const g = await loadGestureController(onPinch);
    expect(typeof g.dispose).toBe('function');
    g.dispose();
    expect(onPinch).not.toHaveBeenCalled();
  });

  it('resolves to a noop disposer if MediaPipe import fails', async () => {
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: () => Promise.resolve({ getTracks: () => [] } as unknown as MediaStream) },
      configurable: true,
    });
    // Simulate the CDN script failing to load instead of hitting the network.
    const realAppend = document.head.appendChild.bind(document.head);
    vi.spyOn(document.head, 'appendChild').mockImplementation(<T extends Node>(node: T): T => {
      if (node instanceof HTMLScriptElement) {
        queueMicrotask(() => node.onerror?.(new Event('error')));
        return node;
      }
      return realAppend(node);
    });
    const onPinch = vi.fn();
    const g = await loadGestureController(onPinch);
    expect(typeof g.dispose).toBe('function');
    g.dispose();
    expect(onPinch).not.toHaveBeenCalled();
  });
});
