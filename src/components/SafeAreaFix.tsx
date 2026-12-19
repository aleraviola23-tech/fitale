import type { ReactNode } from 'react';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * iPhone home-screen app with the transparent status bar (see scripts/pwa.mjs):
 * iOS 26 draws the app under the clock, but the web view stops one status bar short of
 * the bottom edge (WebKit 301108). That strip can't be drawn into; iOS fills it with the
 * page background (#060709). Returns its height in points, 0 everywhere else.
 */
function useBottomGap(insetTop: number) {
  const [gap, setGap] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const standalone =
      (navigator as { standalone?: boolean }).standalone === true || window.matchMedia?.('(display-mode: standalone)').matches;
    // With the solid status bar (top inset 0) the web view starts under the bar and does
    // reach the bottom, so there is no strip.
    const measure = () => {
      // a zoomed-out layout viewport (page wider than the screen) says nothing about the strip
      if (Math.abs(window.innerWidth - window.screen.width) > 1) return;
      const missing = window.screen.height - window.innerHeight;
      setGap(standalone && insetTop > 0 && missing > 20 && missing < 120 ? missing : 0);
    };
    const first = requestAnimationFrame(measure);
    window.addEventListener('resize', measure);
    const late = setTimeout(measure, 1200);
    return () => {
      window.removeEventListener('resize', measure);
      cancelAnimationFrame(first);
      clearTimeout(late);
    };
  }, [insetTop]);
  return gap;
}

const GapContext = createContext(0);

/** Height of the bottom strip iOS keeps for itself (0 when there is none). */
export const useBottomStrip = () => useContext(GapContext);

/**
 * When the strip exists the home indicator lives inside it, so the app must not keep
 * its own bottom safe area as well: the tab bar can then sit right at the app's edge.
 */
export function SafeAreaFix({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const gap = useBottomGap(insets.top);
  const fixed = useMemo(() => (gap ? { ...insets, bottom: Math.max(0, insets.bottom - gap) } : insets), [gap, insets]);
  return (
    <GapContext.Provider value={gap}>
      <SafeAreaInsetsContext.Provider value={fixed}>{children}</SafeAreaInsetsContext.Provider>
    </GapContext.Provider>
  );
}
