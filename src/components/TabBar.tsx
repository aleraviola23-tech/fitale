import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useStore } from '@/lib/store';

import { Icon } from './Icon';
import type { IconName } from './Icon';
import { Pulse } from './Motion';
import { useBottomStrip } from './SafeAreaFix';
import { setNavDir } from './nav';
import { alpha, BG, EASE_CSS, F, INK, LIME, SPRING, white } from './theme';
import { Grad } from './ui';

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
export const tabBarBottom = (insetBottom: number, strip = 0) => (strip > 0 ? 8 : insetBottom > 0 ? Math.max(insetBottom - 12, 10) : 14);

export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const strip = useBottomStrip();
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
    <>
      {strip > 0 && (
        // Below the app iOS keeps a strip painted in the page colour (see SafeAreaFix):
        // fade the content into that colour so screen and strip read as one surface.
        <LinearGradient pointerEvents="none" colors={[alpha(BG, 0), alpha(BG, 0.75), BG]} locations={[0, 0.55, 1]} style={styles.fade} />
      )}
      <View pointerEvents="box-none" style={[styles.wrap, { bottom: tabBarBottom(insets.bottom, strip) }]}>
        <View style={styles.bar}>
          {Platform.OS === 'web' ? (
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip, styles.webGlass]} />
          ) : (
            <BlurView intensity={45} tint="systemUltraThinMaterialDark" style={[StyleSheet.absoluteFill, styles.clip]} pointerEvents="none" />
          )}
          <LinearGradient
            pointerEvents="none"
            colors={['rgba(255,255,255,0.12)', 'rgba(255,255,255,0.01)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={[StyleSheet.absoluteFill, styles.clip]}
          />
          <View style={styles.row} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
            {w > 0 && (
              <Animated.View pointerEvents="none" style={[styles.indicator, { width: seg }, ind]}>
                <Grad style={styles.indicatorFill} />
              </Animated.View>
            )}
            {state.routes.map((route, i) => {
              const meta = TABS[route.name] ?? { label: route.name, icon: 'home' as IconName };
              const active = state.index === i;
              const showDot = route.name === 'workout' && !!data.active && !active;
              const color = active ? INK : white(0.85);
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
                  style={({ pressed }) => [styles.tab, { opacity: pressed && !active ? 0.55 : 1 }]}>
                  <Animated.View
                    style={{
                      transform: [{ scale: active ? 1.05 : 1 }],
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
    </>
  );
}

const R = 32;

const styles = StyleSheet.create({
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: TAB_BAR_HEIGHT + 56, zIndex: 19 },
  wrap: { position: 'absolute', left: 20, right: 20, alignItems: 'center', zIndex: 20 },
  bar: {
    width: '100%',
    maxWidth: 400,
    height: TAB_BAR_HEIGHT,
    padding: 5,
    borderRadius: R,
    boxShadow: '0 20px 44px -16px rgba(0,0,0,0.85)',
  },
  clip: { borderRadius: R, overflow: 'hidden' },
  // expo-blur on web caps the blur at 20px; a stronger frosted glass needs its own filter.
  webGlass: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    backdropFilter: 'blur(22px) saturate(190%)',
    WebkitBackdropFilter: 'blur(22px) saturate(190%)',
  } as object,
  row: { flex: 1, flexDirection: 'row' },
  indicator: { position: 'absolute', top: 0, bottom: 0, left: 0 },
  indicatorFill: {
    flex: 1,
    borderRadius: R - 5,
    boxShadow: `0 8px 22px -6px ${alpha(LIME, 0.7)}`,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  label: { fontSize: 10.5, letterSpacing: 0.1, textShadowColor: 'rgba(0,0,0,0.45)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 },
  dot: { position: 'absolute', top: -2, right: -4, width: 8, height: 8 },
  dotFill: { flex: 1, borderRadius: 4, backgroundColor: LIME, boxShadow: `0 0 8px ${LIME}` },
});
