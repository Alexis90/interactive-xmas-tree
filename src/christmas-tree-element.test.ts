import { describe, it, expect, vi } from 'vitest';
import '../src/index';

describe('<christmas-tree>', () => {
  it('upgrades and attaches a shadow root', () => {
    const el = document.createElement('christmas-tree');
    document.body.appendChild(el);
    expect(el.shadowRoot).not.toBeNull();
  });

  it('parses the photos attribute as a JSON array', () => {
    const el = document.createElement('christmas-tree') as any;
    el.setAttribute('photos', '["a.jpg","b.jpg"]');
    document.body.appendChild(el);
    expect(el.config.photos).toEqual(['a.jpg', 'b.jpg']);
  });

  it('applies defaults for unset attributes', () => {
    const el = document.createElement('christmas-tree') as any;
    document.body.appendChild(el);
    expect(el.config.greeting).toBeUndefined();
    expect(el.config.gestures).toBe(false);
    expect(el.config.autoplayMusic).toBe(true);
  });

  it('nudges the user to turn on sound until the mute toggle is used', () => {
    vi.useFakeTimers();
    const el = document.createElement('christmas-tree') as any;
    document.body.appendChild(el);
    const hint = el.shadowRoot.querySelector('.sound-hint') as HTMLElement;
    vi.advanceTimersByTime(1300);
    expect(el.muteButton.classList.contains('is-nudging')).toBe(true);
    expect(hint.classList.contains('is-visible')).toBe(true);
    el.muteButton.click();
    expect(el.muteButton.classList.contains('is-nudging')).toBe(false);
    expect(hint.classList.contains('is-visible')).toBe(false);
    vi.useRealTimers();
  });

  it('reads the full greeting attribute', () => {
    const el = document.createElement('christmas-tree') as any;
    el.setAttribute('greeting', 'Merry Christmas, Sam!');
    document.body.appendChild(el);
    expect(el.config.greeting).toBe('Merry Christmas, Sam!');
  });

  it('reads first-name and seal-logo attributes', () => {
    const el = document.createElement('christmas-tree') as any;
    el.setAttribute('first-name', 'Alice');
    el.setAttribute('seal-logo', '/logo.svg');
    document.body.appendChild(el);
    expect(el.config.firstName).toBe('Alice');
    expect(el.config.sealLogo).toBe('/logo.svg');
  });
});
