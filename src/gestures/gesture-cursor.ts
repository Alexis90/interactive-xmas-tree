import { PALETTE } from '../config';

const SIZE = 34;

/** A soft gold fingertip cursor with a dwell-progress ring, overlaid on the canvas host. */
export class GestureCursor {
  private el: HTMLDivElement;
  private ring: HTMLDivElement;

  constructor(host: HTMLElement) {
    this.el = document.createElement('div');
    Object.assign(this.el.style, {
      position: 'absolute',
      left: '0',
      top: '0',
      width: `${SIZE}px`,
      height: `${SIZE}px`,
      marginLeft: `${-SIZE / 2}px`,
      marginTop: `${-SIZE / 2}px`,
      pointerEvents: 'none',
      opacity: '0',
      transition: 'opacity 200ms ease',
      zIndex: '2',
      willChange: 'transform',
    } satisfies Partial<CSSStyleDeclaration>);

    // Progress ring: conic gradient masked to a thin band.
    this.ring = document.createElement('div');
    Object.assign(this.ring.style, {
      position: 'absolute',
      inset: '0',
      borderRadius: '50%',
      webkitMask: 'radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 3px))',
      mask: 'radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 3px))',
    } satisfies Partial<CSSStyleDeclaration>);

    const dot = document.createElement('div');
    Object.assign(dot.style, {
      position: 'absolute',
      left: '50%',
      top: '50%',
      width: '10px',
      height: '10px',
      margin: '-5px 0 0 -5px',
      borderRadius: '50%',
      background: PALETTE.ivory,
      boxShadow: `0 0 10px 3px ${PALETTE.gold}`,
    } satisfies Partial<CSSStyleDeclaration>);

    this.el.append(this.ring, dot);
    host.appendChild(this.el);
    this.setProgress(0);
  }

  /** x/y in 0..1 of the host box; progress in 0..1. */
  public show(x: number, y: number, progress: number): void {
    const w = this.el.parentElement?.clientWidth ?? 0;
    const h = this.el.parentElement?.clientHeight ?? 0;
    this.el.style.transform = `translate(${x * w}px, ${y * h}px)`;
    this.el.style.opacity = '1';
    this.setProgress(progress);
  }

  public hide(): void {
    this.el.style.opacity = '0';
    this.setProgress(0);
  }

  public dispose(): void {
    this.el.remove();
  }

  private setProgress(p: number): void {
    const deg = Math.round(p * 360);
    this.ring.style.background =
      `conic-gradient(${PALETTE.gold} ${deg}deg, rgba(245, 230, 200, 0.28) ${deg}deg)`;
  }
}
