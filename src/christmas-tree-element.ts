import { DEFAULT_CONFIG, type ChristmasTreeConfig } from './config';
import { SceneRuntime } from './scene/scene';

function parsePhotos(raw: string | null): string[] {
  if (!raw) return DEFAULT_CONFIG.photos;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((u) => typeof u === 'string') : DEFAULT_CONFIG.photos;
  } catch {
    return DEFAULT_CONFIG.photos;
  }
}

function parseBool(raw: string | null, fallback: boolean): boolean {
  if (raw === null) return fallback;
  const v = raw.trim().toLowerCase();
  if (v === 'true' || v === '' || v === '1') return true;
  if (v === 'false' || v === '0') return false;
  return fallback;
}

const SHADOW_STYLE = `
  :host { display: block; position: relative; width: 100%; height: 100%; background: #041510; overflow: hidden; }
  .canvas-host { position: absolute; inset: 0; width: 100%; height: 100%; }
`;

export class ChristmasTreeElement extends HTMLElement {
  public config: ChristmasTreeConfig = { ...DEFAULT_CONFIG };
  private runtime: SceneRuntime | null = null;
  private canvasHost: HTMLDivElement | null = null;

  connectedCallback(): void {
    if (!this.shadowRoot) {
      this.attachShadow({ mode: 'open' });
    }
    this.config = {
      photos: parsePhotos(this.getAttribute('photos')),
      greetingText: this.getAttribute('greeting-text') ?? DEFAULT_CONFIG.greetingText,
      gestures: parseBool(this.getAttribute('gestures'), DEFAULT_CONFIG.gestures),
      autoplayMusic: parseBool(this.getAttribute('autoplay-music'), DEFAULT_CONFIG.autoplayMusic),
    };

    const root = this.shadowRoot!;
    if (root.childNodes.length === 0) {
      const style = document.createElement('style');
      style.textContent = SHADOW_STYLE;
      root.appendChild(style);
      this.canvasHost = document.createElement('div');
      this.canvasHost.className = 'canvas-host';
      root.appendChild(this.canvasHost);
    }

    if (!this.runtime && this.canvasHost) {
      this.runtime = new SceneRuntime(this.canvasHost, {});
      this.runtime.start();
    }
  }

  disconnectedCallback(): void {
    if (this.runtime) {
      this.runtime.dispose();
      this.runtime = null;
    }
  }
}
