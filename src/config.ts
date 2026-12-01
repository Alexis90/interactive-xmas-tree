export const PALETTE = {
  forestBlack: '#041510',
  emerald: '#064e38',
  gold: '#d4af37',
  champagne: '#f5e6c8',
  ivory: '#fff9ec',
} as const;

import { stringsFor } from './i18n';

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
  /**
   * Language of the on-screen guides and of the default greeting:
   * 'en' | 'fr' | 'zh' | 'es' | 'ru' (regional tags like "fr-FR" accepted). Falls back to English.
   */
  language?: string;
  gestures: boolean;
  autoplayMusic: boolean;
}

export const DEFAULT_CONFIG: ChristmasTreeConfig = {
  photos: [],
  gestures: false,
  autoplayMusic: true,
};

/** Sentence shown when the parent passes no greeting at all (English; see `language`). */
export const DEFAULT_GREETING = stringsFor('en').defaultGreeting;

/**
 * The sentence to write in particles: the parent's full `greeting` if given,
 * else the legacy `firstName` + `greetingText` combination, else the default greeting in the configured language.
 */
export function resolveGreeting(
  config: Pick<ChristmasTreeConfig, 'greeting' | 'greetingText' | 'firstName' | 'language'>,
): string {
  const full = config.greeting?.trim();
  if (full) return full;
  const body = config.greetingText?.trim();
  const name = config.firstName?.trim();
  const copy = stringsFor(config.language);
  if (!body && !name) return copy.defaultGreeting;
  return composeGreeting(body || copy.legacyGreetingBody, name);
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
