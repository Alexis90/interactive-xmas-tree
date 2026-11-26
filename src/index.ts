import { ChristmasTreeElement } from './christmas-tree-element';

export { ChristmasTreeElement } from './christmas-tree-element';
export { PALETTE, DEFAULT_CONFIG, type ChristmasTreeConfig } from './config';

if (typeof customElements !== 'undefined' && !customElements.get('christmas-tree')) {
  customElements.define('christmas-tree', ChristmasTreeElement);
}
