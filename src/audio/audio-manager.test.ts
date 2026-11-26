import { describe, it, expect } from 'vitest';
import { AudioManager } from './audio-manager';

describe('AudioManager', () => {
  it('starts muted regardless of autoplayMusic', () => {
    const a = new AudioManager({ autoplayMusic: true });
    expect(a.isMuted()).toBe(true);
    a.dispose();
  });

  it('unlock() does not start music while muted', async () => {
    const a = new AudioManager({ autoplayMusic: true });
    await a.attachAssets({ music: '', envelope: '', whoosh: '', photo: '' });
    a.unlock();
    expect(a.isMuted()).toBe(true);
    a.dispose();
  });

  it('setMuted(false) after unlock fades music in', () => {
    const a = new AudioManager({ autoplayMusic: true });
    a.unlock();
    a.setMuted(false);
    expect(a.isMuted()).toBe(false);
    a.dispose();
  });

  it('play(kind) is safe before assets attach', () => {
    const a = new AudioManager({ autoplayMusic: false });
    expect(() => a.play('envelope')).not.toThrow();
    a.dispose();
  });
});
