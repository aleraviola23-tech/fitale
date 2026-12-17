import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fmtClock, fmtNum } from '@/lib/format';
import { sessionTotals } from '@/lib/session';
import type { CompletedSession } from '@/lib/types';

import { Glass } from './Glass';
import { FadeInUp, ViewIn } from './Motion';
import { setNavDir } from './nav';
import { F, LIME, white } from './theme';
import { DangerButton, PrimaryButton } from './ui';
import { useStore } from '@/lib/store';

export function SummarySheet({ session, onClose }: { session: CompletedSession; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { update } = useStore();
  const t = sessionTotals(session.logs);
  const items = [
    { l: 'Tempo', v: fmtClock(session.durationSec) },
    { l: 'Serie', v: String(t.sets) },
    { l: 'Volume', v: `${fmtNum(Math.round(t.volume))} kg` },
  ];
  return (
    <FadeInUp style={[StyleSheet.absoluteFill, { zIndex: 30 }]}>
      <Pressable style={[StyleSheet.absoluteFill, styles.backdrop]} onPress={onClose} accessibilityLabel="Chiudi riepilogo" />
      <View pointerEvents="box-none" style={styles.bottom}>
        <ViewIn dir="up" style={{ width: '100%', maxWidth: 480 }}>
          <Glass
            strong
            radius={34}
            colors={['rgba(40,44,40,0.96)', 'rgba(22,24,26,0.97)', 'rgba(16,17,20,0.98)']}
            style={[styles.sheet, { paddingBottom: insets.bottom + 40 }]}>
            <View style={styles.grabber} />
            <View style={{ alignItems: 'center' }}>
              <Text style={styles.brand}>FITALE</Text>
              <Text style={styles.title}>{session.workoutName} completato</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {items.map((m) => (
                <Glass key={m.l} style={styles.stat}>
                  <Text style={styles.statLabel}>{m.l}</Text>
                  <Text style={styles.statValue}>{m.v}</Text>
                </Glass>
              ))}
            </View>
            <PrimaryButton
              icon="chart"
              onPress={() => {
                onClose();
                setNavDir('r');
                router.navigate('/progress');
              }}>
              Vedi i progressi
            </PrimaryButton>
            <DangerButton
              label="Elimina questo allenamento"
              confirmLabel="Tocca di nuovo per eliminarlo"
              onConfirm={() => {
                update((d) => ({ ...d, history: d.history.filter((h) => h.id !== session.id) }));
                onClose();
              }}
            />
          </Glass>
        </ViewIn>
      </View>
    </FadeInUp>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0,0,0,0.55)' },
  bottom: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { padding: 24, gap: 20, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: white(0.2) },
  brand: { fontFamily: F.bold, fontSize: 11, letterSpacing: 3.3, color: LIME },
  title: { fontFamily: F.display, fontSize: 26, color: '#fff', marginTop: 4, textAlign: 'center' },
  stat: { flex: 1, padding: 12, alignItems: 'center' },
  statLabel: { fontFamily: F.bold, fontSize: 10, letterSpacing: 1.5, textTransform: 'uppercase', color: white(0.4) },
  statValue: { fontFamily: F.num, fontSize: 18, color: '#fff', marginTop: 4 },
});
