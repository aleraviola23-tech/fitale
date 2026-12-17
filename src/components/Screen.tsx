import { useFocusEffect } from 'expo-router';
import type { ReactNode } from 'react';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ViewIn } from './Motion';
import type { ViewDir } from './Motion';
import { takeNavDir } from './nav';

/**
 * Scrollable screen column (max 480px, centred). Content re-mounts on every focus
 * so the entrance animations of the design replay, sliding in the nav direction.
 */
export function Screen({ children, gap = 20, top = 24 }: { children: ReactNode; gap?: number; top?: number }) {
  const insets = useSafeAreaInsets();
  const [visit, setVisit] = useState<{ n: number; dir: ViewDir; focused: boolean }>({ n: 0, dir: 'up', focused: false });
  useFocusEffect(
    useCallback(() => {
      setVisit((v) => ({ n: v.n + 1, dir: takeNavDir(), focused: true }));
      return () => setVisit((v) => ({ ...v, focused: false }));
    }, []),
  );
  // Screens have transparent backgrounds (the glow layer lives in the root),
  // so blurred screens must not paint underneath the focused one.
  if (!visit.focused) return <View style={styles.scroll} />;
  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + top, paddingBottom: insets.bottom + 120 }]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled">
      <View style={styles.col}>
        <ViewIn key={visit.n} dir={visit.dir} style={{ gap }}>
          {children}
        </ViewIn>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: 'transparent' },
  content: { alignItems: 'center', paddingHorizontal: 20 },
  col: { width: '100%', maxWidth: 440 },
});
