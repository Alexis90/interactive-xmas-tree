import { DEFAULT_CONFIG, type ChristmasTreeConfig } from './config';
import { App } from './app';
import { normalizeLanguage, stringsFor } from './i18n';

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
    position: absolute; top: max(16px, env(safe-area-inset-top)); right: max(16px, env(safe-area-inset-right));
    width: 28px; height: 28px;
    background: transparent; border: none; padding: 0;
    cursor: pointer; opacity: 0.6; transition: opacity 180ms ease;
    color: #fff9ec;
  }
  .mute-toggle:hover { opacity: 1; }
  .mute-toggle svg { width: 100%; height: 100%; display: block; position: relative; }
  /* Automatic "turn on sound" nudge while still muted. */
  .mute-toggle.is-nudging { opacity: 1; color: #e7c98a; animation: sound-wiggle 2.8s ease-in-out infinite; }
  .mute-toggle.is-nudging::before, .mute-toggle.is-nudging::after {
    content: ''; position: absolute; inset: -8px; border-radius: 50%;
    border: 1.5px solid rgba(231, 201, 138, 0.7); pointer-events: none;
    animation: sound-ring 2.4s ease-out infinite;
  }
  .mute-toggle.is-nudging::after { animation-delay: 1.2s; }
  .sound-hint {
    position: absolute; top: 14px; right: 56px; z-index: 4;
    width: max-content; max-width: min(340px, calc(100% - 76px)); box-sizing: border-box;
    padding: 7px 12px; border-radius: 18px;
    background: rgba(4, 21, 16, 0.88); border: 1px solid rgba(231, 201, 138, 0.45);
    color: #fff9ec; font: 500 13px/1.2 Inter, system-ui, -apple-system, 'Segoe UI', sans-serif;
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35); cursor: pointer;
    opacity: 0; transform: translateX(8px); pointer-events: none;
    transition: opacity 450ms ease, transform 450ms ease;
  }
  .sound-hint::after {
    content: ''; position: absolute; top: 50%; right: -6px; width: 10px; height: 10px;
    background: inherit; border: inherit; border-left: 0; border-bottom: 0;
    transform: translateY(-50%) rotate(45deg);
  }
  .sound-hint.is-visible { opacity: 1; transform: none; pointer-events: auto; }
  @keyframes sound-ring {
    0% { transform: scale(0.7); opacity: 0.9; }
    100% { transform: scale(1.6); opacity: 0; }
  }
  @keyframes sound-wiggle {
    0%, 70%, 100% { transform: rotate(0); }
    75% { transform: rotate(-12deg); }
    82% { transform: rotate(10deg); }
    89% { transform: rotate(-6deg); }
  }
  @media (max-width: 480px) {
    .sound-hint { font-size: 12px; padding: 6px 10px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .mute-toggle.is-nudging, .mute-toggle.is-nudging::before, .mute-toggle.is-nudging::after { animation: none; }
  }
`;

const SOUND_NUDGE_DELAY_MS = 1200;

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
  private soundHint: HTMLDivElement | null = null;
  private nudgeTimer: ReturnType<typeof setTimeout> | null = null;

  connectedCallback(): void {
    if (!this.shadowRoot) {
      this.attachShadow({ mode: 'open' });
    }
    this.config = {
      photos: parsePhotos(this.getAttribute('photos')),
      greeting: this.getAttribute('greeting') ?? undefined,
      greetingText: this.getAttribute('greeting-text') ?? undefined,
      firstName: this.getAttribute('first-name') ?? undefined,
      sealLogo: this.getAttribute('seal-logo') ?? undefined,
      musicUrl: this.getAttribute('music-url') ?? undefined,
      language: normalizeLanguage(this.getAttribute('language')),
      gestures: parseBool(this.getAttribute('gestures'), DEFAULT_CONFIG.gestures),
      autoplayMusic: parseBool(this.getAttribute('autoplay-music'), DEFAULT_CONFIG.autoplayMusic),
    };

    const root = this.shadowRoot!;
    const copy = stringsFor(this.config.language);
    if (root.childNodes.length === 0) {
      const style = document.createElement('style');
      style.textContent = SHADOW_STYLE;
      root.appendChild(style);
      this.canvasHost = document.createElement('div');
      this.canvasHost.className = 'canvas-host';
      root.appendChild(this.canvasHost);
      this.muteButton = document.createElement('button');
      this.muteButton.className = 'mute-toggle';
      this.muteButton.setAttribute('aria-label', copy.toggleSound);
      this.muteButton.innerHTML = SVG_MUTED;
      const toggle = (): void => {
        this.stopSoundNudge();
        this.muted = !this.muted;
        this.muteButton!.innerHTML = this.muted ? SVG_MUTED : SVG_UNMUTED;
        this.app?.setMuted(this.muted);
      };
      this.muteButton.addEventListener('click', toggle);
      root.appendChild(this.muteButton);
      this.soundHint = document.createElement('div');
      this.soundHint.className = 'sound-hint';
      this.soundHint.setAttribute('role', 'status');
      this.soundHint.setAttribute('lang', this.config.language!);
      this.soundHint.textContent = copy.soundHint;
      this.soundHint.addEventListener('click', toggle);
      root.appendChild(this.soundHint);
      this.nudgeTimer = setTimeout(() => this.startSoundNudge(), SOUND_NUDGE_DELAY_MS);
    }

    if (!this.app && this.canvasHost) {
      this.app = new App(this.canvasHost, this.config);
      this.app.start();
    }
  }

  private startSoundNudge(): void {
    this.nudgeTimer = null;
    if (!this.muted) return;
    this.muteButton?.classList.add('is-nudging');
    this.soundHint?.classList.add('is-visible');
  }

  private stopSoundNudge(): void {
    if (this.nudgeTimer !== null) clearTimeout(this.nudgeTimer);
    this.nudgeTimer = null;
    this.muteButton?.classList.remove('is-nudging');
    this.soundHint?.classList.remove('is-visible');
  }

  disconnectedCallback(): void {
    if (this.nudgeTimer !== null) clearTimeout(this.nudgeTimer);
    this.nudgeTimer = null;
    if (this.app) {
      this.app.dispose();
      this.app = null;
    }
  }
}
