import { useEffect } from 'react';

type Sentinel = { release: () => Promise<void> };
type WakeNav = Navigator & { wakeLock?: { request: (t: 'screen') => Promise<Sentinel> } };

/**
 * Keeps the screen on while `active` (Screen Wake Lock API, iOS 16.4+ / Chrome).
 * The browser drops the lock when the page is hidden, so it is taken again on return.
 */
export function useScreenAwake(active: boolean) {
  useEffect(() => {
    const nav = typeof navigator !== 'undefined' ? (navigator as WakeNav) : undefined;
    if (!active || !nav?.wakeLock) return;
    let lock: Sentinel | null = null;
    let alive = true;
    const take = () => {
      if (document.visibilityState !== 'visible') return;
      nav
        .wakeLock!.request('screen')
        .then((l) => {
          if (alive) lock = l;
          else l.release().catch(() => {});
        })
        .catch(() => {});
    };
    take();
    document.addEventListener('visibilitychange', take);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', take);
      lock?.release().catch(() => {});
    };
  }, [active]);
}
