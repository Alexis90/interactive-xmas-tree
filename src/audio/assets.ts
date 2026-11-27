// The music ships in the package's `assets/` folder. Relative to the source file
// (src/audio/) that is two levels up; relative to the built bundle (dist/) one level.
const base = new URL(/* @vite-ignore */ import.meta.env.DEV ? '../../assets/' : '../assets/', import.meta.url);

export const DEFAULT_MUSIC_URL = new URL('holiday-loop.mp3', base).href;

export const DEFAULT_AUDIO_ASSETS = {
  music: DEFAULT_MUSIC_URL,
  envelope: '',
  whoosh: '',
  photo: '',
};
