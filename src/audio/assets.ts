const base = new URL(/* @vite-ignore */ '../../assets/', import.meta.url);

export const DEFAULT_AUDIO_ASSETS = {
  music: new URL('music-box-loop.mp3', base).href,
  envelope: new URL('envelope-open.mp3', base).href,
  whoosh: new URL('particle-whoosh.mp3', base).href,
  photo: new URL('photo-whoosh.mp3', base).href,
};
