import { describe, it, expect } from 'vitest';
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
    expect(el.config.greetingText).toBe('Thank you for a wonderful year');
    expect(el.config.gestures).toBe(false);
    expect(el.config.autoplayMusic).toBe(true);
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
