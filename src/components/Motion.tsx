import type { ReactNode } from 'react';
import { Pressable } from 'react-native';
import type { PressableProps, StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { EASE_CSS, SPRING, SPRING_CSS } from './theme';

type MotionProps = { children?: ReactNode; style?: StyleProp<ViewStyle>; delay?: number };

const rise = {
  from: { opacity: 0, transform: [{ translateY: 16 }, { scale: 0.97 }] },
  to: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] },
};
const swap = {
  from: { opacity: 0, transform: [{ translateY: 8 }] },
  to: { opacity: 1, transform: [{ translateY: 0 }] },
};
const fadeIn = {
  from: { opacity: 0, transform: [{ translateY: 10 }] },
  to: { opacity: 1, transform: [{ translateY: 0 }] },
};
const pop = {
  0: { opacity: 0.4, transform: [{ scale: 0.82 }] },
  60: { opacity: 1, transform: [{ scale: 1.08 }] },
  100: { opacity: 1, transform: [{ scale: 1 }] },
};
const views = {
  r: {
    from: { opacity: 0, transform: [{ translateX: 28 }, { scale: 0.985 }] },
    to: { opacity: 1, transform: [{ translateX: 0 }, { scale: 1 }] },
  },
  l: {
    from: { opacity: 0, transform: [{ translateX: -28 }, { scale: 0.985 }] },
    to: { opacity: 1, transform: [{ translateX: 0 }, { scale: 1 }] },
  },
  up: {
    from: { opacity: 0, transform: [{ translateY: 24 }, { scale: 0.98 }] },
    to: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] },
  },
};
const ringIn = {
  from: { opacity: 0, transform: [{ scale: 0.7 }, { rotate: '-40deg' }] },
  to: { opacity: 1, transform: [{ scale: 1 }, { rotate: '0deg' }] },
};

/** fr-rise: entrance from below with a slight scale. */
export function Rise({ children, style, delay = 0 }: MotionProps) {
  return (
    <Animated.View
      style={[
        style,
        {
          animationName: rise,
          animationDuration: 600,
          animationDelay: delay,
          animationTimingFunction: EASE_CSS,
          animationFillMode: 'both',
        },
      ]}>
      {children}
    </Animated.View>
  );
}

/** fr-swap: content replacement fade. Re-key the element to replay. */
export function Swap({ children, style, delay = 0, duration = 450 }: MotionProps & { duration?: number }) {
  return (
    <Animated.View
      style={[
        style,
        {
          animationName: swap,
          animationDuration: duration,
          animationDelay: delay,
          animationTimingFunction: EASE_CSS,
          animationFillMode: 'both',
        },
      ]}>
      {children}
    </Animated.View>
  );
}

export function FadeInUp({ children, style, delay = 0 }: MotionProps) {
  return (
    <Animated.View
      style={[
        style,
        {
          animationName: fadeIn,
          animationDuration: 450,
          animationDelay: delay,
          animationTimingFunction: EASE_CSS,
          animationFillMode: 'both',
        },
      ]}>
      {children}
    </Animated.View>
  );
}

/** fr-pop: springy bump for changing numbers. Re-key to replay. */
export function Pop({ children, style }: MotionProps) {
  return (
    <Animated.View
      style={[style, { animationName: pop, animationDuration: 450, animationTimingFunction: SPRING_CSS, animationFillMode: 'both' }]}>
      {children}
    </Animated.View>
  );
}

export function RingIn({ children, style }: MotionProps) {
  return (
    <Animated.View
      style={[style, { animationName: ringIn, animationDuration: 700, animationTimingFunction: SPRING_CSS, animationFillMode: 'both' }]}>
      {children}
    </Animated.View>
  );
}

export type ViewDir = 'r' | 'l' | 'up';

/** fr-view-*: screen transition. */
export function ViewIn({ children, style, dir = 'up' }: MotionProps & { dir?: ViewDir }) {
  return (
    <Animated.View
      style={[
        style,
        {
          animationName: views[dir],
          animationDuration: dir === 'up' ? 600 : 550,
          animationTimingFunction: EASE_CSS,
          animationFillMode: 'both',
        },
      ]}>
      {children}
    </Animated.View>
  );
}

/** Pulsing opacity (fr-pulse). */
export function Pulse({ children, style }: MotionProps) {
  return (
    <Animated.View
      style={[
        style,
        {
          animationName: { '0%': { opacity: 0.55 }, '50%': { opacity: 1 }, '100%': { opacity: 0.55 } },
          animationDuration: 1600,
          animationIterationCount: 'infinite',
          animationTimingFunction: 'ease-in-out',
        },
      ]}>
      {children}
    </Animated.View>
  );
}

/** fr-press: springy scale-down on press. */
export function PressScale({
  children,
  style,
  scaleTo = 0.94,
  disabled,
  outerStyle,
  ...rest
}: Omit<PressableProps, 'style' | 'children'> & {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Style for the touch target itself (e.g. flex: 1 inside a row). */
  outerStyle?: StyleProp<ViewStyle>;
  scaleTo?: number;
}) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <Pressable
      {...rest}
      style={outerStyle}
      disabled={disabled}
      onPressIn={(e) => {
        s.value = withTiming(scaleTo, { duration: 120 });
        rest.onPressIn?.(e);
      }}
      onPressOut={(e) => {
        s.value = withTiming(1, { duration: 250, easing: SPRING });
        rest.onPressOut?.(e);
      }}>
      <Animated.View style={[style, a, disabled ? { opacity: 0.4 } : null]}>{children}</Animated.View>
    </Pressable>
  );
}
