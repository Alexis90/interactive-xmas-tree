import { describe, it, expect, vi } from 'vitest';
import { PhaseMachine } from './state-machine';

describe('PhaseMachine', () => {
  it('starts in envelope phase', () => {
    const m = new PhaseMachine();
    m.start();
    expect(m.current()).toBe('envelope');
  });

  it('advance() moves envelope → burst', () => {
    const m = new PhaseMachine();
    m.start();
    m.advance();
    expect(m.current()).toBe('burst');
  });

  it('auto-advances burst after its duration', () => {
    vi.useFakeTimers();
    const m = new PhaseMachine();
    m.start();
    m.advance();
    vi.advanceTimersByTime(2900);
    expect(m.current()).toBe('text');
    vi.useRealTimers();
  });

  it('pause() halts auto-advance; resume() continues (Review Focus #5)', () => {
    vi.useFakeTimers();
    const m = new PhaseMachine();
    m.start();
    m.advance();
    vi.advanceTimersByTime(1000);
    m.pause();
    vi.advanceTimersByTime(10_000);
    expect(m.current()).toBe('burst');
    m.resume();
    vi.advanceTimersByTime(1900);
    expect(m.current()).toBe('text');
    vi.useRealTimers();
  });

  it('onEnter fires with the matching phase', () => {
    const m = new PhaseMachine();
    const seen: string[] = [];
    m.onEnter('burst', () => seen.push('burst'));
    m.start();
    m.advance();
    expect(seen).toEqual(['burst']);
  });
});
