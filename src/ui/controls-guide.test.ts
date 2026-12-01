import { describe, it, expect, vi, afterEach } from 'vitest';
import { ControlsGuide, stageForPhase, stepsFor } from './controls-guide';

function makeGuide(opts: Partial<ConstructorParameters<typeof ControlsGuide>[1]> = {}) {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const guide = new ControlsGuide(host, { gestures: true, touch: false, ...opts });
  return { host, guide };
}

describe('stageForPhase', () => {
  it('maps envelope, transitions, explore and an open photo', () => {
    expect(stageForPhase('envelope')).toBe('envelope');
    expect(stageForPhase('envelope', { opening: true })).toBe('transition');
    for (const p of ['burst', 'text', 'tornado', 'tree', 'photos'] as const) {
      expect(stageForPhase(p)).toBe('transition');
    }
    expect(stageForPhase('explore')).toBe('explore');
    expect(stageForPhase('explore', { photoOpen: true })).toBe('photo');
  });
});

describe('stepsFor', () => {
  it('shows a single "open" tip on the envelope', () => {
    expect(stepsFor('hand', 'envelope').map((s) => s.key)).toEqual(['pinch']);
    expect(stepsFor('mouse', 'envelope').map((s) => s.key)).toEqual(['click']);
    expect(stepsFor('touch', 'envelope').map((s) => s.key)).toEqual(['tap']);
  });

  it('shows orbit, zoom and open-photo once the tree is formed', () => {
    expect(stepsFor('hand', 'explore').map((s) => s.key)).toEqual(['pinchdrag', 'twohand', 'point']);
    expect(stepsFor('mouse', 'explore').map((s) => s.key)).toEqual(['drag', 'scroll', 'clickphoto']);
    expect(stepsFor('touch', 'explore').map((s) => s.key)).toEqual(['swipe', 'twofinger', 'tapphoto']);
  });

  it('shows only the release tip while a photo is open', () => {
    expect(stepsFor('hand', 'photo').map((s) => s.key)).toEqual(['palm']);
    expect(stepsFor('mouse', 'photo').map((s) => s.key)).toEqual(['click']);
  });

  it('has nothing during transitions', () => {
    expect(stepsFor('hand', 'transition')).toEqual([]);
  });
});

