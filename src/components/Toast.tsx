import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Glass } from './Glass';
import { FadeInUp, PressScale } from './Motion';
import { F, LIME, white } from './theme';

export type ToastData = { id: number; text: string; action?: { label: string; onPress: () => void } };

/** Small bar that disappears by itself after 5 s, with an optional action (Annulla). */
export function Toast({ toast, onDone }: { toast: ToastData | null; onDone: () => void }) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onDone, 5000);
    return () => clearTimeout(t);
  }, [toast, onDone]);
  if (!toast) return null;
  return (
    <FadeInUp key={toast.id}>
      <Glass strong radius={18} style={styles.bar}>
        <Text style={styles.text}>{toast.text}</Text>
        {toast.action && (
          <PressScale
            onPress={() => {
              toast.action!.onPress();
              onDone();
            }}>
            <View style={styles.action}>
              <Text style={styles.actionText}>{toast.action.label}</Text>
            </View>
          </PressScale>
        )}
      </Glass>
    </FadeInUp>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 16, paddingRight: 6, height: 52 },
  text: { fontFamily: F.medium, fontSize: 14, color: white(0.9), flex: 1 },
  action: { paddingHorizontal: 14, height: 40, borderRadius: 14, justifyContent: 'center', backgroundColor: 'rgba(200,255,61,0.14)' },
  actionText: { fontFamily: F.bold, fontSize: 14, color: LIME },
});
