import { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated from 'react-native-reanimated';

import { fmtNum } from '@/lib/format';

import { Icon } from './Icon';
import { EASE_CSS, F, INK, LIME, SPRING_CSS, white } from './theme';
import { Grad } from './ui';

const COLORS = ['#C8FF3D', '#5CFFB0', '#7CE7FF', '#FFD23F', '#FF7AB6', '#FFFFFF'];
const PIECES = 70;
const DURATION = 4200;

/**
 * Full-screen party when the load goes up vs last time: confetti rain, a big
 * "+X kg" and the old → new weight. Tap anywhere (or wait) to close.
 */
export function Celebration({ name, from, to, onDone }: { name: string; from: number; to: number; onDone: () => void }) {
  const { width, height } = useWindowDimensions();
  const confetti = useMemo(
    () =>
      Array.from({ length: PIECES }, (_, i) => ({
        left: Math.random() * width,
        size: 6 + Math.random() * 8,
        color: COLORS[i % COLORS.length],
        delay: Math.random() * 900,
        duration: 1800 + Math.random() * 1600,
        drift: (Math.random() - 0.5) * 160,
        spin: (Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 720),
        round: Math.random() > 0.6,
      })),
    [width],
  );
  useEffect(() => {
    const t = setTimeout(onDone, DURATION);
    return () => clearTimeout(t);
  }, [onDone]);
  const delta = Math.round((to - from) * 10) / 10;

  return (
    <Pressable style={StyleSheet.absoluteFill} onPress={onDone} accessibilityLabel="Chiudi festeggiamento">
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          styles.dim,
          { animationName: { from: { opacity: 0 }, to: { opacity: 1 } }, animationDuration: 300, animationFillMode: 'both' },
        ]}
      />
      {confetti.map((c, i) => (
        <Animated.View
          key={i}
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: -20,
            left: c.left,
            width: c.size,
            height: c.round ? c.size : c.size * 0.45,
            borderRadius: c.round ? c.size / 2 : 2,
            backgroundColor: c.color,
            animationName: {
              from: { opacity: 1, transform: [{ translateY: 0 }, { translateX: 0 }, { rotate: '0deg' }] },
              to: { opacity: 0.2, transform: [{ translateY: height + 40 }, { translateX: c.drift }, { rotate: `${c.spin}deg` }] },
            },
            animationDuration: c.duration,
            animationDelay: c.delay,
            animationTimingFunction: 'ease-in',
            animationFillMode: 'both',
          }}
        />
      ))}
      <View style={styles.center} pointerEvents="none">
        <Animated.View
          style={{
            alignItems: 'center',
            gap: 10,
            animationName: {
              0: { opacity: 0, transform: [{ scale: 0.3 }] },
              60: { opacity: 1, transform: [{ scale: 1.12 }] },
              100: { opacity: 1, transform: [{ scale: 1 }] },
            },
            animationDuration: 700,
            animationTimingFunction: SPRING_CSS,
            animationFillMode: 'both',
          }}>
          <Grad style={styles.badge}>
            <Icon name="up" size={44} strokeWidth={3} color={INK} />
          </Grad>
          <Text style={styles.kicker}>Carico aumentato!</Text>
          <Text style={styles.big}>+{fmtNum(delta)} kg</Text>
          <Animated.View
            style={{
              alignItems: 'center',
              animationName: { from: { opacity: 0, transform: [{ translateY: 14 }] }, to: { opacity: 1, transform: [{ translateY: 0 }] } },
              animationDuration: 500,
              animationDelay: 350,
              animationTimingFunction: EASE_CSS,
              animationFillMode: 'both',
            }}>
            <Text style={styles.name}>{name}</Text>
            <Text style={styles.sub}>
              da {fmtNum(from)} a <Text style={{ color: LIME, fontFamily: F.bold }}>{fmtNum(to)} kg</Text> 🔥
            </Text>
          </Animated.View>
        </Animated.View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dim: { backgroundColor: 'rgba(6,7,9,0.78)' },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', padding: 24 },
  badge: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', boxShadow: `0 0 60px ${LIME}` },
  kicker: { fontFamily: F.bold, fontSize: 14, letterSpacing: 3, textTransform: 'uppercase', color: LIME, marginTop: 8 },
  big: { fontFamily: F.display, fontSize: 64, lineHeight: 72, color: '#fff' },
  name: { fontFamily: F.semibold, fontSize: 18, color: '#fff' },
  sub: { fontFamily: F.medium, fontSize: 15, color: white(0.75), marginTop: 4 },
});
