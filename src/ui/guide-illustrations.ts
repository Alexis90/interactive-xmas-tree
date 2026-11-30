/**
 * Animated SVG illustrations for the controls guide. Static markup only (no user input),
 * animated purely with the CSS in GUIDE_STYLES so they cost nothing when the guide is hidden.
 */

export type IllustrationKey =
  | 'pinch'
  | 'pinchdrag'
  | 'twohand'
  | 'point'
  | 'palm'
  | 'click'
  | 'drag'
  | 'scroll'
  | 'clickphoto'
  | 'tap'
  | 'swipe'
  | 'twofinger'
  | 'tapphoto';

const GOLD = '#d8b46a';
const SPARK = '#ffd98a';
const SKIN = '#f4e9d2';
const INK = '#0b3a2c';
const SLEEVE = '#0a6648';

/** A front-facing hand; fingers carry classes so poses and animations can move them. */
function hand(strokeWidth = 2, sleeve = 16): string {
  return `<g fill="${SKIN}" stroke="${INK}" stroke-width="${strokeWidth}" stroke-linejoin="round">
<rect class="g-f g-idx" x="40" y="20" width="11" height="46" rx="5.5"/>
<rect class="g-f g-mid" x="53" y="14" width="11" height="52" rx="5.5"/>
<rect class="g-f g-ring" x="66" y="18" width="11" height="48" rx="5.5"/>
<rect class="g-f g-pky" x="78.5" y="28" width="10" height="38" rx="5"/>
<rect x="38" y="56" width="51" height="44" rx="16"/>
<rect class="g-f g-thb" x="29" y="52" width="11" height="36" rx="5.5"/>
<rect x="46" y="97" width="35" height="9" rx="3" fill="${GOLD}" stroke="none"/>
<rect x="48" y="105" width="31" height="${sleeve}" fill="${SLEEVE}" stroke="none"/>
</g>`;
}

const ORBIT_PATH = `<ellipse cx="60" cy="110" rx="48" ry="7" fill="none" stroke="${GOLD}" stroke-width="2" stroke-dasharray="4 5" opacity="0.8"/>
<path d="M17 104 L11 110 L18 114 M103 104 L109 110 L102 114" fill="none" stroke="${GOLD}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;

const MOUSE_BODY = `<g fill="none" stroke="${SKIN}" stroke-width="3" stroke-linecap="round">
<rect x="40" y="30" width="40" height="62" rx="20"/>
<path d="M60 30 V54 M40 54 H80"/>
</g>`;
const MOUSE_LEFT = 'M58.5 32 V52.5 H41.5 V50 A18.5 18.5 0 0 1 58.5 32 Z';
const MOUSE_WHEEL = `<rect x="57" y="37" width="6" height="11" rx="3" fill="${SKIN}"/>`;

const POLAROID = `<rect x="24" y="16" width="52" height="64" rx="2" fill="#fff9ec"/>
<rect x="29" y="21" width="42" height="42" fill="${SLEEVE}"/>
<path d="M50 28 L61 56 L39 56 Z" fill="${GOLD}"/>`;

const ARROWS_APART = `<path d="M50 22 H30 M36 16 L30 22 L36 28 M70 22 H90 M84 16 L90 22 L84 28" fill="none" stroke="${GOLD}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;

function svg(cls: string, body: string): string {
  return `<svg viewBox="0 0 120 120" aria-hidden="true" focusable="false" class="${cls}">${body}</svg>`;
}

