export interface AudioAssets {
  music: string;
  envelope: string;
  whoosh: string;
  photo: string;
}

export type SfxKind = 'envelope' | 'whoosh' | 'photo';

const MUSIC_VOLUME = 0.15;
const SFX_VOLUME = 0.6;

export class AudioManager {
  private autoplayMusic: boolean;
  private muted = true;
  private unlocked = false;
  private music: HTMLAudioElement | null = null;
  private sfx: Partial<Record<SfxKind, HTMLAudioElement>> = {};

  constructor(opts: { autoplayMusic: boolean }) {
    this.autoplayMusic = opts.autoplayMusic;
  }

  public async attachAssets(assets: AudioAssets): Promise<void> {
    if (typeof Audio === 'undefined') return;
    if (assets.music) {
      this.music = new Audio(assets.music);
      this.music.loop = true;
      this.music.volume = 0;
      this.music.preload = 'auto';
    }
    const sfxEntries: [SfxKind, string][] = [
      ['envelope', assets.envelope],
      ['whoosh', assets.whoosh],
      ['photo', assets.photo],
    ];
    for (const [kind, src] of sfxEntries) {
      if (!src) continue;
      const el = new Audio(src);
      el.volume = SFX_VOLUME;
      el.preload = 'auto';
      this.sfx[kind] = el;
    }
  }

  public unlock(): void {
    if (this.unlocked) return;
    this.unlocked = true;
    if (this.autoplayMusic && !this.muted) this.startMusic();
  }

  public setMuted(muted: boolean): void {
    if (this.muted === muted) return;
    this.muted = muted;
    if (muted) {
      this.stopMusic();
    } else {
      this.unlocked = true;
      if (this.autoplayMusic) this.startMusic();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public play(kind: SfxKind): void {
    if (this.muted) return;
    const el = this.sfx[kind];
    if (!el) return;
    try {
      el.currentTime = 0;
      void el.play();
    } catch {
      // play() may be rejected in test environments; ignore
    }
  }

  private startMusic(): void {
    if (!this.music) return;
    try {
      this.music.volume = MUSIC_VOLUME;
      void this.music.play();
    } catch {
      // ignore
    }
  }

  private stopMusic(): void {
    if (!this.music) return;
    try {
      this.music.pause();
      this.music.volume = 0;
    } catch {
      // ignore
    }
  }

  public dispose(): void {
    this.stopMusic();
    this.music = null;
    this.sfx = {};
  }
}
