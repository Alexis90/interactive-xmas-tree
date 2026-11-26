import { App } from './app';
import { DEFAULT_CONFIG, type ChristmasTreeConfig } from './config';

export interface MountHandle {
  unmount(): void;
}

export function mountChristmasTree(host: HTMLElement, opts: Partial<ChristmasTreeConfig> = {}): MountHandle {
  const config: ChristmasTreeConfig = { ...DEFAULT_CONFIG, ...opts };
  const app = new App(host, config);
  app.start();
  return {
    unmount: () => app.dispose(),
  };
}