describe('ControlsGuide', () => {
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('starts in hand mode with gestures on, pointer mode otherwise', () => {
    expect(makeGuide().guide.currentMode()).toBe('hand');
    expect(makeGuide({ gestures: false }).guide.currentMode()).toBe('mouse');
    expect(makeGuide({ gestures: false, touch: true }).guide.currentMode()).toBe('touch');
  });

  it('hides the Hand tab and switches to pointer tips when gestures are unavailable', () => {
    const { guide } = makeGuide();
    guide.setGesturesAvailable(false);
    expect(guide.currentMode()).toBe('mouse');
    expect((guide.root.querySelector('.ctg-modes') as HTMLElement).hidden).toBe(true);
  });

  it('is hidden during transitions and visible otherwise', () => {
    const { guide } = makeGuide();
    expect(guide.root.classList.contains('is-hidden')).toBe(false);
    guide.setStage('transition');
    expect(guide.root.classList.contains('is-hidden')).toBe(true);
    guide.setStage('explore');
    expect(guide.root.classList.contains('is-hidden')).toBe(false);
  });

  it('rotates tips while exploring and pins the release tip while a photo is open', () => {
    vi.useFakeTimers();
    const { guide } = makeGuide({ rotateMs: 1000 });
    guide.setStage('explore');
    expect(guide.currentStep()?.key).toBe('pinchdrag');
    vi.advanceTimersByTime(1000);
    expect(guide.currentStep()?.key).toBe('twohand');
    guide.setStage('photo');
    expect(guide.currentStep()?.key).toBe('palm');
    expect(guide.root.querySelector('.ctg-step-title')?.textContent).toBe('Open palm to release the photo');
  });

  it('auto-minimises after a few interactions, once', () => {
    const { guide } = makeGuide({ collapseAfterInteractions: 3 });
    guide.notifyInteraction(); // ignored on the envelope
    guide.setStage('explore');
    guide.notifyInteraction();
    guide.notifyInteraction();
    expect(guide.isCollapsed()).toBe(false);
    guide.notifyInteraction();
    expect(guide.isCollapsed()).toBe(true);
    (guide.root.querySelector('.ctg-pill') as HTMLButtonElement).click();
    guide.notifyInteraction();
    expect(guide.isCollapsed()).toBe(false);
  });

  it('auto-minimises after exploring for a while', () => {
    vi.useFakeTimers();
    const { guide } = makeGuide({ collapseAfterMs: 5000 });
    guide.setStage('explore');
    vi.advanceTimersByTime(4999);
    expect(guide.isCollapsed()).toBe(false);
    vi.advanceTimersByTime(1);
    expect(guide.isCollapsed()).toBe(true);
  });

  it('does not auto-minimise once the user has toggled it', () => {
    vi.useFakeTimers();
    const { guide } = makeGuide({ collapseAfterMs: 5000 });
    (guide.root.querySelector('.ctg-min') as HTMLButtonElement).click();
    (guide.root.querySelector('.ctg-pill') as HTMLButtonElement).click();
    guide.setStage('explore');
    vi.advanceTimersByTime(6000);
    expect(guide.isCollapsed()).toBe(false);
  });

  it('stays open while the camera is on', () => {
    vi.useFakeTimers();
    const { guide } = makeGuide({ collapseAfterMs: 5000, collapseAfterInteractions: 2 });
    guide.setCameraStream({} as MediaStream);
    guide.setStage('explore');
    guide.notifyInteraction();
    guide.notifyInteraction();
    vi.advanceTimersByTime(10000);
    expect(guide.isCollapsed()).toBe(false);
  });

  it('jumps to the tip for what the user is doing and holds it until idle', () => {
    vi.useFakeTimers();
    const { guide } = makeGuide({ rotateMs: 1000, idleResumeMs: 3000 });
    guide.setStage('explore');
    guide.showActivity('zoom');
    expect(guide.currentStep()?.key).toBe('twohand');
    vi.advanceTimersByTime(2500);
    expect(guide.currentStep()?.key).toBe('twohand'); // still busy: no rotation
    guide.showActivity('point');
    expect(guide.currentStep()?.key).toBe('point');
    vi.advanceTimersByTime(4000); // idle again: rotation resumes
    expect(guide.currentStep()?.key).not.toBe('point');
  });

  it('returns to the explore tips after a photo is released', () => {
    const { guide } = makeGuide();
    guide.setStage('explore');
    guide.showActivity('point');
    guide.setStage('photo');
    expect(guide.currentStep()?.key).toBe('palm');
    guide.setStage('explore');
    expect(guide.currentStep()?.key).toBe('point');
  });

  it('ignores activity outside the explore stage', () => {
    const { guide } = makeGuide();
    guide.showActivity('zoom');
    expect(guide.currentStep()?.key).toBe('pinch');
  });

  it('removes itself on dispose', () => {
    const { host, guide } = makeGuide();
    guide.dispose();
    expect(host.querySelector('.ctg')).toBeNull();
  });
});

describe('ControlsGuide on a small screen', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  function makeSized(width: number, opts: Partial<ConstructorParameters<typeof ControlsGuide>[1]> = {}) {
    const host = document.createElement('div');
    Object.defineProperty(host, 'clientWidth', { value: width, configurable: true });
    document.body.appendChild(host);
    return new ControlsGuide(host, { gestures: true, touch: true, ...opts });
  }

  it('starts folded on a phone-sized host', () => {
    const guide = makeSized(390);
    expect(guide.isCollapsed()).toBe(true);
    expect(guide.root.classList.contains('is-compact')).toBe(true);
  });

  it('stays folded when the camera starts on a phone', () => {
    const guide = makeSized(390);
    guide.setCameraStream({} as MediaStream);
    expect(guide.isCollapsed()).toBe(true);
  });

  it('starts open on a large host', () => {
    expect(makeSized(1280).isCollapsed()).toBe(false);
  });
});
