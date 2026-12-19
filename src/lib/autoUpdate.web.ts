import { useEffect, useRef } from 'react';

const ENTRY_RE = /_expo\/static\/js\/web\/entry-[a-f0-9]+\.js/;
const TRIED = 'fitale:update-tried';

function canTry(latest: string): boolean {
  try {
    const t = JSON.parse(localStorage.getItem(TRIED) ?? 'null') as { v: string; at: number } | null;
    if (!t) return true;
    return t.v !== latest && Date.now() - t.at > 60_000;
  } catch {
    return false;
  }
}

function markTried(latest: string) {
  try {
    localStorage.setItem(TRIED, JSON.stringify({ v: latest, at: Date.now() }));
  } catch {
    // storage full / blocked: skip
  }
}

/** Bundle the running page was loaded with, and the app's root URL (e.g. …/fitale/). */
function currentEntry(): { entry: string; root: string } | null {
  for (const s of Array.from(document.scripts)) {
    const m = s.src.match(ENTRY_RE);
    if (m) return { entry: m[0], root: s.src.slice(0, s.src.indexOf('_expo/')) };
  }
  return null;
}

/**
 * Installed web app (iPhone home screen): when the app opens or comes back to
 * the foreground, ask the server for the latest page, bypassing the cache. If it
 * points to a newer bundle, save the data and reload once, so a new version shows
 * up without waiting for the cache or removing the icon.
 */
export function useAutoUpdate(ready: boolean, flush: () => Promise<void>) {
  const busy = useRef(false);
  const flushRef = useRef(flush);
  flushRef.current = flush;

  useEffect(() => {
    if (!ready || typeof document === 'undefined') return;
    const check = async () => {
      if (busy.current || document.visibilityState !== 'visible') return;
      const running = currentEntry();
      if (!running) return; // dev server: no hashed bundle
      busy.current = true;
      try {
        // 'reload' goes to the network and also refreshes the browser cache for the page
        // the root page, not the current route (deep links are served by 404.html)
        const res = await fetch(running.root, { cache: 'reload' });
        const latest = res.ok ? (await res.text()).match(ENTRY_RE)?.[0] : undefined;
        // at most one try per version, remembered across reloads (localStorage), and never
        // more than one reload a minute: a stubborn cache can never cause a reload loop
        if (latest && latest !== running.entry && canTry(latest)) {
          markTried(latest);
          await flushRef.current();
          // a new URL skips the cached copy of the page
          window.location.replace(`${running.root}?v=${latest.slice(-12, -3)}`);
        }
      } catch {
        // offline: keep the version we have
      } finally {
        busy.current = false;
      }
    };
    check();
    const onVisible = () => {
      if (document.visibilityState === 'visible') check();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [ready]);
}
