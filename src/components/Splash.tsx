import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import Animated from 'react-native-reanimated';

import { Glow } from './Glow';
import { AnimatedWordmark } from './Logo';
import { FadeInUp } from './Motion';
import { BG, F, LIME, white } from './theme';

/** Opening screen: just FITALE and "by aleraviola". Tap to skip. */
export function Splash({ onDone }: { onDone: () => void }) {
  const [phase, setPhase] = useState<'show' | 'out'>('show');
  const { width } = useWindowDimensions();
  const size = width >= 640 ? 92 : 72;

  useEffect(() => {
    if (phase === 'show') {
      const t = setTimeout(() => setPhase('out'), 2600);
      return () => clearTimeout(t);
    }
    const t = setTimeout(onDone, 550);
    return () => clearTimeout(t);
  }, [phase, onDone]);

  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        styles.root,
        { opacity: phase === 'out' ? 0 : 1, transitionProperty: 'opacity', transitionDuration: 500 },
      ]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Entra in FITALE" onPress={() => setPhase('out')} style={styles.center}>
        <Glow size={520} color={LIME} opacity={0.32} />
        <AnimatedWordmark size={size} />
        <FadeInUp delay={650}>
          <Animated.Text style={styles.by}>by aleraviola</Animated.Text>
        </FadeInUp>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { zIndex: 50, backgroundColor: BG },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  by: { marginTop: 10, fontFamily: F.medium, fontSize: 13, letterSpacing: 4.2, color: white(0.5) },
});
