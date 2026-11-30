import { describe, it, expect } from 'vitest';
import { composeGreeting, resolveGreeting, DEFAULT_GREETING } from './config';

describe('resolveGreeting', () => {
  it('falls back to the default sentence when nothing is passed', () => {
    expect(resolveGreeting({})).toBe('Alexis, thank you for a wonderful year');
    expect(resolveGreeting({ greeting: '   ' })).toBe(DEFAULT_GREETING);
  });

  it('uses the full greeting verbatim and ahead of the legacy options', () => {
    expect(resolveGreeting({ greeting: ' Merry Christmas, dear Sam! ' })).toBe('Merry Christmas, dear Sam!');
    expect(resolveGreeting({ greeting: 'Hi team', firstName: 'Bob', greetingText: 'Ignored' })).toBe('Hi team');
  });

  it('still supports the legacy first-name / greeting-text pair', () => {
    expect(resolveGreeting({ firstName: 'Alice' })).toBe('Alice, thank you for a wonderful year');
    expect(resolveGreeting({ greetingText: 'Happy holidays' })).toBe('Happy holidays');
  });
});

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
