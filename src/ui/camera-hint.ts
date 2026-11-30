/**
 * Automatic "allow the camera" hint: a bouncing arrow at the top-left of the
 * viewport, pointing at the address-bar permission icon / prompt (where Edge and
 * Chrome anchor the camera request), plus a short explanation.
 *
 * - 'prompt'  → shown while the browser is asking; hides as soon as the user answers.
 * - 'denied'  → shown with "click the camera icon in the address bar" wording,
 *               auto-hides after a while (and on close / when access is granted).
 * - 'granted' → never shown.
 */
export type CameraHintMode = 'prompt' | 'denied';

const DENIED_AUTO_HIDE_MS = 14000;

const STYLES = `
.cam-hint {
  position: fixed; top: 6px; left: 18px; z-index: 2147483000;
  display: flex; align-items: flex-start; gap: 10px;
  max-width: min(360px, calc(100vw - 32px));
  font-family: Inter, system-ui, -apple-system, 'Segoe UI', sans-serif;
  color: #fff9ec; pointer-events: none;
  opacity: 0; transform: translateY(-8px);
  transition: opacity 500ms ease, transform 500ms ease;
}
.cam-hint.is-visible { opacity: 1; transform: none; }
.cam-hint-arrow {
  flex-shrink: 0; width: 46px; height: 58px; color: #e7c98a;
  filter: drop-shadow(0 0 6px rgba(231, 201, 138, 0.55));
  animation: cam-hint-bob 1.3s ease-in-out infinite;
}
.cam-hint-card {
  margin-top: 30px; padding: 12px 14px; border-radius: 14px;
  background: rgba(4, 21, 16, 0.88); border: 1px solid rgba(231, 201, 138, 0.45);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.4);
  backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
  pointer-events: auto; position: relative;
}
.cam-hint-title {
  font-family: 'Cormorant Garamond', Georgia, serif; font-size: 18px; font-weight: 600;
  color: #e7c98a; margin: 0 22px 4px 0;
}
.cam-hint-text { font-size: 13px; line-height: 1.45; color: rgba(255, 249, 236, 0.82); margin: 0; }
.cam-hint-close {
  position: absolute; top: 6px; right: 6px; width: 24px; height: 24px; padding: 0;
  border: 0; border-radius: 50%; background: transparent; color: rgba(255, 249, 236, 0.6);
  cursor: pointer; font-size: 16px; line-height: 24px;
}
.cam-hint-close:hover { color: #fff9ec; }
.cam-hint-close:focus-visible { outline: 2px solid #e7c98a; outline-offset: 1px; }
@keyframes cam-hint-bob {
  0%, 100% { transform: translate(0, 0); }
  50% { transform: translate(-5px, -7px); }
}
@media (prefers-reduced-motion: reduce) {
  .cam-hint-arrow { animation: none; }
  .cam-hint { transition: opacity 200ms linear; transform: none; }
}
`;

// Curved arrow sweeping up and to the left, toward the address-bar icon.
const ARROW_SVG = `
<svg class="cam-hint-arrow" viewBox="0 0 46 58" fill="none" stroke="currentColor"
  stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M40 54 C 40 30, 26 14, 8 6"/>
  <path d="M7 18 L 7 5 L 20 4"/>
</svg>`;

const COPY: Record<CameraHintMode, { title: string; text: string }> = {
  prompt: {
    title: 'Allow your camera',
    text: 'Click “Allow” in the browser prompt up here to steer the tree with hand gestures — the full experience. Video never leaves your device.',
  },
  denied: {
    title: 'Camera is blocked',
    text: 'Click the camera icon next to the address bar, choose “Allow”, then reload to steer the tree with your hands.',
  },
};

export class CameraHint {
  private root: HTMLDivElement;
  private titleEl: HTMLElement;
  private textEl: HTMLElement;
  private hideTimer: ReturnType<typeof setTimeout> | null = null;
  private removeTimer: ReturnType<typeof setTimeout> | null = null;
  private mode: CameraHintMode | null = null;

  constructor(host: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'cam-hint';
    this.root.setAttribute('role', 'status');
    this.root.setAttribute('aria-live', 'polite');
    this.root.hidden = true;
    this.root.innerHTML = `<style>${STYLES}</style>${ARROW_SVG}
      <div class="cam-hint-card">
        <p class="cam-hint-title"></p>
        <p class="cam-hint-text"></p>
        <button type="button" class="cam-hint-close" aria-label="Dismiss camera hint">×</button>
      </div>`;
    this.titleEl = this.root.querySelector('.cam-hint-title')!;
    this.textEl = this.root.querySelector('.cam-hint-text')!;
    this.root.querySelector('.cam-hint-close')!.addEventListener('click', () => this.hide());
    host.appendChild(this.root);
  }

  public current(): CameraHintMode | null {
    return this.mode;
  }

  public show(mode: CameraHintMode): void {
    this.clearTimers();
    this.mode = mode;
    this.titleEl.textContent = COPY[mode].title;
    this.textEl.textContent = COPY[mode].text;
    this.root.hidden = false;
    // Next frame so the fade-in transition runs.
    requestAnimationFrame(() => this.root.classList.add('is-visible'));
    if (mode === 'denied') this.hideTimer = setTimeout(() => this.hide(), DENIED_AUTO_HIDE_MS);
  }

  public hide(): void {
    if (this.mode === null) return;
    this.clearTimers();
    this.mode = null;
    this.root.classList.remove('is-visible');
    this.removeTimer = setTimeout(() => {
      this.root.hidden = true;
    }, 520);
  }

  public dispose(): void {
    this.clearTimers();
    this.root.remove();
  }

  private clearTimers(): void {
    if (this.hideTimer !== null) clearTimeout(this.hideTimer);
    if (this.removeTimer !== null) clearTimeout(this.removeTimer);
    this.hideTimer = null;
    this.removeTimer = null;
  }
}

/** Current camera permission, or null when the Permissions API can't tell us. */
export async function queryCameraPermission(): Promise<PermissionStatus | null> {
  try {
    if (typeof navigator === 'undefined' || !navigator.permissions?.query) return null;
    return await navigator.permissions.query({ name: 'camera' as PermissionName });
  } catch {
    return null;
  }
}
