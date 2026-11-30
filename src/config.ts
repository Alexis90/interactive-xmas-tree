export const PALETTE = {
  forestBlack: '#041510',
  emerald: '#064e38',
  gold: '#d4af37',
  champagne: '#f5e6c8',
  ivory: '#fff9ec',
} as const;

export interface ChristmasTreeConfig {
  photos: string[];
  /**
   * The full sentence written in particles, used exactly as given
   * (e.g. "Alexis, thank you for a wonderful year"). Takes precedence over
   * `greetingText` / `firstName`. Falls back to DEFAULT_GREETING.
   */
  greeting?: string;
  /** @deprecated Prefer `greeting`. Sentence body, combined with `firstName`. */
  greetingText?: string;
  /** @deprecated Prefer `greeting`. Recipient first name; prefixes `greetingText`. */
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
  gestures: false,
  autoplayMusic: true,
};

/** Sentence shown when the parent passes no greeting at all. */
export const DEFAULT_GREETING = 'Alexis, thank you for a wonderful year';

const LEGACY_GREETING_BODY = 'Thank you for a wonderful year';

/**
 * The sentence to write in particles: the parent's full `greeting` if given,
 * else the legacy `firstName` + `greetingText` combination, else DEFAULT_GREETING.
 */
export function resolveGreeting(config: Pick<ChristmasTreeConfig, 'greeting' | 'greetingText' | 'firstName'>): string {
  const full = config.greeting?.trim();
  if (full) return full;
  const body = config.greetingText?.trim();
  const name = config.firstName?.trim();
  if (!body && !name) return DEFAULT_GREETING;
  return composeGreeting(body || LEGACY_GREETING_BODY, name);
}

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
