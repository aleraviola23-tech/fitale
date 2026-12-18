import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { NumberField } from '@/components/Form';
import { Glass } from '@/components/Glass';
import { Icon } from '@/components/Icon';
import { FadeInUp, PressScale } from '@/components/Motion';
import { setNavDir } from '@/components/nav';
import { Screen } from '@/components/Screen';
import { Stepper } from '@/components/Stepper';
import { F, INK, LIME, white } from '@/components/theme';
import { DangerButton, Grad, IconButton } from '@/components/ui';
import { fmtLongDate, fmtNum } from '@/lib/format';
import { planFor, sessionTotals, stepOf } from '@/lib/session';
import { useStore } from '@/lib/store';
import type { CompletedSession, Exercise, SetLog } from '@/lib/types';

/** A past workout: correct weights and reps, add or remove sets, note, delete. */
export default function SessionDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, update } = useStore();
  const session = data.history.find((h) => h.id === id);
  const [edit, setEdit] = useState<{ exId: string; index: number; draft: SetLog } | null>(null);

  const back = () => {
    setNavDir('l');
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  if (!session) {
    return (
      <Screen top={20}>
        <IconButton icon="back" label="Indietro" onPress={back} />
        <Text style={styles.h1}>Allenamento non trovato</Text>
      </Screen>
    );
  }

  const workout = data.workouts.find((w) => w.id === session.workoutId);
  const all = data.workouts.flatMap((w) => w.exercises);
  const exercises: Exercise[] = [...(workout?.exercises ?? [])];
  for (const exId of Object.keys(session.logs)) {
    if (!exercises.some((e) => e.id === exId)) {
      const found = all.find((e) => e.id === exId);
      if (found) exercises.push(found);
    }
  }
  const t = sessionTotals(session.logs);
  const others = data.history.filter((h) => h.id !== session.id && h.date < session.date);

  const patch = (fn: (s: CompletedSession) => CompletedSession) =>
    update((d) => ({ ...d, history: d.history.map((h) => (h.id === session.id ? fn(h) : h)) }));
  const setLogs = (exId: string, fn: (sets: SetLog[]) => SetLog[]) =>
    patch((s) => {
      const sets = fn(s.logs[exId] ?? []);
      const logs = { ...s.logs, [exId]: sets };
      if (!sets.length) delete logs[exId];
      return { ...s, logs };
    });

  return (
    <Screen gap={16} top={20}>
      <View style={styles.header}>
        <IconButton icon="back" label="Indietro" onPress={back} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.kicker, { color: workout?.hue ?? LIME }]}>{fmtLongDate(new Date(session.date))}</Text>
          <Text style={styles.h1}>{session.workoutName}</Text>
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Glass style={styles.stat}>
          <Text style={styles.statLabel}>Serie</Text>
          <Text style={styles.statValue}>{t.sets}</Text>
        </Glass>
        <Glass style={styles.stat}>
          <Text style={styles.statLabel}>Volume</Text>
          <Text style={styles.statValue}>{fmtNum(Math.round(t.volume))} kg</Text>
        </Glass>
      </View>
      <NumberField
        label="Durata (minuti)"
        value={Math.round(session.durationSec / 60)}
        step={5}
        min={1}
        onChange={(m) => patch((s) => ({ ...s, durationSec: Math.round(m) * 60 }))}
      />

      {exercises.map((ex) => {
        const sets = session.logs[ex.id] ?? [];
        return (
          <Glass key={ex.id} radius={24} style={{ padding: 16, gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.exName}>{ex.name}</Text>
              <Text style={styles.exSub}>
                {sets.length}/{ex.sets} serie
              </Text>
            </View>
            {sets.map((x, i) => {
              const open = edit?.exId === ex.id && edit.index === i;
              return (
                <View key={i}>
                  <PressScale
                    scaleTo={0.98}
                    accessibilityLabel={`Correggi serie ${i + 1}`}
                    onPress={() => setEdit(open ? null : { exId: ex.id, index: i, draft: x })}>
                    <View style={[styles.setRow, open && { backgroundColor: white(0.07) }]}>
                      <Text style={styles.setNum}>{i + 1}</Text>
                      <Text style={styles.setVal}>
                        {fmtNum(x.kg)} kg × {x.reps}
                      </Text>
                      <Icon name="edit" size={13} color={white(0.45)} />
                    </View>
                  </PressScale>
                  {open && edit && (
                    <FadeInUp style={{ gap: 10, paddingTop: 8 }}>
                      <View style={{ flexDirection: 'row', gap: 10 }}>
                        <Stepper
                          label="Carico"
                          value={edit.draft.kg}
                          unit="kg"
                          step={stepOf(ex)}
                          onChange={(kg) => setEdit({ ...edit, draft: { ...edit.draft, kg } })}
                        />
                        <Stepper
                          label="Rep"
                          value={edit.draft.reps}
                          unit="rep"
                          step={1}
                          min={1}
                          decimals={false}
                          onChange={(reps) => setEdit({ ...edit, draft: { ...edit.draft, reps } })}
                        />
                      </View>
                      <View style={{ flexDirection: 'row', gap: 10 }}>
                        <PressScale
                          outerStyle={{ flex: 1 }}
                          onPress={() => {
                            setLogs(ex.id, (l) => l.filter((_, j) => j !== i));
                            setEdit(null);
                          }}>
                          <View style={[styles.btn, { backgroundColor: 'rgba(255,90,90,0.12)' }]}>
                            <Icon name="trash" size={15} color="#FF7A7A" />
                            <Text style={[styles.btnText, { color: '#FF7A7A' }]}>Elimina</Text>
                          </View>
                        </PressScale>
                        <PressScale
                          outerStyle={{ flex: 1.4 }}
                          onPress={() => {
                            setLogs(ex.id, (l) => l.map((s, j) => (j === i ? { ...s, ...edit.draft } : s)));
                            setEdit(null);
                          }}>
                          <Grad style={styles.btn}>
                            <Icon name="check" size={15} color={INK} strokeWidth={3} />
                            <Text style={[styles.btnText, { color: INK }]}>Salva</Text>
                          </Grad>
                        </PressScale>
                      </View>
                    </FadeInUp>
                  )}
                </View>
              );
            })}
            <PressScale
              onPress={() => {
                const base = sets[sets.length - 1] ?? planFor(others, ex).sets[0] ?? { kg: ex.startKg, reps: 8 };
                const nextSet = { kg: base.kg, reps: base.reps };
                setLogs(ex.id, (l) => [...l, nextSet]);
                setEdit({ exId: ex.id, index: sets.length, draft: nextSet });
              }}>
              <View style={styles.addSet}>
                <Icon name="plus" size={14} color={LIME} />
                <Text style={styles.addSetText}>Aggiungi serie</Text>
              </View>
            </PressScale>
          </Glass>
        );
      })}

      <Glass radius={16}>
        <TextInput
          defaultValue={session.note ?? ''}
          placeholder="Nota sull'allenamento"
          placeholderTextColor={white(0.4)}
          selectionColor={LIME}
          multiline
          onEndEditing={(e) => {
            const note = e.nativeEvent.text.trim() || undefined;
            patch((s) => ({ ...s, note }));
          }}
          style={styles.note}
        />
      </Glass>

      <DangerButton
        label="Elimina questo allenamento"
        confirmLabel="Tocca di nuovo per eliminarlo"
        onConfirm={() => {
          update((d) => ({ ...d, history: d.history.filter((h) => h.id !== session.id) }));
          back();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  h1: { fontFamily: F.display, fontSize: 24, color: '#fff' },
  kicker: { fontFamily: F.bold, fontSize: 11, letterSpacing: 2, textTransform: 'uppercase' },
  stat: { flex: 1, padding: 14, gap: 4 },
  statLabel: { fontFamily: F.bold, fontSize: 10, letterSpacing: 1.8, textTransform: 'uppercase', color: white(0.55) },
  statValue: { fontFamily: F.num, fontSize: 20, color: '#fff' },
  exName: { fontFamily: F.display, fontSize: 17, color: '#fff' },
  exSub: { fontFamily: F.medium, fontSize: 12, color: white(0.55) },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 8, borderRadius: 12 },
  setNum: { fontFamily: F.num, fontSize: 14, color: LIME, width: 20 },
  setVal: { flex: 1, fontFamily: F.num, fontSize: 16, color: '#fff' },
  btn: { height: 46, borderRadius: 16, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontFamily: F.bold, fontSize: 14 },
  addSet: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    borderRadius: 14,
    backgroundColor: white(0.05),
  },
  addSetText: { fontFamily: F.semibold, fontSize: 13, color: '#fff' },
  note: { fontFamily: F.regular, fontSize: 14, color: '#fff', paddingHorizontal: 14, paddingVertical: 12, minHeight: 60 },
});
