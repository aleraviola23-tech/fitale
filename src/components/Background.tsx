import { LinearGradient } from 'expo-linear-gradient';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Glow } from './Glow';
import { CYAN, LIME, MINT } from './theme';

/** Ambient floating glows behind every screen. */
export function Background() {
  const insets = useSafeAreaInsets();
  // Home-screen web app on iPhone: the status bar is solid black (see scripts/pwa.mjs),
  // so the page starts right under it. Fade the top glow out of black instead of
  // starting with a hard black → green edge under the notch.
  const solidStatusBar = Platform.OS === 'web' && insets.top === 0;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <Glow float size={560} color={LIME} opacity={0.34} style={{ top: -210, left: -200 }} />
      <Glow float floatDelay={1200} size={460} color={LIME} opacity={0.2} style={{ top: '62%', left: -190 }} />
      <Glow size={400} color={CYAN} opacity={0.16} style={{ top: '18%', right: -200 }} />
      <Glow float floatDelay={2400} size={540} color={MINT} opacity={0.22} style={{ top: '36%', right: -290 }} />
      <Glow size={500} color={CYAN} opacity={0.12} style={{ bottom: -200, left: -100 }} />
      {solidStatusBar && (
        <LinearGradient
          colors={['#000000', 'rgba(0,0,0,0.55)', 'rgba(0,0,0,0)']}
          locations={[0, 0.35, 1]}
          style={styles.topFade}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  topFade: { position: 'absolute', top: 0, left: 0, right: 0, height: 150 },
});
