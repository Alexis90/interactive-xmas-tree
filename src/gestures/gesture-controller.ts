import { GestureInterpreter, type GestureCallbacks, type TrackedHand } from './gesture-interpreter';

export type { GestureCallbacks } from './gesture-interpreter';
// Re-exported so the app pulls them in through the same lazy chunk.
export { GestureCursor } from './gesture-cursor';
export { DwellSelector } from './dwell-selector';

export interface GestureHandle {
  dispose(): void;
  /** The live camera stream, when hand tracking actually started (absent on the no-op handle). */
  stream?: MediaStream;
}

const NOOP_HANDLE: GestureHandle = { dispose: () => {} };

interface HandsModule {
  Hands: new (opts: { locateFile: (file: string) => string }) => HandsInstance;
}

interface HandsInstance {
  setOptions(opts: Record<string, unknown>): void;
  onResults(cb: (results: HandsResults) => void): void;
  send(data: { image: HTMLVideoElement }): Promise<void>;
  close(): Promise<void>;
}

interface HandsResults {
  multiHandLandmarks?: Array<Array<{ x: number; y: number; z: number }>>;
  multiHandedness?: Array<{ label?: string }>;
}

async function requestCamera(): Promise<MediaStream | null> {
  try {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return null;
    const stream = await navigator.mediaDevices.getUserMedia({ video: true });
    return stream;
  } catch {
    return null;
  }
}

// MediaPipe Hands ships as a classic script that sets `window.Hands`; it cannot be
// ESM-imported by bare specifier in the browser, so load it from the CDN on demand.
const MEDIAPIPE_VERSION = '0.4.1675469240';
const MEDIAPIPE_BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/hands@${MEDIAPIPE_VERSION}`;
const SCRIPT_TIMEOUT_MS = 15000;

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.crossOrigin = 'anonymous';
    const timer = setTimeout(() => reject(new Error('timeout')), SCRIPT_TIMEOUT_MS);
    script.onload = () => {
      clearTimeout(timer);
      resolve();
    };
    script.onerror = () => {
      clearTimeout(timer);
      reject(new Error('load failed'));
    };
    document.head.appendChild(script);
  });
}

async function loadMediaPipe(): Promise<HandsModule | null> {
  try {
    if (typeof document === 'undefined') return null;
    const g = globalThis as unknown as { Hands?: HandsModule['Hands'] };
    if (!g.Hands) await loadScript(`${MEDIAPIPE_BASE}/hands.js`);
    return g.Hands ? { Hands: g.Hands } : null;
  } catch {
    return null;
  }
}

export interface GestureLoadOptions {
  /** Fires once the camera request has been answered (before MediaPipe loads). */
  onCameraResult?: (granted: boolean) => void;
}

export async function loadGestureController(
  callbacks: GestureCallbacks | (() => void),
  opts: GestureLoadOptions = {},
): Promise<GestureHandle> {
  const cb: GestureCallbacks = typeof callbacks === 'function' ? { onPinch: callbacks } : callbacks;
  const stream = await requestCamera();
  opts.onCameraResult?.(stream !== null);
  if (!stream) return NOOP_HANDLE;

  const mp = await loadMediaPipe();
  if (!mp) {
    stream.getTracks().forEach((t) => t.stop());
    return NOOP_HANDLE;
  }

  if (typeof document === 'undefined') {
    stream.getTracks().forEach((t) => t.stop());
    return NOOP_HANDLE;
  }

  const video = document.createElement('video');
  video.autoplay = true;
  video.playsInline = true;
  video.muted = true;
  video.srcObject = stream;

  let hands: HandsInstance;
  try {
    hands = new mp.Hands({
      locateFile: (file: string) => `${MEDIAPIPE_BASE}/${file}`,
    });
    hands.setOptions({
      maxNumHands: 2,
      modelComplexity: 1,
      minDetectionConfidence: 0.7,
      minTrackingConfidence: 0.6,
    });
  } catch {
    stream.getTracks().forEach((t) => t.stop());
    return NOOP_HANDLE;
  }

  const interpreter = new GestureInterpreter(cb);
  // Append ?gesture-debug to the page URL to log what the hand tracker sees.
  const debug = typeof location !== 'undefined' && /[?&]gesture-debug\b/.test(location.search);
  let lastLogAt = 0;
  let lastHandCount = -1;
  hands.onResults((results: HandsResults) => {
    const tracked: TrackedHand[] = (results.multiHandLandmarks ?? []).map((landmarks, i) => ({
      id: results.multiHandedness?.[i]?.label,
      landmarks,
    }));
    if (tracked.length !== lastHandCount) {
      lastHandCount = tracked.length;
      cb.onHandCount?.(tracked.length);
    }
    interpreter.process(tracked);
    if (debug && Date.now() - lastLogAt > 250) {
      lastLogAt = Date.now();
      const s = interpreter.debugState();
      console.log(
        `[gesture] hands=${s.hands} pinching=${s.pinching} mode=${s.mode}` +
          ` pointing=${s.pointing} openPalm=${s.openPalm}` +
          (s.spread !== null ? ` spread=${s.spread.toFixed(3)}` : ''),
      );
    }
  });

  let disposed = false;
  const pump = async (): Promise<void> => {
    if (disposed) return;
    try {
      await hands.send({ image: video });
    } catch {
      // ignore transient errors
    }
    if (!disposed) requestAnimationFrame(() => void pump());
  };
  void video.play().then(() => pump());

  return {
    stream,
    dispose: () => {
      disposed = true;
      try {
        void hands.close();
      } catch {
        // ignore
      }
      stream.getTracks().forEach((t) => t.stop());
    },
  };
}
