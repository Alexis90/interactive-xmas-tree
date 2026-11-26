import { DEFAULT_CONFIG, type ChristmasTreeConfig } from './config';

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

export class ChristmasTreeElement extends HTMLElement {
  public config: ChristmasTreeConfig = { ...DEFAULT_CONFIG };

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
  }

  disconnectedCallback(): void {
    // Lifecycle cleanup added in Task 2.
  }
}
