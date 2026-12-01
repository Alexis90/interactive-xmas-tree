import { describe, it, expect, afterEach } from 'vitest';
import { normalizeLanguage, stringsFor, SUPPORTED_LANGUAGES } from './i18n';
import { resolveGreeting } from './config';
import { stepsFor, ControlsGuide } from './ui/controls-guide';
import { CameraHint } from './ui/camera-hint';
import './index';

describe('normalizeLanguage', () => {
  it('accepts codes, regional tags and names', () => {
    expect(normalizeLanguage('fr')).toBe('fr');
    expect(normalizeLanguage('fr-FR')).toBe('fr');
    expect(normalizeLanguage('zh_Hans')).toBe('zh');
    expect(normalizeLanguage(' ES ')).toBe('es');
    expect(normalizeLanguage('Русский')).toBe('ru');
    expect(normalizeLanguage('中文')).toBe('zh');
  });

  it('falls back to English for anything else', () => {
    expect(normalizeLanguage(undefined)).toBe('en');
    expect(normalizeLanguage('')).toBe('en');
    expect(normalizeLanguage('de')).toBe('en');
    expect(normalizeLanguage('klingon')).toBe('en');
  });
});

describe('translations', () => {
  it('every language has a tip for every illustration', () => {
    for (const lang of SUPPORTED_LANGUAGES) {
      for (const mode of ['hand', 'mouse', 'touch'] as const) {
        for (const stage of ['envelope', 'explore', 'photo'] as const) {
          const steps = stepsFor(mode, stage, lang);
          expect(steps.length).toBe(stepsFor(mode, stage).length);
          for (const s of steps) {
            expect(s.title.trim()).not.toBe('');
            expect(s.desc.trim()).not.toBe('');
          }
        }
      }
    }
  });

  it('localizes the default greeting, but never a greeting the parent passed', () => {
    expect(resolveGreeting({ language: 'fr' })).toBe('Alexis, merci pour cette merveilleuse année');
    expect(resolveGreeting({ language: 'zh' })).toBe(stringsFor('zh').defaultGreeting);
    expect(resolveGreeting({ language: 'xx' })).toBe('Alexis, thank you for a wonderful year');
    expect(resolveGreeting({ language: 'ru', greeting: 'Hello Sam' })).toBe('Hello Sam');
    expect(resolveGreeting({ language: 'es', firstName: 'Ana' })).toBe('Ana, gracias por un año maravilloso');
  });
});

describe('localized UI', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('renders the controls guide in the chosen language', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const guide = new ControlsGuide(host, { gestures: true, touch: false, language: 'fr' });
    expect(guide.root.textContent).toContain('Comment explorer');
    expect(guide.root.textContent).toContain('Pincez pour ouvrir');
    expect(guide.root.getAttribute('lang')).toBe('fr');
  });

  it('renders the camera hint in the chosen language', () => {
    const host = document.createElement('div');
    const hint = new CameraHint(host, 'es');
    hint.show('denied');
    expect(host.textContent).toContain('La cámara está bloqueada');
  });

  it('reads the language attribute on <christmas-tree>', () => {
    const el = document.createElement('christmas-tree') as any;
    el.setAttribute('language', 'ru-RU');
    document.body.appendChild(el);
    expect(el.config.language).toBe('ru');
    expect(el.shadowRoot.querySelector('.sound-hint').textContent).toContain('Включите звук');
  });

  it('defaults <christmas-tree> to English', () => {
    const el = document.createElement('christmas-tree') as any;
    document.body.appendChild(el);
    expect(el.config.language).toBe('en');
  });
});
