import { BlurView } from 'expo-blur';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useStore } from '@/lib/store';

import { Icon } from './Icon';
import type { IconName } from './Icon';
import { Pulse } from './Motion';
import { setNavDir } from './nav';
import { alpha, EASE_CSS, F, LIME, SPRING, white } from './theme';

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Home', icon: 'home' },
  workout: { label: 'Allenamento', icon: 'dumbbell' },
  progress: { label: 'Progressi', icon: 'chart' },
  profile: { label: 'Profilo', icon: 'user' },
};

/** Height of the floating bar (padding included). */
export const TAB_BAR_HEIGHT = 64;

/**
 * Distance of the bar from the bottom edge. On phones with a home indicator the bar
 * sits inside the safe area (like the iOS floating tab bar) instead of above it,
 * so it hugs the bottom edge without covering the indicator gesture zone.
 */
export const tabBarBottom = (insetBottom: number) => (insetBottom > 0 ? Math.max(insetBottom - 12, 10) : 14);

export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { data } = useStore();
  const [w, setW] = useState(0);
  const x = useSharedValue(0);
  const count = state.routes.length;
  const seg = w / count;

  useEffect(() => {
    x.value = withTiming(state.index * seg, { duration: 480, easing: SPRING });
  }, [state.index, seg, x]);

  const ind = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: tabBarBottom(insets.bottom) }]}>
      <View style={styles.bar}>
        <BlurView
          intensity={Platform.OS === 'web' ? 60 : 40}
          tint="dark"
          style={[StyleSheet.absoluteFill, styles.clip]}
          pointerEvents="none"
        />
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip, styles.tint]} />
        <View style={styles.row} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
          {w > 0 && (
            <Animated.View pointerEvents="none" style={[styles.indicator, { width: seg }, ind]}>
              <View style={styles.indicatorFill} />
            </Animated.View>
          )}
          {state.routes.map((route, i) => {
            const meta = TABS[route.name] ?? { label: route.name, icon: 'home' as IconName };
            const active = state.index === i;
            const showDot = route.name === 'workout' && !!data.active && !active;
            const color = active ? LIME : white(0.5);
            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={meta.label}
                onPress={() => {
                  setNavDir(i > state.index ? 'r' : 'l');
                  if (!active) navigateToTab(route.key);
                }}
                style={({ pressed }) => [styles.tab, { opacity: pressed && !active ? 0.6 : 1 }]}>
                <Animated.View
                  style={{
                    transform: [{ translateY: active ? -1 : 0 }, { scale: active ? 1.06 : 1 }],
                    transitionProperty: 'transform',
                    transitionDuration: 350,
                    transitionTimingFunction: EASE_CSS,
                  }}>
                  <Icon name={meta.icon} size={22} color={color} />
                  {showDot && (
                    <Pulse style={styles.dot}>
                      <View style={styles.dotFill} />
                    </Pulse>
                  )}
                </Animated.View>
                <Text numberOfLines={1} style={[styles.label, { color, fontFamily: active ? F.bold : F.medium }]}>
                  {meta.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const R = 32;

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 20, right: 20, alignItems: 'center', zIndex: 20 },
  bar: {
    width: '100%',
    maxWidth: 400,
    height: TAB_BAR_HEIGHT,
    padding: 5,
    borderRadius: R,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: white(0.1),
    boxShadow: '0 18px 40px -14px rgba(0,0,0,0.9), inset 0 1px 0 rgba(255,255,255,0.06)',
  },
  clip: { borderRadius: R, overflow: 'hidden' },
  tint: { backgroundColor: 'rgba(14,15,18,0.62)' },
  row: { flex: 1, flexDirection: 'row' },
  indicator: { position: 'absolute', top: 0, bottom: 0, left: 0 },
  indicatorFill: {
    flex: 1,
    borderRadius: R - 5,
    backgroundColor: alpha(LIME, 0.11),
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: alpha(LIME, 0.22),
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  label: { fontSize: 10.5, letterSpacing: 0.1 },
  dot: { position: 'absolute', top: -2, right: -4, width: 8, height: 8 },
  dotFill: { flex: 1, borderRadius: 4, backgroundColor: LIME, borderWidth: 1.5, borderColor: '#0E0F12' },
});
