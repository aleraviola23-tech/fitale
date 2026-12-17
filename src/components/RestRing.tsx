import { useEffect } from 'react';
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { LIME, MINT } from './theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const R = 54;
const C = 2 * Math.PI * R;

export function RestRing({ remaining, total }: { remaining: number; total: number }) {
  const p = useSharedValue(total ? remaining / total : 0);
  useEffect(() => {
    p.value = withTiming(total ? remaining / total : 0, { duration: 1000, easing: Easing.linear });
  }, [remaining, total, p]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: C * (1 - p.value) }));
  return (
    <Svg width={132} height={132} viewBox="0 0 132 132" style={{ transform: [{ rotate: '-90deg' }] }}>
      <Defs>
        <LinearGradient id="restg" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={LIME} />
          <Stop offset="1" stopColor={MINT} />
        </LinearGradient>
      </Defs>
      <Circle cx={66} cy={66} r={R} stroke="rgba(255,255,255,0.08)" strokeWidth={10} fill="none" />
      <AnimatedCircle
        cx={66}
        cy={66}
        r={R}
        stroke="url(#restg)"
        strokeWidth={10}
        fill="none"
        strokeLinecap="round"
        strokeDasharray={`${C} ${C}`}
        animatedProps={props}
      />
    </Svg>
  );
}
