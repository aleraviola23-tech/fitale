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
    <meta name="apple-mobile-web-app-status-bar-style" content="black" />
    <meta name="apple-mobile-web-app-title" content="ALEFIT" />
    <style>
      /* Solid black status bar on purpose: with "black-translucent" iOS 26 lays the
         home-screen app out one status bar short and leaves an unpaintable band at the
         bottom (WebKit 301108 / 313800). iOS reads this style only when the icon is
         added, so an existing install must be removed and added again once.
         iOS paints that bar with the body background (measured on the device), so in the
         installed app body gets the olive of the top glow and the app fades out of the
         same colour (STATUS_TINT in src/components/theme.ts): no visible band. The app's
         root view covers the page everywhere else. */
      html, body { background: #060709; }
      @media (display-mode: standalone) {
        html, body { background: #242b14; }
        /* inert with the solid bar (top inset 0); helps installs that still have the old style */
        html { min-height: min(100lvh, calc(100% + env(safe-area-inset-top, 0px))); }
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
