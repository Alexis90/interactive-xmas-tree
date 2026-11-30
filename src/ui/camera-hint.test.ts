import { describe, it, expect, vi, afterEach } from 'vitest';
import { CameraHint } from './camera-hint';

afterEach(() => {
  vi.useRealTimers();
});

describe('CameraHint', () => {
  it('starts hidden and shows prompt copy on demand', () => {
    const host = document.createElement('div');
    const hint = new CameraHint(host);
    const root = host.querySelector('.cam-hint') as HTMLElement;
    expect(root.hidden).toBe(true);
    hint.show('prompt');
    expect(root.hidden).toBe(false);
    expect(hint.current()).toBe('prompt');
    expect(root.textContent).toContain('Allow your camera');
  });

  it('auto-hides the denied hint after a while', () => {
    vi.useFakeTimers();
    const host = document.createElement('div');
    const hint = new CameraHint(host);
    hint.show('denied');
    expect(host.textContent).toContain('address bar');
    vi.advanceTimersByTime(15000);
    expect(hint.current()).toBeNull();
  });

  it('hides when the close button is clicked and is removed on dispose', () => {
    const host = document.createElement('div');
    const hint = new CameraHint(host);
    hint.show('prompt');
    (host.querySelector('.cam-hint-close') as HTMLButtonElement).click();
    expect(hint.current()).toBeNull();
    hint.dispose();
    expect(host.querySelector('.cam-hint')).toBeNull();
  });
});
