# interactive-christmas-tree

A drop-in, embeddable 3D interactive Christmas tree Web Component. On every mount it plays the full sequence: an emerald envelope floats in; a click or tap opens it; thousands of glowing particles tornado upward, briefly form a greeting, then re-form into a Christmas tree; photographs hang on the tree as Polaroids you can orbit around and click to enlarge.

Three.js under the hood, shipped as a Custom Element so it works in plain HTML, Vue 2, React, Angular, anywhere.

## Install

```bash
npm install interactive-christmas-tree three
```

`three` is a peer dependency — if your app already uses it, no duplicate copy is bundled.

## Use it from HTML / CDN

```html
<script type="module" src="https://unpkg.com/interactive-christmas-tree/dist/interactive-christmas-tree.js"></script>

<christmas-tree
  photos='["https://your-cdn/a.jpg", "https://your-cdn/b.jpg"]'
  greeting-text="Thank you for a wonderful year"
></christmas-tree>
```

The component fills its parent — give the host element a size with CSS.

## Use it imperatively

```js
import { mountChristmasTree } from 'interactive-christmas-tree';

const host = document.getElementById('tree-slot');
const handle = mountChristmasTree(host, {
  photos: ['https://your-cdn/a.jpg', 'https://your-cdn/b.jpg'],
  greetingText: 'Thank you, team',
  gestures: false,
  autoplayMusic: true,
});

// later
handle.unmount();
```

## Props / attributes

| Attribute       | Prop            | Default                                | What it does                                                                                 |
| --------------- | --------------- | -------------------------------------- | -------------------------------------------------------------------------------------------- |
| `photos`        | `photos`        | `[]`                                   | JSON array of image URLs (20–40 recommended). Serve with CORS enabled.                       |
| `greeting-text` | `greetingText`  | `"Thank you for a wonderful year"`     | The particle-formed greeting that appears before the tree.                                   |
| `gestures`      | `gestures`      | `false`                                | When `true`, lazy-loads MediaPipe Hands and lets a pinch gesture open the envelope.          |
| `autoplay-music`| `autoplayMusic` | `true`                                 | Background music starts after the first user interaction (always starts muted per browser).  |

## Lifecycle

The library plays the full intro sequence every time it mounts. The host page decides *when* to mount — once per user, on button click, always on, up to you. Unmounting disposes all GPU resources cleanly.

## License

MIT
