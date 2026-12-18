import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fmtClock, fmtNum } from '@/lib/format';
import { previousSession, sessionPRs, sessionTotals } from '@/lib/session';
import type { CompletedSession } from '@/lib/types';

import { Glass } from './Glass';
import { Icon } from './Icon';
import { FadeInUp, ViewIn } from './Motion';
import { setNavDir } from './nav';
import { F, LIME, white } from './theme';
import { DangerButton, PrimaryButton } from './ui';
import { findExercise, useStore } from '@/lib/store';

export function SummarySheet({ session, onClose }: { session: CompletedSession; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { data, update } = useStore();
  const t = sessionTotals(session.logs);
  const prev = previousSession(data.history, session);
  const pt = prev ? sessionTotals(prev.logs) : null;
  const volPct = pt && pt.volume ? Math.round(((t.volume - pt.volume) / pt.volume) * 100) : null;
  const prs = sessionPRs(data.history, session);
  const nameOf = (id: string) => findExercise(data, id)?.exercise.name ?? 'Esercizio';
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
            {volPct != null && (
              <Text style={styles.compare}>
                Volume{' '}
                <Text style={{ color: volPct >= 0 ? LIME : '#FF9A7A', fontFamily: F.bold }}>
                  {volPct > 0 ? '+' : ''}
                  {volPct}%
                </Text>{' '}
                rispetto all&apos;ultima {session.workoutName}
              </Text>
            )}
            {prs.length > 0 && (
              <Glass style={{ padding: 14, gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Icon name="trophy" size={16} color={LIME} />
                  <Text style={styles.prHead}>{prs.length === 1 ? 'Nuovo record' : `${prs.length} nuovi record`}</Text>
                </View>
                {prs.map((p) => (
                  <Text key={p.exerciseId} style={styles.prLine}>
                    {nameOf(p.exerciseId)} ·{' '}
                    <Text style={{ color: '#fff', fontFamily: F.semibold }}>
                      {p.kind === 'kg' ? `${fmtNum(p.value)} kg` : `massimale stimato ${fmtNum(p.value)} kg`}
                    </Text>
                  </Text>
                ))}
              </Glass>
            )}
            <Glass radius={16}>
              <TextInput
                defaultValue={session.note ?? ''}
                placeholder="Una nota su oggi? (sonno, energia, dolori…)"
                placeholderTextColor={white(0.4)}
                selectionColor={LIME}
                onEndEditing={(e) => {
                  const note = e.nativeEvent.text.trim() || undefined;
                  update((d) => ({ ...d, history: d.history.map((h) => (h.id === session.id ? { ...h, note } : h)) }));
                }}
                style={styles.note}
              />
            </Glass>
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
  sheet: { padding: 24, gap: 16, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: white(0.2) },
  brand: { fontFamily: F.bold, fontSize: 11, letterSpacing: 3.3, color: LIME },
  title: { fontFamily: F.display, fontSize: 26, color: '#fff', marginTop: 4, textAlign: 'center' },
  stat: { flex: 1, padding: 12, alignItems: 'center' },
  statLabel: { fontFamily: F.bold, fontSize: 10, letterSpacing: 1.5, textTransform: 'uppercase', color: white(0.55) },
  statValue: { fontFamily: F.num, fontSize: 18, color: '#fff', marginTop: 4 },
  compare: { fontFamily: F.medium, fontSize: 13, color: white(0.7), textAlign: 'center', marginTop: -6 },
  prHead: { fontFamily: F.bold, fontSize: 14, color: '#fff' },
  prLine: { fontFamily: F.regular, fontSize: 13, color: white(0.7) },
  note: { fontFamily: F.regular, fontSize: 14, color: '#fff', paddingHorizontal: 14, paddingVertical: 12, minHeight: 46 },
});
