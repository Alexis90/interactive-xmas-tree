export type Phase = 'envelope' | 'burst' | 'text' | 'tornado' | 'tree' | 'photos' | 'explore';

export const PHASE_DURATIONS: Record<Phase, number | null> = {
  envelope: null,
  burst: 4000,
  text: 8000,
  tornado: 5500,
  tree: 3500,
  photos: 2200,
  explore: null,
};

const PHASE_ORDER: Phase[] = ['envelope', 'burst', 'text', 'tornado', 'tree', 'photos', 'explore'];

type Listener = () => void;

export class PhaseMachine {
  private phase: Phase = 'envelope';
  private started = false;
  private paused = false;
  private phaseStartTs = 0;
  private elapsedInPhase = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private enterListeners: Map<Phase, Set<Listener>> = new Map();
  private exitListeners: Map<Phase, Set<Listener>> = new Map();

  public start(): void {
    if (this.started) return;
    this.started = true;
    this.phase = 'envelope';
    this.enterPhase('envelope');
  }

  public current(): Phase {
    return this.phase;
  }

  public advance(): void {
    if (!this.started) return;
    const idx = PHASE_ORDER.indexOf(this.phase);
    if (idx === -1 || idx === PHASE_ORDER.length - 1) return;
    const next = PHASE_ORDER[idx + 1];
    this.clearTimer();
    this.fireExit(this.phase);
    this.phase = next;
    this.enterPhase(next);
  }

  public pause(): void {
    if (this.paused || !this.started) return;
    this.paused = true;
    if (this.timer !== null) {
      this.elapsedInPhase += this.now() - this.phaseStartTs;
      this.clearTimer();
    }
  }

  public resume(): void {
    if (!this.paused || !this.started) return;
    this.paused = false;
    const duration = PHASE_DURATIONS[this.phase];
    if (duration === null) return;
    const remaining = Math.max(0, duration - this.elapsedInPhase);
    this.phaseStartTs = this.now();
    this.timer = setTimeout(() => this.advance(), remaining);
  }

  public onEnter(p: Phase, cb: Listener): () => void {
    let set = this.enterListeners.get(p);
    if (!set) {
      set = new Set();
      this.enterListeners.set(p, set);
    }
    set.add(cb);
    return () => set!.delete(cb);
  }

  public onExit(p: Phase, cb: Listener): () => void {
    let set = this.exitListeners.get(p);
    if (!set) {
      set = new Set();
      this.exitListeners.set(p, set);
    }
    set.add(cb);
    return () => set!.delete(cb);
  }

  private enterPhase(p: Phase): void {
    this.elapsedInPhase = 0;
    this.phaseStartTs = this.now();
    const duration = PHASE_DURATIONS[p];
    if (duration !== null && !this.paused) {
      this.timer = setTimeout(() => this.advance(), duration);
    }
    this.fireEnter(p);
  }

  private fireEnter(p: Phase): void {
    const set = this.enterListeners.get(p);
    if (!set) return;
    for (const cb of set) cb();
  }

  private fireExit(p: Phase): void {
    const set = this.exitListeners.get(p);
    if (!set) return;
    for (const cb of set) cb();
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private now(): number {
    return Date.now();
  }
}
