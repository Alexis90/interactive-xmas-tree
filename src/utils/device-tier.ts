export type DeviceTier = 'desktop' | 'mobile';

export function detectDeviceTier(viewportWidth: number, hasFinePointer: boolean): DeviceTier {
  return viewportWidth >= 1024 && hasFinePointer ? 'desktop' : 'mobile';
}

const BUDGETS: Record<DeviceTier, { min: number; max: number }> = {
  desktop: { min: 3000, max: 5000 },
  mobile: { min: 800, max: 1500 },
};

export function particleBudget(tier: DeviceTier): { min: number; max: number } {
  return BUDGETS[tier];
}
