import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Defs, Line, LinearGradient as SvgLG, Stop } from 'react-native-svg';

import { useExerciseMedia } from '@/lib/exercisedb';
import type { Exercise } from '@/lib/types';

import { Glass } from './Glass';
import { Icon } from './Icon';
import { Pulse } from './Motion';
import { alpha, F, white } from './theme';

/**
 * Exercise animation card. Shows the ExerciseDB GIF when available,
 * otherwise the design's stylised spinning 3D athlete.
 */
export function ExerciseVisual({
  exercise,
  hue,
  compact,
  label,
}: {
  exercise: Pick<Exercise, 'mediaUrl' | 'mediaQuery' | 'name'>;
  hue: string;
  compact?: boolean;
  label?: string;
}) {
  const url = useExerciseMedia(exercise);
  const radius = compact ? 16 : 28;
  return (
    <View style={[styles.box, { borderRadius: radius }, compact ? { height: '100%' } : { height: 224 }]}>
      <LinearGradient colors={['#14161A', '#0B0C0F']} style={StyleSheet.absoluteFill} />
      <LinearGradient colors={[alpha(hue, 0.2), 'rgba(0,0,0,0)']} locations={[0, 0.6]} style={StyleSheet.absoluteFill} />
      {url ? (
        <View style={[StyleSheet.absoluteFill, { padding: compact ? 4 : 14 }]}>
          <View style={{ flex: 1, borderRadius: radius - 6, overflow: 'hidden', backgroundColor: '#fff' }}>
            <Image source={{ uri: url }} style={{ flex: 1 }} contentFit="contain" autoplay />
          </View>
        </View>
      ) : (
        <Placeholder hue={hue} compact={compact} />
      )}
      {!compact && (
        <>
          <Glass radius={999} style={styles.badge}>
            <Icon name="cube" size={12} color={white(0.8)} />
            <Text style={styles.badgeText}>{url ? 'GIF' : '3D'}</Text>
          </Glass>
          {label && <Text style={styles.corner}>{label}</Text>}
          <View style={styles.loop}>
            <Pulse style={{ width: 6, height: 6 }}>
              <View style={{ flex: 1, borderRadius: 3, backgroundColor: hue }} />
            </Pulse>
            <Text style={styles.loopText}>loop</Text>
          </View>
        </>
      )}
    </View>
  );
}

function Placeholder({ hue, compact }: { hue: string; compact?: boolean }) {
  const k = compact ? 0.5 : 1;
  const w = 90 * k;
  const h = 140 * k;
  return (
    <>
      {/* perspective floor grid */}
      <View style={styles.floor}>
        <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 220 110">
          <Defs>
            <SvgLG id="fade" x1="0" y1="1" x2="0" y2="0">
              <Stop offset="0" stopColor="#fff" stopOpacity="0.09" />
              <Stop offset="1" stopColor="#fff" stopOpacity="0" />
            </SvgLG>
          </Defs>
          {Array.from({ length: 13 }).map((_, i) => (
            <Line key={`v${i}`} x1={110 + (i - 6) * 6} y1={0} x2={110 + (i - 6) * 40} y2={110} stroke="url(#fade)" strokeWidth={1} />
          ))}
          {[8, 20, 36, 56, 82].map((y) => (
            <Line key={`h${y}`} x1={0} y1={y} x2={220} y2={y} stroke="url(#fade)" strokeWidth={1} />
          ))}
        </Svg>
      </View>
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <Animated.View
          style={{
            width: w,
            height: h,
            animationName: {
              from: { transform: [{ perspective: 600 }, { rotateX: '12deg' }, { rotateY: '0deg' }] },
              to: { transform: [{ perspective: 600 }, { rotateX: '12deg' }, { rotateY: '360deg' }] },
            },
            animationDuration: 8000,
            animationIterationCount: 'infinite',
            animationTimingFunction: 'linear',
          }}>
          <Animated.View
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              alignItems: 'center',
              animationName: {
                '0%': { transform: [{ translateY: 0 }] },
                '50%': { transform: [{ translateY: -14 * k }] },
                '100%': { transform: [{ translateY: 0 }] },
              },
              animationDuration: 2200,
              animationIterationCount: 'infinite',
              animationTimingFunction: 'ease-in-out',
            }}>
            <View style={{ width: '120%', height: compact ? 4 : 7, borderRadius: 4, backgroundColor: hue, boxShadow: `0 0 18px ${hue}` }} />
            <View style={{ width: '120%', flexDirection: 'row', justifyContent: 'space-between', marginTop: -(compact ? 8 : 14) }}>
              <View style={[styles.plate, { width: 12 * k, height: 28 * k }]} />
              <View style={[styles.plate, { width: 12 * k, height: 28 * k }]} />
            </View>
          </Animated.View>
          <LinearGradient
            colors={['#fff', '#9aa0a6']}
            start={{ x: 0.2, y: 0 }}
            end={{ x: 0.8, y: 1 }}
            style={{ position: 'absolute', top: 30 * k, left: w / 2 - 13 * k, width: 26 * k, height: 26 * k, borderRadius: 13 * k }}
          />
          <LinearGradient
            colors={['rgba(255,255,255,0.75)', 'rgba(255,255,255,0.18)']}
            start={{ x: 0.3, y: 0 }}
            end={{ x: 0.7, y: 1 }}
            style={{
              position: 'absolute',
              top: 60 * k,
              left: w / 2 - 26 * k,
              width: 52 * k,
              height: 72 * k,
              borderRadius: 22 * k,
              boxShadow: `0 0 30px -6px ${hue}`,
            }}
          />
        </Animated.View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  box: { width: '100%', overflow: 'hidden' },
  floor: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '50%', opacity: 0.9 },
  center: { alignItems: 'center', justifyContent: 'center' },
  plate: { borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.85)' },
  badge: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: { fontFamily: F.bold, fontSize: 10, letterSpacing: 1.5, color: white(0.8) },
  corner: { position: 'absolute', bottom: 12, left: 12, fontFamily: F.regular, fontSize: 11, color: white(0.5) },
  loop: { position: 'absolute', bottom: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 6 },
  loopText: { fontFamily: F.regular, fontSize: 10, color: white(0.5) },
});
