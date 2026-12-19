import { useEffect, useRef } from 'react';

const ENTRY_RE = /_expo\/static\/js\/web\/entry-[a-f0-9]+\.js/;
const TRIED = 'fitale:update-tried';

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
        // one try per version, so a stubborn cache can never cause a reload loop
        if (latest && latest !== running.entry && sessionStorage.getItem(TRIED) !== latest) {
          sessionStorage.setItem(TRIED, latest);
          await flushRef.current();
          window.location.reload();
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
