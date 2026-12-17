import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { F, SPRING, white } from './theme';

/** Pill segmented control with a sliding glass indicator. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const [w, setW] = useState(0);
  const idx = Math.max(
    0,
    options.findIndex((o) => o.id === value),
  );
  const seg = w / options.length;
  const x = useSharedValue(0);
  useEffect(() => {
    x.value = withTiming(idx * seg, { duration: 550, easing: SPRING });
  }, [idx, seg, x]);
  const ind = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View style={styles.wrap}>
      <View style={{ flexDirection: 'row' }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {w > 0 && <Animated.View style={[styles.ind, { width: seg }, ind]} />}
        {options.map((o) => (
          <Pressable
            key={o.id}
            onPress={() => onChange(o.id)}
            style={styles.btn}
            accessibilityRole="button"
            accessibilityState={{ selected: o.id === value }}>
            <Text style={[styles.text, { color: o.id === value ? '#fff' : white(0.45) }]}>{o.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 4, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.3)' },
  ind: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: 12, backgroundColor: white(0.14) },
  btn: { flex: 1, paddingVertical: 7, alignItems: 'center' },
  text: { fontFamily: F.semibold, fontSize: 11 },
});
