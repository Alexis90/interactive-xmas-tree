import { describe, it, expect } from 'vitest';
import { mountChristmasTree } from './mount';

describe('mountChristmasTree', () => {
  it('mounts and unmounts cleanly into an arbitrary div', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const handle = mountChristmasTree(host, { photos: [] });
    expect(host.querySelector('canvas')).not.toBeNull();
    handle.unmount();
    expect(host.querySelector('canvas')).toBeNull();
    document.body.removeChild(host);
  });

  it('merges partial opts with defaults', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const handle = mountChristmasTree(host, { greetingText: 'Hello world' });
    expect(host.querySelector('canvas')).not.toBeNull();
    handle.unmount();
    document.body.removeChild(host);
  });
});
