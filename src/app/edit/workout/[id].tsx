import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DragList } from '@/components/DragList';
import { Field, Section } from '@/components/Form';
import { Glass } from '@/components/Glass';
import { Icon } from '@/components/Icon';
import { PressScale } from '@/components/Motion';
import { Screen } from '@/components/Screen';
import { F, INK, white } from '@/components/theme';
import { IconButton, PrimaryButton } from '@/components/ui';
import { HUES } from '@/lib/seed';
import { useStore } from '@/lib/store';
import type { AppData, Workout } from '@/lib/types';
import { fmtRest } from '@/lib/format';

// Monday-first labels; values are JS weekdays (0 = Sunday)
const DAYS = [
  { l: 'L', d: 1 },
  { l: 'M', d: 2 },
  { l: 'M', d: 3 },
  { l: 'G', d: 4 },
  { l: 'V', d: 5 },
  { l: 'S', d: 6 },
  { l: 'D', d: 0 },
];

const shortOf = (name: string) =>
  name
    .replace(/[^A-Za-zÀ-ú+ ]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => (p === '+' ? '+' : p[0]))
    .join('')
    .toUpperCase()
    .slice(0, 3) || 'NEW';

export default function EditWorkout() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, update } = useStore();
  const existing = data.workouts.find((w) => w.id === id);
  const [draft, setDraft] = useState<Workout>(
    () => existing ?? { id, name: '', short: '', focus: '', hue: HUES[data.workouts.length % HUES.length], exercises: [] },
  );
  const [days, setDays] = useState<number[]>(() =>
    Object.entries(data.plan)
      .filter(([, w]) => w === id)
      .map(([d]) => Number(d)),
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  // exercises live in the store (edited on their own screen), so read them from there
  const exercises = (data.workouts.find((w) => w.id === id) ?? draft).exercises;

  const commit = (d: AppData, w: Workout): AppData => {
    const name = w.name.trim() || 'Nuova scheda';
    const final: Workout = {
      ...w,
      name,
      short: w.short.trim() || shortOf(name),
      exercises: d.workouts.find((x) => x.id === w.id)?.exercises ?? w.exercises,
    };
    const workouts = d.workouts.some((x) => x.id === w.id) ? d.workouts.map((x) => (x.id === w.id ? final : x)) : [...d.workouts, final];
    const plan = { ...d.plan };
    for (const k of Object.keys(plan)) if (plan[Number(k)] === w.id) delete plan[Number(k)];
    for (const k of days) plan[k] = w.id;
    return { ...d, workouts, plan };
  };

  const save = () => {
    update((d) => commit(d, draft));
    router.back();
  };

  // order of the exercises in the workout (only the order changes, nothing else)
  const moveTo = (from: number, to: number) =>
    update((d) => {
      const w = d.workouts.find((x) => x.id === id);
      if (!w) return d;
      const ex = [...w.exercises];
      const [item] = ex.splice(from, 1);
      ex.splice(to, 0, item);
      // a workout in progress keeps pointing at the same exercise
      const a = d.active;
      const currentId = a?.workoutId === id ? w.exercises[a.exIndex]?.id : undefined;
      const active = a && currentId ? { ...a, exIndex: Math.max(0, ex.findIndex((e) => e.id === currentId)) } : a;
      return { ...d, active, workouts: d.workouts.map((x) => (x.id === id ? { ...x, exercises: ex } : x)) };
    });

  const remove = () => {
    update((d) => {
      const plan = { ...d.plan };
      for (const k of Object.keys(plan)) if (plan[Number(k)] === id) delete plan[Number(k)];
      return {
        ...d,
        plan,
        workouts: d.workouts.filter((w) => w.id !== id),
        active: d.active?.workoutId === id ? null : d.active,
      };
    });
    router.back();
  };

  return (
    <Screen gap={20} top={20}>
      <View style={styles.header}>
        <IconButton icon="x" label="Chiudi" onPress={() => router.back()} />
        <Text style={styles.title}>{existing ? 'Modifica scheda' : 'Nuova scheda'}</Text>
        <View style={{ width: 40 }} />
      </View>

      <Field label="Nome" value={draft.name} placeholder="Es. Spalle" onChangeText={(name) => setDraft({ ...draft, name })} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ width: 110 }}>
          <Field
            label="Sigla"
            value={draft.short}
            placeholder={shortOf(draft.name || 'Nuova')}
            maxLength={4}
            autoCapitalize="characters"
            onChangeText={(short) => setDraft({ ...draft, short })}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Focus" value={draft.focus} placeholder="Es. Deltoidi" onChangeText={(focus) => setDraft({ ...draft, focus })} />
        </View>
      </View>

      <Section title="Colore">
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {HUES.map((h) => (
            <Pressable key={h} onPress={() => setDraft({ ...draft, hue: h })} accessibilityLabel={`Colore ${h}`}>
              <View style={[styles.swatch, { backgroundColor: h }, draft.hue === h && styles.swatchOn]} />
            </Pressable>
          ))}
        </View>
      </Section>

      {data.schedule?.mode === 'cycle' ? (
        <Section title="Programma">
          <Text style={styles.hint}>
            Stai usando il programma a ciclo: l&apos;ordine delle schede e i giorni di riposo si impostano in Profilo → Programma.
          </Text>
        </Section>
      ) : (
        <Section title="Giorni in programma">
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {DAYS.map(({ l, d }) => {
              const on = days.includes(d);
              const other = !on && data.plan[d] && data.plan[d] !== id;
              return (
                <Pressable
                  key={d}
                  style={{ flex: 1 }}
                  onPress={() => setDays(on ? days.filter((x) => x !== d) : [...days, d])}
                  accessibilityState={{ selected: on }}>
                  <View style={[styles.day, on ? { backgroundColor: draft.hue } : { backgroundColor: white(0.06) }]}>
                    <Text style={[styles.dayText, { color: on ? INK : other ? white(0.25) : white(0.7) }]}>{l}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.hint}>Un giorno già usato da un&apos;altra scheda passa a questa.</Text>
        </Section>
      )}

      <Section
        title="Esercizi"
        right={
          <PressScale
            onPress={() => {
              update((d) => commit(d, draft));
              router.push({ pathname: '/edit/exercise/[id]', params: { id: 'new', workoutId: id } });
            }}>
            <View style={styles.addBtn}>
              <Icon name="plus" size={14} color={white(0.85)} />
              <Text style={styles.addText}>Aggiungi</Text>
            </View>
          </PressScale>
        }>
        {exercises.length === 0 && <Text style={styles.hint}>Nessun esercizio: aggiungine uno.</Text>}
        {exercises.length > 1 && <Text style={styles.hint}>Trascina ⋮⋮ su o giù per cambiare l&apos;ordine.</Text>}
        <DragList
          items={exercises}
          keyOf={(e) => e.id}
          onMove={moveTo}
          renderItem={(e, i, grip) => (
            <Glass radius={18} style={styles.exRow}>
              <PressScale
                outerStyle={{ flex: 1 }}
                scaleTo={0.98}
                onPress={() => {
                  update((d) => commit(d, draft));
                  router.push({ pathname: '/edit/exercise/[id]', params: { id: e.id, workoutId: id } });
                }}>
                <Text style={styles.exName}>
                  {i + 1}. {e.name}
                </Text>
                <Text style={styles.exSub}>
                  {e.sets}×{e.reps} · {fmtRest(e.restSec)} · {e.equipment}
                </Text>
              </PressScale>
              {grip}
            </Glass>
          )}
        />
      </Section>

      <PrimaryButton icon="check" onPress={save}>
        Salva scheda
      </PrimaryButton>

      {existing && (
        <PressScale onPress={() => (confirmDelete ? remove() : setConfirmDelete(true))}>
          <View style={styles.delete}>
            <Icon name="trash" size={16} color="#FF7A7A" />
            <Text style={styles.deleteText}>{confirmDelete ? 'Tocca di nuovo per eliminare' : 'Elimina scheda'}</Text>
          </View>
        </PressScale>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: F.display, fontSize: 20, color: '#fff' },
  swatch: { width: 34, height: 34, borderRadius: 12 },
  swatchOn: { transform: [{ scale: 1.15 }], boxShadow: '0 0 0 2px #060709, 0 0 0 4px rgba(255,255,255,0.8)' },
  day: { height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  dayText: { fontFamily: F.num, fontSize: 13 },
  hint: { fontFamily: F.regular, fontSize: 11, color: white(0.4) },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: white(0.08),
  },
  addText: { fontFamily: F.semibold, fontSize: 12, color: white(0.85) },
  exRow: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 12 },
  exName: { fontFamily: F.semibold, fontSize: 14, color: '#fff' },
  exSub: { fontFamily: F.regular, fontSize: 11, color: white(0.45), marginTop: 2 },
  delete: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: 16,
    backgroundColor: 'rgba(255,90,90,0.12)',
  },
  deleteText: { fontFamily: F.semibold, fontSize: 14, color: '#FF7A7A' },
});
