/**
 * Tracks how long a pointer has rested on the same target and fires once the dwell completes.
 * Pure logic, so it can be tested without a camera or a scene.
 */
export class DwellSelector<T> {
  private target: T | null = null;
  private since = 0;

  constructor(private readonly dwellMs: number) {}

  /**
   * Report what the pointer is over right now.
   * Returns progress in 0..1 and `fire: true` exactly once when the dwell completes.
   */
  public update(target: T | null, now: number): { progress: number; fire: boolean } {
    if (target !== this.target) {
      this.target = target;
      this.since = now;
    }
    if (target === null) return { progress: 0, fire: false };
    const progress = Math.min(1, (now - this.since) / this.dwellMs);
    if (progress >= 1) {
      // Re-arm only after the pointer leaves and comes back.
      this.since = Infinity;
      return { progress: 1, fire: true };
    }
    return { progress: Math.max(0, progress), fire: false };
  }

  public reset(): void {
    this.target = null;
  }
}
