import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useStore } from '@/lib/store';

import { Glass } from './Glass';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { Pulse } from './Motion';
import { setNavDir } from './nav';
import { EASE_CSS, F, INK, LIME, SPRING, white } from './theme';
import { Grad } from './ui';

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Home', icon: 'home' },
  workout: { label: 'Allenamento', icon: 'dumbbell' },
  progress: { label: 'Progressi', icon: 'chart' },
  profile: { label: 'Profilo', icon: 'user' },
};

export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { data } = useStore();
  const [w, setW] = useState(0);
  const x = useSharedValue(0);
  const count = state.routes.length;
  const seg = w / count;

  useEffect(() => {
    x.value = withTiming(state.index * seg, { duration: 550, easing: SPRING });
  }, [state.index, seg, x]);

  const ind = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, 12) + 4 }]}>
      <Glass strong radius={26} colors={['rgba(30,32,36,0.82)', 'rgba(18,19,22,0.88)', 'rgba(14,15,18,0.9)']} style={styles.bar}>
        <View style={styles.row} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
          {w > 0 && (
            <Animated.View style={[styles.indicator, { width: seg }, ind]}>
              <Grad style={styles.indicatorFill} />
            </Animated.View>
          )}
          {state.routes.map((route, i) => {
            const meta = TABS[route.name] ?? { label: route.name, icon: 'home' as IconName };
            const active = state.index === i;
            const showDot = route.name === 'workout' && !!data.active && !active;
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
                style={styles.tab}>
                <Animated.View
                  style={{
                    transform: [{ scale: active ? 1.1 : 1 }],
                    transitionProperty: 'transform',
                    transitionDuration: 350,
                    transitionTimingFunction: EASE_CSS,
                  }}>
                  <Icon name={meta.icon} size={18} color={active ? INK : white(0.55)} />
                </Animated.View>
                <Animated.View
                  style={{
                    overflow: 'hidden',
                    maxWidth: active ? 100 : 0,
                    opacity: active ? 1 : 0,
                    transitionProperty: ['maxWidth', 'opacity'],
                    transitionDuration: [500, 350],
                    transitionTimingFunction: EASE_CSS,
                  }}>
                  <Text numberOfLines={1} style={[styles.label, { color: INK }]}>
                    {meta.label}
                  </Text>
                </Animated.View>
                {showDot && (
                  <Pulse style={styles.dot}>
                    <View style={{ flex: 1, borderRadius: 4, backgroundColor: LIME }} />
                  </Pulse>
                )}
              </Pressable>
            );
          })}
        </View>
      </Glass>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center', zIndex: 20 },
  bar: { width: '100%', maxWidth: 448, padding: 6 },
  row: { flexDirection: 'row' },
  indicator: { position: 'absolute', top: 0, bottom: 0, left: 0 },
  indicatorFill: { flex: 1, borderRadius: 20, boxShadow: '0 10px 28px -8px rgba(200,255,61,0.75)' },
  tab: { flex: 1, height: 48, borderRadius: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  label: { fontFamily: F.semibold, fontSize: 12 },
  dot: { position: 'absolute', top: 8, right: '28%', width: 8, height: 8 },
});
