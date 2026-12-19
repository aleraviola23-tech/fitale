import { LinearGradient } from 'expo-linear-gradient';
import { Text, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { EASE_CSS, F } from './theme';

/** Approximates the lime → mint text gradient on "FIT", one stop per letter. */
export const FIT_COLORS = ['#C8FF3D', '#92FF76', '#5CFFB0'];
const LETTERS = 'ALEFIT'.split('');
const colorAt = (i: number) => (i >= 3 ? FIT_COLORS[i - 3] : '#F4F6F8');

/** The ALEFIT wordmark: Russo One, skewed and stretched, with FIT coloured. */
export function Wordmark({ size = 30, style }: { size?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ transform: [{ skewX: '-12deg' }, { scaleY: 1.22 }], transformOrigin: 'left center' }, style]}>
      <Text style={{ fontFamily: F.logo, fontSize: size, lineHeight: size * 1.05, includeFontPadding: false }}>
        {LETTERS.map((l, i) => (
          <Text key={i} style={{ color: colorAt(i) }}>
            {l}
          </Text>
        ))}
      </Text>
    </View>
  );
}

const letterIn = (size: number) => ({
  from: { opacity: 0, transform: [{ translateY: size * 0.4 }, { skewX: '-12deg' }] },
  to: { opacity: 1, transform: [{ translateY: 0 }, { skewX: '0deg' }] },
});

/** Splash version: letters enter one at a time, then a light sweep crosses the word. */
export function AnimatedWordmark({ size = 76 }: { size?: number }) {
  return (
    <View style={{ overflow: 'hidden', paddingHorizontal: size * 0.15, paddingVertical: size * 0.2 }}>
      <View style={{ flexDirection: 'row', transform: [{ skewX: '-12deg' }, { scaleY: 1.22 }] }}>
        {LETTERS.map((l, i) => (
          <Animated.Text
            key={i}
            style={{
              fontFamily: F.logo,
              fontSize: size,
              lineHeight: size * 1.05,
              includeFontPadding: false,
              color: colorAt(i),
              animationName: letterIn(size),
              animationDuration: 700,
              animationDelay: 100 + i * 70,
              animationTimingFunction: EASE_CSS,
              animationFillMode: 'both',
            }}>
            {l}
          </Animated.Text>
        ))}
      </View>
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: 0,
          width: size * 1.2,
          animationName: {
            from: { transform: [{ translateX: -size * 1.8 }, { skewX: '-20deg' }] },
            to: { transform: [{ translateX: size * 6 }, { skewX: '-20deg' }] },
          },
          animationDuration: 1400,
          animationDelay: 600,
          animationTimingFunction: EASE_CSS,
          animationFillMode: 'both',
        }}>
        <LinearGradient
          colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.35)', 'rgba(255,255,255,0)']}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={{ flex: 1 }}
        />
      </Animated.View>
    </View>
  );
}
