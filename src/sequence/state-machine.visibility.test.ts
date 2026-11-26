import { describe, it, expect, vi } from 'vitest';
import { PhaseMachine } from './state-machine';
import { wireVisibilityToPhase } from './visibility-wire';

describe('wireVisibilityToPhase', () => {
  it('pauses the machine when the document hides, resumes when it shows (C1)', () => {
    vi.useFakeTimers();
    const m = new PhaseMachine();
    const unwire = wireVisibilityToPhase(m);
    m.start();
    m.advance();
    vi.advanceTimersByTime(500);

    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));

    vi.advanceTimersByTime(60_000);
    expect(m.current()).toBe('tornado');

    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));

    vi.advanceTimersByTime(4100);
    expect(m.current()).toBe('text');

    unwire();
    vi.useRealTimers();
  });
});
