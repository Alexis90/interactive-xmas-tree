# interactive-christmas-tree

A drop-in, embeddable 3D Christmas card, shipped as a Web Component (`<christmas-tree>`).

An emerald envelope floats in, sealed with gold wax (or your own logo). Open it and thousands of glowing particles burst out, write the greeting you pass in ("Alexis, thank you for a wonderful year" by default), then spiral into a Christmas tree hung with your photos as Polaroids. Orbit around the tree, click a photo to enlarge it, or drive the whole thing with **hand gestures** through the webcam.

- Works anywhere: plain HTML, React, Vue, Angular, Svelte. It's a standard Custom Element.
- Built on [three.js](https://threejs.org/). Unmounting disposes every GPU resource.
- Personalised per recipient: first name, photos, wax-seal logo, music.

> This project is **not published to the npm registry**. Install it from GitHub, from a `.tgz` file, or by copying the built files. All three options are covered below.

---

## Contents

- [Try the demo](#try-the-demo)
- [Install & integrate](#install--integrate)
  - [Option A: Install straight from GitHub](#option-a--install-straight-from-github)
  - [Option B: Pack a `.tgz` and share the file](#option-b--pack-a-tgz-and-share-the-file)
  - [Option C: Plain `<script>` tag, no build tools](#option-c--plain-script-tag-no-build-tools)
- [Usage](#usage)
- [Options](#options)
- [Controls](#controls)
  - [Mouse, touch & keyboard](#mouse-touch--keyboard)
  - [Hand gestures](#hand-gestures)
- [Notes for integrators](#notes-for-integrators)
- [Development](#development)
- [License & credit](#license--credit)

---

## Try the demo

```bash
git clone https://github.com/alexis90/xmas2026.git
cd xmas2026
npm install
npm run dev
```

Open the URL Vite prints and add **`/demo/`** to it (e.g. `http://localhost:5173/demo/`). The demo uses sample photos, a sample wax-seal logo and has hand gestures enabled; allow the camera to try them.

---

## Install & integrate

Every option needs **three.js** alongside it (a peer dependency), except Option C, which bundles it.

### Option A: Install straight from GitHub

npm can install from a Git repository directly. The package builds itself on install (`prepare` script).

```bash
npm install github:alexis90/xmas2026 three
# pin a tag or commit for reproducible builds:
npm install github:alexis90/xmas2026#v0.1.0 three
```

Then in your code:

```js
import 'interactive-christmas-tree'; // registers <christmas-tree>
```

### Option B: Pack a `.tgz` and share the file

Good for handing the component to another team, or for attaching to a GitHub Release.

```bash
# in this repo
npm install
npm run build
npm pack            # → interactive-christmas-tree-0.1.0.tgz
```

In the consuming app:

```bash
npm install ./path/to/interactive-christmas-tree-0.1.0.tgz three
```

`package.json` will then reference the file (`"interactive-christmas-tree": "file:…tgz"`). Commit the `.tgz` into the consuming repo, or host it somewhere and install by URL:

```bash
npm install https://github.com/alexis90/xmas2026/releases/download/v0.1.0/interactive-christmas-tree-0.1.0.tgz three
```

### Option C: Plain `<script>` tag, no build tools

For static pages, CMSs or intranet pages. Build once (`npm run build`), then copy these to your web server **keeping the same folder layout**:

```
your-site/
└─ christmas-tree/
   ├─ dist/interactive-christmas-tree.standalone.js   ← one file, three.js included
   └─ assets/holiday-loop.mp3                         ← background music
```

```html
<script type="module" src="/christmas-tree/dist/interactive-christmas-tree.standalone.js"></script>

<christmas-tree
  style="display:block; width:100%; height:100vh"
  greeting="Alice, thank you for a wonderful year"
  photos='["/photos/1.jpg", "/photos/2.jpg"]'
></christmas-tree>
```

Which build file to pick:

| File in `dist/`                                | Use it when                                                            |
| ---------------------------------------------- | ---------------------------------------------------------------------- |
| `interactive-christmas-tree.js` (ESM)          | Your app has a bundler (Vite, webpack, Angular CLI, Next.js…). Shares your app's `three`. Typed. |
| `interactive-christmas-tree.standalone.js`     | No bundler. Single ES module with `three` bundled in (~160 KB gzipped). |
| `interactive-christmas-tree.umd.cjs`           | Legacy CommonJS / `<script>` setups that already load a global `THREE`. |

---

## Usage

The component **fills its parent**, so give it a size with CSS. It plays the full intro every time it is mounted; your page decides *when* to mount it (on load, on a button click, once per visitor…).

### HTML (any framework)

```html
<christmas-tree
  greeting="Alice, thank you for a wonderful year"
  photos='["https://your-cdn/a.jpg", "https://your-cdn/b.jpg"]'
  seal-logo="https://your-cdn/company-logo.svg"
  gestures="true"
></christmas-tree>
```

### JavaScript / TypeScript

```js
import { mountChristmasTree } from 'interactive-christmas-tree';

const handle = mountChristmasTree(document.getElementById('tree-slot'), {
  greeting: 'Alice, thank you for a wonderful year', // written in particles exactly as given
  photos: ['https://your-cdn/a.jpg', 'https://your-cdn/b.jpg'],
  sealLogo: '/assets/company-logo.svg',  // URL, path, or raw '<svg>…</svg>' markup
  gestures: true,
});

// later, e.g. when the user closes the card:
handle.unmount();
```

### Framework notes

- **React**: use `<christmas-tree greeting="Alice, thank you!" photos={JSON.stringify(urls)} />`, or call `mountChristmasTree` in a `useEffect` and `unmount()` in its cleanup.
- **Vue 3**: tell the compiler it's a custom element: `compilerOptions.isCustomElement = (tag) => tag === 'christmas-tree'`. In Vue 2, add it to `Vue.config.ignoredElements`.
- **Angular**: add `CUSTOM_ELEMENTS_SCHEMA` to the module/standalone component `schemas`.

Attributes are read **when the element is attached**. To change them, remove the element and add a new one.

---

## Options

| Attribute        | JS option       | Default                              | Description |
| ---------------- | --------------- | ------------------------------------ | ----------- |
| `photos`         | `photos`        | `[]`                                 | JSON array of image URLs (20–40 recommended). Images from another domain must be served with CORS headers. |
| `greeting`       | `greeting`      | `"Alexis, thank you for a wonderful year"` (in the chosen `language`) | The full sentence written in particles, used exactly as given. It wraps onto several centred lines when it doesn't fit the screen width (phones, long sentences); Chinese wraps between characters. Shorter sentences stay bigger and easier to read. |
| `language`       | `language`      | `"en"`                               | Language of the on-screen guides (controls guide, camera hint, sound hint) and of the default greeting: `en`, `fr`, `zh`, `es` or `ru`. Regional tags such as `fr-FR` or `zh-CN` are accepted; anything else falls back to English. |
| `first-name`     | `firstName`     | none                                 | *Deprecated, use `greeting`.* Recipient's first name, prefixed to `greeting-text`. Ignored when `greeting` is set. |
| `greeting-text`  | `greetingText`  | `"Thank you for a wonderful year"`   | *Deprecated, use `greeting`.* Sentence body combined with `first-name`. Ignored when `greeting` is set. |
| `seal-logo`      | `sealLogo`      | gold star                            | Custom wax-seal logo: SVG URL or path (raw `<svg>` markup also accepted). Fitted inside the round seal in its own colours. Falls back to the star if it can't load (cross-origin URLs need CORS). |
| `gestures`       | `gestures`      | `false`                              | Enables [hand gestures](#hand-gestures) through the webcam. |
| `autoplay-music` | `autoplayMusic` | `true`                               | Starts the background music after the first interaction (browsers require one). Starts muted; the speaker icon top-right toggles sound. |
| `music-url`      | `musicUrl`      | bundled `assets/holiday-loop.mp3`    | Use your own music file. See [Notes for integrators](#notes-for-integrators). |

---

## Controls

The experience runs in stages: **envelope → burst → greeting → tree → explore**. Most controls apply once the tree is formed (the *explore* stage, where the tree slowly turns on its own).

### On-screen guide

A small "How to explore" window in the bottom-left corner (bottom-centre on phones, where it starts folded into its button) shows the controls for the current stage, each with an animated illustration:

- **Envelope:** how to open it (pinch, click or tap).
- **Tree formed:** orbit, zoom and open a photo. While you're idle it rotates through them; while you orbit, zoom or point, it jumps to that tip and holds it until you've been idle for a few seconds.
- **Photo open:** how to release the photo.
- **Transitions** (burst, greeting, spiral): hidden.

With `gestures="true"` it starts on the **Hand** tab and shows a small mirrored camera preview. While the camera is on, the guide stays open (on phones it stays folded until tapped). If the camera is unavailable, the Hand tab disappears and the guide minimises itself after a few interactions or 20 seconds of exploring. The "How to explore" button brings it back.

### Mouse, touch & keyboard

| Action                          | Result                                  | Stage    |
| ------------------------------- | --------------------------------------- | -------- |
| Click / tap anywhere            | Open the envelope                       | Envelope |
| Drag (one finger on touch)      | Orbit around the tree                   | Explore  |
| Scroll wheel / two-finger pinch | Zoom in / out                           | Explore  |
| Right-drag / two-finger drag    | Pan                                     | Explore  |
| Click / tap a photo             | Enlarge the photo                       | Explore  |
| Click / tap again, or `Esc`     | Close the enlarged photo                | Photo open |
| Speaker icon (top-right)        | Mute / unmute music                     | Any      |

### Hand gestures

Enable with `gestures="true"`. The browser asks for camera permission; nothing is recorded or sent anywhere, and hand tracking runs locally in the page. Movements are **mirrored**, like looking in a mirror.

| Gesture | How to do it | Result | Stage |
| ------- | ------------ | ------ | ----- |
| 🤏 **Pinch** | Touch thumb tip to index tip | Open the envelope | Envelope |
| 🤏↔️ **Pinch & drag** (one hand) | Hold a pinch and move your hand | Orbit around the tree | Explore |
| 🤏 🤏 **Two-hand pinch** | Pinch with both hands, then move them apart / together | Zoom in / zoom out | Explore |
| ☝️ **Point & hold** | Index finger out, other fingers curled; aim the on-screen cursor at a photo and hold **1 second** (the ring fills up) | Enlarge that photo | Explore |
| ✋ **Open palm** | Show a flat open hand, fingers spread, for **½ second** | Close the enlarged photo | Photo open |

The tree stops auto-rotating while you pinch-drag, zoom or point, and resumes when you let go.

**Requirements for gestures**
- A webcam, and the page served over **HTTPS** (or `localhost`). Browsers only allow the camera there.
- Internet access: the hand-tracking model ([MediaPipe Hands](https://developers.google.com/mediapipe)) is loaded from the jsDelivr CDN the first time gestures are enabled. It is not downloaded at all when `gestures` is off.
- Good lighting and your hand fully in frame work best.

---

## Notes for integrators

- **Music with bundlers.** The music file sits in the package's `assets/` folder and is found relative to the loaded script. That works for Options B/C and most setups. Some bundlers (e.g. Vite's dependency pre-bundling) move the code without copying the file. If the music doesn't play, copy `node_modules/interactive-christmas-tree/assets/holiday-loop.mp3` into your public folder and set `music-url="/holiday-loop.mp3"`.
- **CORS.** Photos and seal logos loaded from another domain must send `Access-Control-Allow-Origin`, or WebGL can't use them (the photo is skipped; the seal keeps its star).
- **Sizing.** The element is `display:block` and fills its container. A container with zero height shows nothing.
- **Performance.** Particle count adapts to the device. Unmount the component when it's no longer visible to free the GPU.

---

## Development

```bash
npm install
npm run dev        # demo at http://localhost:5173/demo/
npm test           # unit tests (Vitest)
npm run build      # dist/: ESM, UMD, standalone bundle + .d.ts types
npm pack           # .tgz for Option B
```

> **Windows:** run the tests from a path that starts with an upper-case drive letter (`C:\…`, not `c:\…`), otherwise Vitest 1.x reports "No test suite found".

Project layout: `src/scene/` (envelope, particles, tree, polaroids, lights), `src/gestures/` (webcam hand tracking), `src/sequence/` (stage state machine), `src/audio/`, `demo/` (demo page), `assets/` (music).

---

## License & credit

[MIT](LICENSE) © 2026 [alexis90](https://github.com/alexis90).

You're free to use, modify, redistribute, and even publish this to npm under your own name. Just **keep the copyright notice and credit the original author**, for example:

> Based on [interactive-christmas-tree](https://github.com/alexis90/xmas2026) by [alexis90](https://github.com/alexis90).

The background music in `assets/holiday-loop.mp3` is part of this repository; check its terms before reusing it separately.
