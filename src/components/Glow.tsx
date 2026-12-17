import { useId } from 'react';
import { View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

/** Soft blurred colour blob (replaces CSS blur-[100px] circles). */
export function Glow({
  size,
  color,
  opacity = 0.3,
  style,
  float,
  floatDelay = 0,
}: {
  size: number;
  color: string;
  opacity?: number;
  style?: StyleProp<ViewStyle>;
  float?: boolean;
  floatDelay?: number;
}) {
  const id = `glow${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const svg = (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity={opacity} />
          <Stop offset="0.45" stopColor={color} stopOpacity={opacity * 0.55} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
    </Svg>
  );
  if (!float)
    return (
      <View pointerEvents="none" style={[{ position: 'absolute', width: size, height: size }, style]}>
        {svg}
      </View>
    );
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        { position: 'absolute', width: size, height: size },
        style,
        {
          animationName: {
            '0%': { transform: [{ translateX: 0 }, { translateY: 0 }] },
            '50%': { transform: [{ translateX: 14 }, { translateY: -18 }] },
            '100%': { transform: [{ translateX: 0 }, { translateY: 0 }] },
          },
          animationDuration: 10000,
          animationDelay: floatDelay,
          animationIterationCount: 'infinite',
          animationTimingFunction: 'ease-in-out',
        },
      ]}>
      {svg}
    </Animated.View>
  );
}
