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
  /** Optional recipient first name; the greeting becomes "NAME, thank you for...". */
  firstName?: string;
  /** Optional custom wax-seal logo: an SVG URL / path, or raw `<svg>` markup. */
  sealLogo?: string;
  /** Optional background-music URL. Defaults to the bundled holiday loop; set it when your bundler does not copy package assets. */
  musicUrl?: string;
  gestures: boolean;
  autoplayMusic: boolean;
}

export const DEFAULT_CONFIG: ChristmasTreeConfig = {
  photos: [],
  greetingText: 'Thank you for a wonderful year',
  gestures: false,
  autoplayMusic: true,
};

/**
 * Builds the particle greeting. With a first name, "Thank you for a wonderful year"
 * becomes "Alice, thank you for a wonderful year".
 */
export function composeGreeting(greetingText: string, firstName?: string): string {
  const name = firstName?.trim();
  if (!name) return greetingText;
  const text = greetingText.trim();
  if (!text) return name;
  const firstWord = text.split(/\s+/)[0];
  // Keep acronyms / "I" untouched; otherwise lower-case the leading letter.
  const keepCase = firstWord.length === 1 ? firstWord === 'I' : firstWord === firstWord.toUpperCase();
  const body = keepCase ? text : text.charAt(0).toLowerCase() + text.slice(1);
  return `${name}, ${body}`;
}
