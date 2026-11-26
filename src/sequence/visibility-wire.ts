import { PhaseMachine } from './state-machine';

export function wireVisibilityToPhase(phase: PhaseMachine): () => void {
  if (typeof document === 'undefined') return () => {};
  const handler = (): void => {
    if (document.visibilityState === 'hidden') phase.pause();
    else phase.resume();
  };
  document.addEventListener('visibilitychange', handler);
  return () => document.removeEventListener('visibilitychange', handler);
}
