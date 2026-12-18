// After `expo export --platform web`: make dist/ installable on the iPhone/Android
// home screen (manifest, Apple tags) and add a 404.html fallback for static hosts.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';

const base = (process.env.WEB_BASE_URL ?? '').replace(/\/$/, '');
const file = 'dist/index.html';
let html = readFileSync(file, 'utf8');

const tags = `
    <link rel="manifest" href="${base}/manifest.webmanifest" />
    <link rel="apple-touch-icon" href="${base}/icon-180.png" />
    <meta name="theme-color" content="#060709" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="FITALE" />
    <style>
      /* iPhone home-screen app: iOS starts the app one status bar short and paints the
         rest with the html colour. A page at least as tall as the screen (in normal flow,
         not position:fixed) makes iOS give it the full height, so the app's own
         background and glass tab bar reach the bottom edge. */
      html, body { background: #060709; }
      @media (display-mode: standalone) {
        html, body { height: 100vh; }
        html { min-height: min(100lvh, calc(100% + env(safe-area-inset-top))); }
      }
    </style>`;

if (!html.includes('rel="manifest"')) html = html.replace('</head>', `${tags}\n  </head>`);
// let content draw under the notch; the app pads itself with safe-area insets
html = html.replace(/<meta name="viewport" content="([^"]*)"/, (m, c) =>
  c.includes('viewport-fit') ? m : `<meta name="viewport" content="${c}, viewport-fit=cover"`,
);
writeFileSync(file, html);
copyFileSync(file, 'dist/404.html');
console.log(`PWA tags added (base "${base || '/'}")`);
