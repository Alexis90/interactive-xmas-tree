const base = new URL(/* @vite-ignore */ '../../assets/', import.meta.url);

export const DEFAULT_AUDIO_ASSETS = {
  music: new URL('holiday-loop.mp3', base).href,
  envelope: '',
  whoosh: '',
  photo: '',
};
