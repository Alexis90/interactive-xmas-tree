import { App } from './app';
import { DEFAULT_CONFIG, type ChristmasTreeConfig } from './config';
import { normalizeLanguage } from './i18n';

export interface MountHandle {
  unmount(): void;
}

export function mountChristmasTree(host: HTMLElement, opts: Partial<ChristmasTreeConfig> = {}): MountHandle {
  const config: ChristmasTreeConfig = { ...DEFAULT_CONFIG, ...opts, language: normalizeLanguage(opts.language) };
  const app = new App(host, config);
  app.start();
  return {
    unmount: () => app.dispose(),
  };
}
