import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { App } from './app';
import { DEFAULT_CONFIG } from './config';

describe('App audio wiring (C2)', () => {
  let OriginalAudio: typeof Audio;
  let audioConstructions: string[];

  beforeEach(() => {
    OriginalAudio = globalThis.Audio;
    audioConstructions = [];
    class StubAudio {
      src = '';
      volume = 0;
      loop = false;
      preload = '';
      currentTime = 0;
      constructor(src?: string) {
        if (src) {
          this.src = src;
          audioConstructions.push(src);
        }
      }
      play(): Promise<void> {
        return Promise.resolve();
      }
      pause(): void {}
    }
    // @ts-expect-error — test stub
    globalThis.Audio = StubAudio;
  });

  afterEach(() => {
    globalThis.Audio = OriginalAudio;
    vi.restoreAllMocks();
  });

  it('attaches the music asset at start()', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const app = new App(host, { ...DEFAULT_CONFIG });
    app.start();
    await new Promise((r) => setTimeout(r, 0));
    expect(audioConstructions.length).toBeGreaterThanOrEqual(1);
    expect(audioConstructions.some((s) => s.includes('holiday-loop'))).toBe(true);
    app.dispose();
    document.body.removeChild(host);
  });
});
