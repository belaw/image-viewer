# Image Viewer

A minimal image viewer with zoom, pan, rotation and fit-to-window. It runs as a desktop app (Electron) or in the browser at **https://belaw.github.io/image-viewer/**.

## Usage

- **Browser:** open `https://belaw.github.io/image-viewer/?image=<url-encoded image URL>`, or use the [browser extension](#browser-extension).
- **Desktop:** `npm start -- path/to/image.png`

The current view (position, zoom, rotation, toggles) is stored in the URL, so reloading or sharing the link keeps it.

| Input       | Action                                                    |
| ----------- | --------------------------------------------------------- |
| Drag        | Pan                                                       |
| Mouse wheel | Zoom at the cursor                                        |
| Arrow keys  | Pan                                                       |
| `M`         | Toggle the menu                                           |
| Menu        | Fit, 1:1, center, rotate, pixelated, outline, full screen |

## Development

Requires Node.js 22.12 or newer.

```sh
npm install
npm start            # run the desktop app (downloads Electron on first run)
npm test             # unit tests (node:test)
npm run lint         # ESLint
npm run format       # Prettier
```

There is no build step: `index.html`, `css/` and `src/` are served as-is by GitHub Pages from the `master` branch.

| Path                 | Contents                                                                |
| -------------------- | ----------------------------------------------------------------------- |
| `index.html`, `css/` | The viewer page                                                         |
| `src/`               | Page scripts (ES modules); `view-utils.js` holds pure, tested helpers   |
| `electron/`          | Electron main process                                                   |
| `browser-extension/` | Manifest V3 extension adding "Open in Image Viewer" to the context menu |
| `test/`              | Unit tests                                                              |

## Browser extension

Chromium browsers (Chrome, Edge, …): open `chrome://extensions`, enable Developer mode, choose **Load unpacked** and select `browser-extension/`. Right-click an image or link and choose **Open in Image Viewer**.
