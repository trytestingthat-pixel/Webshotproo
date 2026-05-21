# WebShot Pro

AI-powered full-page screenshot and screen recording Chrome extension.

## Features

- Multi-pass tiled viewport capture (2x-16x scale)
- Full-page screenshots up to 16,000px
- Social media presets (Facebook, Instagram, Twitter, LinkedIn)
- Screen recording (MP4/WebM/GIF)
- Element selector & annotation tools
- Scheduled captures
- Batch multi-URL capture
- Remote configuration system with kill-switch
- Dark/light mode toggle
- Watermark overlays
- QR code generation
- Capture history gallery

## Architecture

```
webshot-pro/
├── manifest.json
├── background/service-worker.js
├── content/capture.js
├── offscreen/
│   ├── offscreen.html
│   └── offscreen.js
├── popup/
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
├── recorder/recorder.js
├── lib/
│   ├── config-loader.js
│   ├── canvas-stitch.js
│   └── gif.js
├── options/
│   ├── options.html
│   └── options.js
└── assets/icons/
```

## Build Phases

- [x] Phase 1: Foundation (Manifest, Service Worker, Config Loader)
- [x] Phase 2: Screenshot Engine (Capture, Canvas Stitch, Offscreen)
- [ ] Phase 3: Recorder Module (MediaRecorder, GIF encoding)
- [ ] Phase 4: Popup UI (Dark Pro theme, tabs, settings)
- [ ] Phase 5: Advanced Features (Selector, Annotation, Scheduler, Batch)
- [ ] Phase 6: Polish (Error handling, i18n, icons, testing)

## Configuration

Remote config endpoint: `https://nayem.net/webshot/config.json`

Cached locally, refreshed every 6 hours. Fallback to hardcoded defaults if fetch fails.

## Development

1. Clone this repo
2. Open `chrome://extensions`
3. Enable Developer mode
4. Click "Load unpacked"
5. Select this directory

## Quality Standards

- ES2022+ async/await
- Defensive DOM access
- Manifest V3 compliant
- ImageBitmap cleanup
- Comprehensive error handling
- All libraries bundled locally

No emojis, SVG logos only. Minimal 10-30-60 color gradient.

## License

MIT