export const ILLUSTRATIONS: Record<IllustrationKey, string> = {
  pinch: svg(
    'g-anim-pinch',
    `${hand()}<g class="g-f g-spark" fill="none" stroke="${SPARK}" stroke-width="2.5" stroke-linecap="round">
<circle cx="32.5" cy="46" r="8"/><path d="M32.5 32 V28 M32.5 60 V64 M18 46 H14 M47 46 H51"/></g>`,
  ),
  pinchdrag: svg(
    'g-held',
    `${ORBIT_PATH}<g class="g-sway"><g transform="translate(0 -8)">${hand(2, 10)}
<circle cx="32.5" cy="46" r="4" fill="${SPARK}"/></g></g>`,
  ),
  twohand: svg(
    'g-held',
    `${ARROWS_APART}
<g class="g-apart-l"><g transform="translate(60 40) scale(-0.55 0.55)">${hand(3)}</g></g>
<g class="g-apart-r"><g transform="translate(60 40) scale(0.55 0.55)">${hand(3)}</g></g>`,
  ),
  point: svg(
    'g-point',
    `${hand()}<circle cx="45.5" cy="21" r="12" fill="none" stroke="rgba(255,249,236,0.25)" stroke-width="3"/>
<circle class="g-f g-dwell" cx="45.5" cy="21" r="12" fill="none" stroke="${SPARK}" stroke-width="3" stroke-linecap="round"/>
<text x="66" y="12" fill="${GOLD}" font-family="Inter, system-ui, sans-serif" font-size="9" font-weight="600">1 s</text>`,
  ),
  palm: svg('g-palm', `<circle class="g-f g-halo" cx="62" cy="60" r="54" fill="${GOLD}"/>${hand()}`),
  click: svg(
    '',
    `<circle class="g-f g-ripple" cx="44" cy="20" r="8" fill="none" stroke="${SPARK}" stroke-width="2"/>
<path class="g-press" d="${MOUSE_LEFT}" fill="${GOLD}"/>${MOUSE_BODY}${MOUSE_WHEEL}`,
  ),
  drag: svg(
    '',
    `${ORBIT_PATH}<g class="g-sway"><g transform="translate(0 -12)">
<path d="${MOUSE_LEFT}" fill="${GOLD}"/>${MOUSE_BODY}${MOUSE_WHEEL}</g></g>`,
  ),
  scroll: svg(
    '',
    `<path class="g-chev-up" d="M51 20 L60 11 L69 20" fill="none" stroke="${SPARK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
<path class="g-chev-dn" d="M51 101 L60 110 L69 101" fill="none" stroke="${SPARK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
<g fill="none" stroke="${SKIN}" stroke-width="3" stroke-linecap="round"><rect x="40" y="28" width="40" height="62" rx="20"/><path d="M60 28 V52 M40 52 H80"/></g>
<rect class="g-wheel" x="56" y="34" width="8" height="13" rx="4" fill="${GOLD}"/>
<text x="88" y="64" fill="${GOLD}" font-family="Inter, system-ui, sans-serif" font-size="13" font-weight="600">+</text>
<text x="88" y="80" fill="${GOLD}" font-family="Inter, system-ui, sans-serif" font-size="13" font-weight="600">−</text>`,
  ),
  clickphoto: svg(
    '',
    `<g class="g-f g-pop">${POLAROID}</g>
<circle class="g-f g-ripple2" cx="56" cy="50" r="7" fill="none" stroke="${SPARK}" stroke-width="2"/>
<g class="g-cursor"><path d="M0 0 L0 22 L6 16.5 L10 26 L14 24 L10 15 L17 15 Z" fill="#fff9ec" stroke="#041510" stroke-width="1.5" stroke-linejoin="round"/></g>`,
  ),
  tap: svg(
    'g-point',
    `<circle class="g-f g-ripple3" cx="45.5" cy="12" r="8" fill="none" stroke="${SPARK}" stroke-width="2"/>
<g class="g-tapmove"><g transform="translate(0 6)">${hand()}</g></g>`,
  ),
  swipe: svg(
    'g-point',
    `<path class="g-trail" d="M14 14 H106" fill="none" stroke="${SPARK}" stroke-width="3" stroke-linecap="round" stroke-dasharray="3 7"/>
<g class="g-sway"><g transform="translate(0 6)">${hand()}</g></g>`,
  ),
  twofinger: svg(
    '',
    `<path d="M52 52 L34 34 M34 44 V34 H44 M68 68 L86 86 M86 76 V86 H76" fill="none" stroke="${GOLD}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
<g class="g-tip-a"><circle cx="50" cy="50" r="9" fill="${SKIN}" stroke="${INK}" stroke-width="2"/></g>
<g class="g-tip-b"><circle cx="70" cy="70" r="9" fill="${SKIN}" stroke="${INK}" stroke-width="2"/></g>`,
  ),
  tapphoto: svg(
    '',
    `<g class="g-f g-pop">${POLAROID}</g>
<circle class="g-f g-ripple2" cx="56" cy="50" r="7" fill="none" stroke="${SPARK}" stroke-width="2"/>`,
  ),
};

/** Small icon for the minimised pill (a raised hand). */
export const ICON_HAND = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 11V6a2 2 0 0 0-4 0v5"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/></svg>`;
export const ICON_CHEVRON_DOWN = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>`;
export const ICON_PREV = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>`;
export const ICON_NEXT = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>`;
