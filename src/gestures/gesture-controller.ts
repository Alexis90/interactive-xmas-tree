export interface GestureHandle {
  dispose(): void;
}

const NOOP_HANDLE: GestureHandle = { dispose: () => {} };
const DEBOUNCE_MS = 500;
const PINCH_THRESHOLD = 0.06;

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

async function loadMediaPipe(): Promise<HandsModule | null> {
  try {
    const modulePath = '@mediapipe/hands';
    const module = (await import(/* @vite-ignore */ modulePath)) as unknown as HandsModule;
    if (!module?.Hands) return null;
    return module;
  } catch {
    return null;
  }
}

export async function loadGestureController(onPinch: () => void): Promise<GestureHandle> {
  const stream = await requestCamera();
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
      locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
    });
    hands.setOptions({
      maxNumHands: 1,
      modelComplexity: 1,
      minDetectionConfidence: 0.7,
      minTrackingConfidence: 0.6,
    });
  } catch {
    stream.getTracks().forEach((t) => t.stop());
    return NOOP_HANDLE;
  }

  let lastPinchAt = 0;
  hands.onResults((results: HandsResults) => {
    const landmarks = results.multiHandLandmarks?.[0];
    if (!landmarks) return;
    const thumbTip = landmarks[4];
    const indexTip = landmarks[8];
    if (!thumbTip || !indexTip) return;
    const dx = thumbTip.x - indexTip.x;
    const dy = thumbTip.y - indexTip.y;
    const dz = thumbTip.z - indexTip.z;
    const distance = Math.hypot(dx, dy, dz);
    const now = Date.now();
    if (distance < PINCH_THRESHOLD && now - lastPinchAt > DEBOUNCE_MS) {
      lastPinchAt = now;
      onPinch();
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
