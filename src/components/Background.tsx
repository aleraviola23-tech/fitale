import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { Glow } from './Glow';
import { useBottomStrip } from './SafeAreaFix';
import { alpha, BG, CYAN, LIME, MINT } from './theme';

/** Ambient floating glows behind every screen. */
export function Background() {
  // Only for installs that still have the transparent status bar: iOS 26 leaves a strip
  // at the bottom painted in the page colour; fade into it (see SafeAreaFix).
  const strip = useBottomStrip();
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <Glow float size={560} color={LIME} opacity={0.34} style={{ top: -210, left: -200 }} />
      <Glow float floatDelay={1200} size={460} color={LIME} opacity={0.2} style={{ top: '62%', left: -190 }} />
      <Glow size={400} color={CYAN} opacity={0.16} style={{ top: '18%', right: -200 }} />
      <Glow float floatDelay={2400} size={540} color={MINT} opacity={0.22} style={{ top: '36%', right: -290 }} />
      <Glow size={500} color={CYAN} opacity={0.12} style={{ bottom: -200, left: -100 }} />
      {strip > 0 && <LinearGradient colors={[alpha(BG, 0), BG]} style={styles.bottomFade} />}
    </View>
  );
}

const styles = StyleSheet.create({
  bottomFade: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 140 },
});
