import * as THREE from 'three';
import { PALETTE } from '../config';

export interface SceneRuntimeOptions {
  webgl2Required?: boolean;
}

export type FrameCallback = (dt: number) => void;

export class SceneRuntime {
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly renderer: THREE.WebGLRenderer | null;

  private host: HTMLElement;
  private canvas: HTMLCanvasElement;
  private resizeObserver: ResizeObserver | null = null;
  private frameCallbacks = new Set<FrameCallback>();
  private rafHandle: number | null = null;
  private lastTime: number | null = null;
  private running = false;
  private visible = true;
  private disposed = false;
  private visibilityHandler: () => void;

  constructor(host: HTMLElement, opts: SceneRuntimeOptions = {}) {
    this.host = host;
    this.canvas = document.createElement('canvas');
    this.canvas.style.display = 'block';
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    host.appendChild(this.canvas);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(PALETTE.forestBlack);

    const width = host.clientWidth || 1;
    const height = host.clientHeight || 1;
    this.camera = new THREE.PerspectiveCamera(55, width / height, 0.1, 100);
    this.camera.position.set(0, 0, 2.6);
    this.camera.lookAt(0, 0, 0);

    this.renderer = this.createRenderer(opts.webgl2Required ?? false);
    if (this.renderer) {
      this.renderer.setPixelRatio(Math.min(typeof window !== 'undefined' ? window.devicePixelRatio : 1, 2));
      this.renderer.setSize(width, height, false);
    }

    this.installResizeObserver();

    this.visibilityHandler = () => {
      if (typeof document === 'undefined') return;
      const nowVisible = document.visibilityState !== 'hidden';
      if (nowVisible && !this.visible) {
        this.visible = true;
        this.lastTime = null;
        if (this.running) this.scheduleFrame();
      } else if (!nowVisible && this.visible) {
        this.visible = false;
        this.cancelFrame();
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.visibilityHandler);
      this.visible = document.visibilityState !== 'hidden';
    }
  }

  private createRenderer(webgl2Required: boolean): THREE.WebGLRenderer | null {
    if (typeof this.canvas.getContext !== 'function') return null;
    try {
      const renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        alpha: false,
      });
      if (webgl2Required) {
        const gl = renderer.getContext();
        const isWebGL2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
        if (!isWebGL2) {
          renderer.dispose();
          return null;
        }
      }
      return renderer;
    } catch {
      return null;
    }
  }

  private installResizeObserver(): void {
    if (typeof ResizeObserver === 'undefined') return;
    this.resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      const w = Math.max(1, Math.floor(width));
      const h = Math.max(1, Math.floor(height));
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      if (this.renderer) this.renderer.setSize(w, h, false);
    });
    this.resizeObserver.observe(this.host);
  }

  public onFrame(cb: FrameCallback): () => void {
    this.frameCallbacks.add(cb);
    return () => this.frameCallbacks.delete(cb);
  }

  public start(): void {
    if (this.disposed || this.running) return;
    this.running = true;
    this.lastTime = null;
    if (this.visible) this.scheduleFrame();
  }

  public stop(): void {
    this.running = false;
    this.cancelFrame();
  }

  private scheduleFrame(): void {
    if (typeof requestAnimationFrame === 'undefined') return;
    this.rafHandle = requestAnimationFrame((t) => this.tick(t));
  }

  private cancelFrame(): void {
    if (this.rafHandle !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.rafHandle);
    }
    this.rafHandle = null;
  }

  private tick(time: number): void {
    if (!this.running || !this.visible || this.disposed) return;
    const dt = this.lastTime === null ? 0 : Math.min(0.1, (time - this.lastTime) / 1000);
    this.lastTime = time;
    for (const cb of this.frameCallbacks) cb(dt);
    if (this.renderer) this.renderer.render(this.scene, this.camera);
    this.scheduleFrame();
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.running = false;
    this.cancelFrame();
    this.frameCallbacks.clear();
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
    }
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.forceContextLoss?.();
    }
    if (this.canvas.parentNode) this.canvas.parentNode.removeChild(this.canvas);
  }
}
