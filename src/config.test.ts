import { describe, it, expect } from 'vitest';
import { composeGreeting } from './config';

describe('composeGreeting', () => {
  it('returns the greeting unchanged without a first name', () => {
    expect(composeGreeting('Thank you for a wonderful year')).toBe('Thank you for a wonderful year');
    expect(composeGreeting('Thank you for a wonderful year', '   ')).toBe('Thank you for a wonderful year');
  });

  it('prefixes the name and lower-cases the leading letter', () => {
    expect(composeGreeting('Thank you for a wonderful year', 'Alice')).toBe('Alice, thank you for a wonderful year');
  });

  it('trims the name and keeps "I" / acronyms as-is', () => {
    expect(composeGreeting('I loved this year', ' Bob ')).toBe('Bob, I loved this year');
    expect(composeGreeting('GPS team says thanks', 'Bob')).toBe('Bob, GPS team says thanks');
  });
});
