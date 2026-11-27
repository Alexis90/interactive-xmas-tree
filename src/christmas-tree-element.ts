import { DEFAULT_CONFIG, type ChristmasTreeConfig } from './config';
import { App } from './app';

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
  .mute-toggle {
    position: absolute; top: 16px; right: 16px;
    width: 28px; height: 28px;
    background: transparent; border: none; padding: 0;
    cursor: pointer; opacity: 0.6; transition: opacity 180ms ease;
    color: #fff9ec;
  }
  .mute-toggle:hover { opacity: 1; }
  .mute-toggle svg { width: 100%; height: 100%; display: block; }
`;

const SVG_MUTED = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 9v6h4l5 4V5L8 9H4z"/>
    <line x1="23" y1="9" x2="17" y2="15"/>
    <line x1="17" y1="9" x2="23" y2="15"/>
  </svg>
`;
const SVG_UNMUTED = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 9v6h4l5 4V5L8 9H4z"/>
    <path d="M17 8a5 5 0 010 8"/>
    <path d="M20 5a9 9 0 010 14"/>
  </svg>
`;

export class ChristmasTreeElement extends HTMLElement {
  public config: ChristmasTreeConfig = { ...DEFAULT_CONFIG };
  public muteButton: HTMLButtonElement | null = null;
  private app: App | null = null;
  private canvasHost: HTMLDivElement | null = null;
  private muted = true;

  connectedCallback(): void {
    if (!this.shadowRoot) {
      this.attachShadow({ mode: 'open' });
    }
    this.config = {
      photos: parsePhotos(this.getAttribute('photos')),
      greetingText: this.getAttribute('greeting-text') ?? DEFAULT_CONFIG.greetingText,
      firstName: this.getAttribute('first-name') ?? undefined,
      sealLogo: this.getAttribute('seal-logo') ?? undefined,
      musicUrl: this.getAttribute('music-url') ?? undefined,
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
      this.muteButton = document.createElement('button');
      this.muteButton.className = 'mute-toggle';
      this.muteButton.setAttribute('aria-label', 'Toggle sound');
      this.muteButton.innerHTML = SVG_MUTED;
      this.muteButton.addEventListener('click', () => {
        this.muted = !this.muted;
        this.muteButton!.innerHTML = this.muted ? SVG_MUTED : SVG_UNMUTED;
        this.app?.setMuted(this.muted);
      });
      root.appendChild(this.muteButton);
    }

    if (!this.app && this.canvasHost) {
      this.app = new App(this.canvasHost, this.config);
      this.app.start();
    }
  }

  disconnectedCallback(): void {
    if (this.app) {
      this.app.dispose();
      this.app = null;
    }
  }
}
