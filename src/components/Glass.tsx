import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';

/**
 * fr-glass / fr-glass-strong: borderless frosted surface.
 * A diagonal white gradient + top inner highlight + deep soft shadow.
 */
export function Glass({
  children,
  style,
  strong,
  radius = 24,
  colors,
}: {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  strong?: boolean;
  radius?: number;
  colors?: readonly [string, string, ...string[]];
}) {
  const grad =
    colors ??
    (strong
      ? (['rgba(255,255,255,0.17)', 'rgba(255,255,255,0.05)', 'rgba(255,255,255,0.03)'] as const)
      : (['rgba(255,255,255,0.11)', 'rgba(255,255,255,0.035)', 'rgba(255,255,255,0.02)'] as const));
  return (
    <View style={[styles.shadow, { borderRadius: radius }, style]}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}>
        <LinearGradient
          colors={grad}
          locations={[0, 0.6, 1]}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient
          colors={[strong ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.07)', 'rgba(255,255,255,0)']}
          style={styles.highlight}
        />
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: {
    boxShadow: '0 24px 48px -28px rgba(0,0,0,0.85)',
  },
  highlight: { position: 'absolute', left: 0, right: 0, top: 0, height: 2 },
});
