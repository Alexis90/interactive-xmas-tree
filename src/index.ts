import { ChristmasTreeElement } from './christmas-tree-element';

export { ChristmasTreeElement } from './christmas-tree-element';
export { mountChristmasTree } from './mount';
export { normalizeLanguage, SUPPORTED_LANGUAGES, type Language } from './i18n';
export { PALETTE, DEFAULT_CONFIG, composeGreeting, type ChristmasTreeConfig } from './config';

if (typeof customElements !== 'undefined' && !customElements.get('christmas-tree')) {
  customElements.define('christmas-tree', ChristmasTreeElement);
}
