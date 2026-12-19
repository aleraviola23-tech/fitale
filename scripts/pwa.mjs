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
      /* Transparent status bar: the app draws under the clock and battery.
         iOS 26 then stops the home-screen app one status bar short of the bottom
         (WebKit 301108) and fills that strip with the html background, which no CSS can
         reach. So html stays exactly the app colour and the page is NOT made taller than
         the viewport (that pushed the tab bar into the strip): the app fades into this
         colour at the bottom instead (src/components/SafeAreaFix.tsx).
         iOS reads the status bar style only when the icon is added. */
      html, body { background: #060709; }
    </style>`;

if (!html.includes('rel="manifest"')) html = html.replace('</head>', `${tags}\n  </head>`);
// let content draw under the notch; the app pads itself with safe-area insets
html = html.replace(/<meta name="viewport" content="([^"]*)"/, (m, c) =>
  c.includes('viewport-fit') ? m : `<meta name="viewport" content="${c}, viewport-fit=cover"`,
);
writeFileSync(file, html);
copyFileSync(file, 'dist/404.html');
console.log(`PWA tags added (base "${base || '/'}")`);
