export const PALETTE = {
  forestBlack: '#041510',
  emerald: '#064e38',
  gold: '#d4af37',
  champagne: '#f5e6c8',
  ivory: '#fff9ec',
} as const;

export interface ChristmasTreeConfig {
  photos: string[];
  greetingText: string;
  gestures: boolean;
  autoplayMusic: boolean;
}

export const DEFAULT_CONFIG: ChristmasTreeConfig = {
  photos: [],
  greetingText: 'Thank you for a wonderful year',
  gestures: false,
  autoplayMusic: true,
};
