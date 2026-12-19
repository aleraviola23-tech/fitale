import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ExerciseVisual } from '@/components/ExerciseVisual';
import { Field, NumberField, Section } from '@/components/Form';
import { Icon } from '@/components/Icon';
import { PressScale } from '@/components/Motion';
import { Screen } from '@/components/Screen';
import { F, INK, LIME, white } from '@/components/theme';
import { IconButton, PrimaryButton } from '@/components/ui';
import { EXERCISEDB_KEY } from '@/lib/exercisedb';
import { fmtRest } from '@/lib/format';
import { rigOf, RIGS } from '@/lib/plates';
import { defaultRestSec } from '@/lib/rest';
import { newId, useStore } from '@/lib/store';
import type { Exercise } from '@/lib/types';

const STEPS = [0.5, 1, 1.25, 2, 2.5, 5];

const blank = (workoutName: string): Exercise => ({
  id: newId('ex'),
  name: '',
  equipment: '',
  muscles: [],
  sets: 3,
  reps: '8-10',
  restSec: defaultRestSec({ muscles: [], name: '' }, workoutName),
  startKg: 20,
  startReps: [10, 10, 10],
  tips: [],
});

export default function EditExercise() {
  const { id, workoutId } = useLocalSearchParams<{ id: string; workoutId: string }>();
  const { data, update } = useStore();
  const workout = data.workouts.find((w) => w.id === workoutId) ?? data.workouts.find((w) => w.exercises.some((e) => e.id === id));
  const existing = workout?.exercises.find((e) => e.id === id);
  const [ex, setEx] = useState<Exercise>(() => existing ?? blank(workout?.name ?? ''));
  const [muscles, setMuscles] = useState(ex.muscles.join(', '));
  const [tips, setTips] = useState(ex.tips.join('\n'));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const rig = rigOf({ ...ex, muscles: muscles.split(',').map((m) => m.trim()) });

  if (!workout) {
    return (
      <Screen>
        <IconButton icon="x" label="Chiudi" onPress={() => router.back()} />
        <Text style={styles.title}>Scheda non trovata</Text>
      </Screen>
    );
  }

  const save = () => {
    const name = ex.name.trim() || 'Nuovo esercizio';
    const reps = parseInt(ex.reps, 10) || 10;
    const muscleList = muscles
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean);
    // new exercise with the rest left untouched: follow the rule (2:30 arms, 3:00 the rest)
    const untouchedRest = !existing && ex.restSec === defaultRestSec({ muscles: [], name: '' }, workout.name);
    const final: Exercise = {
      ...ex,
      restSec: untouchedRest ? defaultRestSec({ muscles: muscleList, name }, workout.name) : ex.restSec,
      name,
      equipment: ex.equipment.trim(),
      muscles: muscleList,
      tips: tips
        .split('\n')
        .map((t) => t.trim())
        .filter(Boolean),
      startReps: Array.from({ length: ex.sets }, (_, i) => ex.startReps[i] ?? reps),
      mediaQuery: ex.mediaQuery?.trim() || undefined,
      mediaUrl: ex.mediaUrl?.trim() || undefined,
      note: ex.note?.trim() || undefined,
    };
    update((d) => ({
      ...d,
      workouts: d.workouts.map((w) =>
        w.id !== workout.id
          ? w
          : {
              ...w,
              exercises: w.exercises.some((e) => e.id === final.id)
                ? w.exercises.map((e) => (e.id === final.id ? final : e))
                : [...w.exercises, final],
            },
      ),
    }));
    router.back();
  };

  const remove = () => {
    update((d) => ({
      ...d,
      workouts: d.workouts.map((w) => (w.id === workout.id ? { ...w, exercises: w.exercises.filter((e) => e.id !== ex.id) } : w)),
      active: d.active?.workoutId === workout.id ? { ...d.active, exIndex: 0 } : d.active,
    }));
    router.dismissTo('/');
  };

  return (
    <Screen gap={18} top={20}>
      <View style={styles.header}>
        <IconButton icon="x" label="Chiudi" onPress={() => router.back()} />
        <Text style={styles.title}>{existing ? 'Modifica esercizio' : 'Nuovo esercizio'}</Text>
        <View style={{ width: 40 }} />
      </View>
      <Text style={styles.kicker}>
        Scheda <Text style={{ color: workout.hue }}>{workout.name}</Text>
      </Text>

      <Field label="Nome" value={ex.name} placeholder="Es. Military press" onChangeText={(name) => setEx({ ...ex, name })} />
      <Field
        label="Attrezzo"
        value={ex.equipment}
        placeholder="Es. Manubri, Powertec, cavo alto…"
        onChangeText={(equipment) => setEx({ ...ex, equipment })}
      />
      <Field
        label="Muscoli"
        value={muscles}
        placeholder="Petto, Tricipiti"
        hint="Separati da virgola. Il primo è quello principale."
        onChangeText={setMuscles}
      />

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <NumberField label="Serie" value={ex.sets} step={1} min={1} onChange={(sets) => setEx({ ...ex, sets })} />
        <View style={{ flex: 1 }}>
          <Field label="Ripetizioni" value={ex.reps} placeholder="8-10" onChangeText={(reps) => setEx({ ...ex, reps })} />
        </View>
      </View>
      <Text style={styles.hint}>
        Usa un intervallo (es. 6-8): quando chiudi tutte le serie al massimo, l&apos;app ti propone di aumentare il carico.
      </Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <NumberField
          label="Recupero"
          value={ex.restSec}
          step={15}
          min={15}
          format={fmtRest}
          onChange={(restSec) => setEx({ ...ex, restSec })}
        />
        <NumberField label="Carico iniziale" value={ex.startKg} step={2.5} suffix="kg" onChange={(startKg) => setEx({ ...ex, startKg })} />
      </View>

      <View style={{ gap: 6 }}>
        <Text style={styles.label}>Dischi</Text>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {RIGS.map((r) => {
            const on = rig === r.id;
            return (
              <PressScale
                key={r.id}
                outerStyle={{ flex: 1 }}
                onPress={() => setEx({ ...ex, plates: r.id })}
                accessibilityState={{ selected: on }}>
                <View style={[styles.step, on && { backgroundColor: LIME }]}>
                  <Text style={[styles.stepText, on && { color: INK }]}>{r.label}</Text>
                </View>
              </PressScale>
            );
          })}
        </View>
        <Text style={[styles.hint, { marginTop: 0 }]}>
          {RIGS.find((r) => r.id === rig)!.hint}. Il carico si divide a metà sui due spuntoni.
        </Text>
      </View>

      {rig === 'none' && (
        <View style={{ gap: 6 }}>
          <Text style={styles.label}>Incremento del carico</Text>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {STEPS.map((v) => {
              const on = (ex.kgStep ?? 2.5) === v;
              return (
                <PressScale
                  key={v}
                  outerStyle={{ flex: 1 }}
                  onPress={() => setEx({ ...ex, kgStep: v })}
                  accessibilityState={{ selected: on }}>
                  <View style={[styles.step, on && { backgroundColor: LIME }]}>
                    <Text style={[styles.stepText, on && { color: INK }]}>{String(v).replace('.', ',')}</Text>
                  </View>
                </PressScale>
              );
            })}
          </View>
          <Text style={[styles.hint, { marginTop: 0 }]}>
            Di quanto cambia il carico con − e + (kg). Es. 2 per i manubri regolabili, 5 per il pacco pesi.
          </Text>
        </View>
      )}

      <Field
        label="Nota personale"
        value={ex.note ?? ''}
        placeholder="Es. sedile al buco 4, presa pollice fuori"
        hint="Compare durante l'allenamento."
        onChangeText={(note) => setEx({ ...ex, note })}
      />

      <Field label="Tips per l'esecuzione" value={tips} multiline placeholder={'Un consiglio per riga'} onChangeText={setTips} />

      <Section title="Animazione">
        <View style={{ height: 160 }}>
          <ExerciseVisual exercise={ex} hue={workout.hue} compact />
        </View>
        <Field
          label="Nome su ExerciseDB (inglese)"
          value={ex.mediaQuery ?? ''}
          placeholder="Es. dumbbell shoulder press"
          autoCapitalize="none"
          hint={
            EXERCISEDB_KEY
              ? 'Cerca la GIF animata su ExerciseDB.'
              : 'Serve la chiave ExerciseDB (vedi README). Senza chiave resta l\u2019animazione 3D.'
          }
          onChangeText={(mediaQuery) => setEx({ ...ex, mediaQuery })}
        />
        <Field
          label="Oppure link diretto a una GIF"
          value={ex.mediaUrl ?? ''}
          placeholder="https://…"
          autoCapitalize="none"
          keyboardType="url"
          onChangeText={(mediaUrl) => setEx({ ...ex, mediaUrl })}
        />
      </Section>

      <PrimaryButton icon="check" onPress={save}>
        Salva esercizio
      </PrimaryButton>

      {existing && (
        <PressScale onPress={() => (confirmDelete ? remove() : setConfirmDelete(true))}>
          <View style={styles.delete}>
            <Icon name="trash" size={16} color="#FF7A7A" />
            <Text style={styles.deleteText}>{confirmDelete ? 'Tocca di nuovo per eliminare' : 'Elimina esercizio'}</Text>
          </View>
        </PressScale>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: F.bold, fontSize: 10, letterSpacing: 1.5, textTransform: 'uppercase', color: white(0.5), paddingHorizontal: 4 },
  hint: { fontFamily: F.regular, fontSize: 12, color: white(0.5), paddingHorizontal: 4, marginTop: -8 },
  step: { height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: white(0.07) },
  stepText: { fontFamily: F.numMedium, fontSize: 13, color: white(0.8) },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: F.display, fontSize: 20, color: '#fff' },
  kicker: { fontFamily: F.semibold, fontSize: 12, color: white(0.5), marginTop: -8, textAlign: 'center' },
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
