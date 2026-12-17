import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { ExerciseVisual } from '@/components/ExerciseVisual';
import { Glass } from '@/components/Glass';
import { Icon } from '@/components/Icon';
import { FadeInUp, PressScale, RingIn, Swap, ViewIn } from '@/components/Motion';
import { setNavDir } from '@/components/nav';
import { RestRing } from '@/components/RestRing';
import { Screen } from '@/components/Screen';
import { Stepper } from '@/components/Stepper';
import { alpha, EASE_CSS, F, GRAD, INK, LIME, white } from '@/components/theme';
import { DangerButton, Grad, IconButton } from '@/components/ui';
import { fmtClock, fmtNum } from '@/lib/format';
import {
  adjustRest,
  completeSet,
  elapsedSec,
  finishSession,
  previousFor,
  removeSet,
  restRemaining,
  selectExercise,
  sessionTotals,
  startSession,
  togglePause,
} from '@/lib/session';
import { prepareAlerts } from '@/lib/restAlert';
import { useNow, useStore } from '@/lib/store';
import { useUI } from '@/lib/ui-state';
import type { ActiveSession, AppData } from '@/lib/types';

const haptic = (_kind: 'light') => {
  if (Platform.OS === 'web') return;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
};

export default function WorkoutTab() {
  const { data, update } = useStore();
  const s = data.active;
  const w = s ? data.workouts.find((x) => x.id === s.workoutId) : undefined;
  if (!s || !w || !w.exercises.length) return <NoWorkout />;
  return <ActiveWorkout data={data} update={update} s={s} />;
}

function NoWorkout() {
  const { data, update } = useStore();
  return (
    <Screen top={40}>
      <FadeInUp style={{ alignItems: 'center', gap: 16 }}>
        <Glass strong radius={28} style={styles.emptyIcon}>
          <Icon name="dumbbell" size={34} color={LIME} />
        </Glass>
        <Text style={styles.emptyTitle}>Nessun allenamento attivo</Text>
        <Text style={styles.emptyText}>Scegli una scheda e parti: timer, carichi e ripetizioni vengono registrati in automatico.</Text>
        <View style={{ alignSelf: 'stretch', gap: 8, marginTop: 8 }}>
          {data.workouts
            .filter((w) => w.exercises.length)
            .map((w) => (
              <PressScale
                key={w.id}
                scaleTo={0.98}
                onPress={() => update((d) => ({ ...d, active: startSession(w, d.history, Date.now()) }))}>
                <Glass radius={16} style={styles.emptyRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: w.hue }} />
                    <Text style={{ fontFamily: F.semibold, color: '#fff', fontSize: 15 }}>{w.name}</Text>
                  </View>
                  <Icon name="play" size={16} color={white(0.6)} />
                </Glass>
              </PressScale>
            ))}
        </View>
      </FadeInUp>
    </Screen>
  );
}

function ActiveWorkout({ data, update, s }: { data: AppData; update: (fn: (d: AppData) => AppData) => void; s: ActiveSession }) {
  const now = useNow(!s.pausedAt);
  const w = data.workouts.find((x) => x.id === s.workoutId)!;
  const exIndex = Math.min(s.exIndex, w.exercises.length - 1);
  const ex = w.exercises[exIndex];
  const done = s.logs[ex.id] ?? [];
  const prev = previousFor(data.history, ex);
  const totalSets = w.exercises.reduce((a, e) => a + e.sets, 0);
  const totals = sessionTotals(s.logs);
  const exDone = done.length >= ex.sets;
  const prevReps = prev[Math.min(done.length, prev.length - 1)]?.reps;
  const prevKg = prev[Math.min(done.length, prev.length - 1)]?.kg ?? ex.startKg;
  const diff = Math.round((s.kg - prevKg) * 10) / 10;
  const remaining = restRemaining(s, now);
  const resting = !!s.rest && remaining > 0;
  const [burst, setBurst] = useState(0);
  const [editRest, setEditRest] = useState(false);
  const setRestSec = (v: number) => {
    const restSec = Math.max(15, Math.min(600, v));
    update((d) => ({
      ...d,
      workouts: d.workouts.map((x) =>
        x.id !== w.id ? x : { ...x, exercises: x.exercises.map((e) => (e.id === ex.id ? { ...e, restSec } : e)) },
      ),
    }));
  };
  const { showSummary } = useUI();

  const set = (fn: (a: ActiveSession) => ActiveSession) => update((d) => (d.active ? { ...d, active: fn(d.active) } : d));

  const finish = () => {
    const t = Date.now();
    const record = finishSession(s, w, t);
    const hasSets = Object.values(s.logs).some((x) => x.length);
    update((d) => ({ ...d, active: null, history: hasSets ? [...d.history, record] : d.history }));
    setNavDir('l');
    router.navigate('/');
    if (hasSets) showSummary(record.id);
  };

  return (
    <Screen gap={16} top={20}>
      <View style={styles.header}>
        <IconButton
          icon="back"
          label="Torna alla home"
          onPress={() => {
            setNavDir('l');
            router.navigate('/');
          }}
        />
        <View style={{ alignItems: 'center' }}>
          <Text style={[styles.kicker, { color: w.hue }]}>{w.name}</Text>
          <Text style={styles.clock}>{fmtClock(elapsedSec(s, now))}</Text>
        </View>
        <IconButton
          icon={s.pausedAt ? 'play' : 'pause'}
          label={s.pausedAt ? 'Riprendi timer' : 'Metti in pausa'}
          size={16}
          onPress={() => set((a) => togglePause(a, Date.now()))}
        />
      </View>

      <View style={{ gap: 8 }}>
        <View style={styles.progressRow}>
          <Text style={styles.progressText}>
            Serie <Text style={styles.progressStrong}>{totals.sets}</Text>/{totalSets}
          </Text>
          <Text style={styles.progressText}>
            Volume <Text style={styles.progressStrong}>{fmtNum(Math.round(totals.volume))}</Text> kg
          </Text>
        </View>
        <View style={styles.track}>
          <Animated.View
            style={{
              height: '100%',
              width: `${Math.max((totals.sets / totalSets) * 100, 2)}%`,
              borderRadius: 4,
              overflow: 'hidden',
              transitionProperty: 'width',
              transitionDuration: 800,
              transitionTimingFunction: EASE_CSS,
            }}>
            <Grad colors={GRAD} style={{ flex: 1 }} />
            <Animated.View
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                width: '45%',
                backgroundColor: 'rgba(255,255,255,0.45)',
                opacity: 0.6,
                animationName: { from: { left: '-60%' }, to: { left: '130%' } },
                animationDuration: 2400,
                animationIterationCount: 'infinite',
                animationTimingFunction: 'ease-in-out',
              }}
            />
          </Animated.View>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -20 }}
        contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
        {w.exercises.map((e, i) => {
          const n = s.logs[e.id]?.length ?? 0;
          const active = i === exIndex;
          const complete = n >= e.sets;
          const inner = (
            <View style={styles.exTab}>
              {complete ? (
                <View style={styles.exCheck}>
                  <Icon name="check" size={11} strokeWidth={3} color={INK} />
                </View>
              ) : (
                <Text style={styles.exCount}>
                  {n}/{e.sets}
                </Text>
              )}
              <Text style={[styles.exTabText, { color: active ? '#fff' : white(0.5) }]}>{e.name}</Text>
            </View>
          );
          return (
            <PressScale key={e.id} onPress={() => set((a) => selectExercise(a, w, data.history, i))}>
              {active ? (
                <Glass strong radius={16}>
                  {inner}
                </Glass>
              ) : (
                inner
              )}
            </PressScale>
          );
        })}
      </ScrollView>

      <Swap key={ex.id}>
        <Glass radius={30} style={styles.exCard}>
          <View style={{ width: 96, height: 112 }}>
            <ExerciseVisual exercise={ex} hue={w.hue} compact />
          </View>
          <View style={{ flex: 1, justifyContent: 'space-between', paddingVertical: 4 }}>
            <View>
              <Text style={styles.exName}>{ex.name}</Text>
              <Text style={styles.exEquip}>{ex.equipment}</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={styles.badge}>
                {ex.sets} × {ex.reps}
              </Text>
              <PressScale onPress={() => setEditRest((v) => !v)} accessibilityLabel="Cambia tempo di recupero">
                <View style={[styles.badgeBox, editRest && { backgroundColor: alpha(LIME, 0.18) }]}>
                  <Icon name="clock" size={12} color={editRest ? LIME : white(0.7)} />
                  <Text style={[styles.badgeTxt, editRest && { color: LIME }]}>{ex.restSec}s</Text>
                  <Icon name="edit" size={11} color={editRest ? LIME : white(0.5)} />
                </View>
              </PressScale>
              <PressScale
                outerStyle={{ marginLeft: 'auto' }}
                onPress={() => {
                  setNavDir('up');
                  router.push({ pathname: '/exercise/[id]', params: { id: ex.id } });
                }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Icon name="info" size={14} color={white(0.6)} />
                  <Text style={{ fontFamily: F.regular, fontSize: 11, color: white(0.6) }}>Tips</Text>
                </View>
              </PressScale>
            </View>
          </View>
        </Glass>
      </Swap>

      {editRest && (
        <FadeInUp>
          <Glass radius={22} style={styles.restEdit}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={styles.kickerMuted}>Recupero tra le serie</Text>
              <PressScale onPress={() => setEditRest(false)} accessibilityLabel="Chiudi">
                <Icon name="x" size={14} color={white(0.5)} />
              </PressScale>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <PressScale style={styles.restBtn} outerStyle={{ width: 56 }} onPress={() => setRestSec(ex.restSec - 15)}>
                <Text style={styles.restBtnText}>−15</Text>
              </PressScale>
              <Text style={[styles.restClock, { flex: 1, textAlign: 'center', fontSize: 30 }]}>{fmtClock(ex.restSec)}</Text>
              <PressScale style={styles.restBtn} outerStyle={{ width: 56 }} onPress={() => setRestSec(ex.restSec + 15)}>
                <Text style={styles.restBtnText}>+15</Text>
              </PressScale>
            </View>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {[60, 90, 120, 150, 180].map((v) => (
                <PressScale key={v} outerStyle={{ flex: 1 }} onPress={() => setRestSec(v)}>
                  <View style={[styles.preset, ex.restSec === v && { backgroundColor: LIME }]}>
                    <Text style={[styles.presetText, ex.restSec === v && { color: INK }]}>{v}s</Text>
                  </View>
                </PressScale>
              ))}
            </View>
            <Text style={{ fontFamily: F.regular, fontSize: 11, color: white(0.4) }}>
              Vale da ora in poi per {ex.name}, anche nei prossimi allenamenti.
            </Text>
          </Glass>
        </FadeInUp>
      )}

      {resting ? (
        <ViewIn dir="up">
          <Glass strong radius={30} style={styles.restCard}>
            <Text style={styles.kickerMuted}>Recupero</Text>
            <RingIn style={{ alignItems: 'center', justifyContent: 'center' }}>
              <RestRing remaining={remaining} total={s.rest!.total} />
              <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
                <Swap key={remaining} duration={300}>
                  <Text style={styles.restClock}>{fmtClock(remaining)}</Text>
                </Swap>
              </View>
            </RingIn>
            <View style={{ flexDirection: 'row', gap: 8, alignSelf: 'stretch' }}>
              <PressScale outerStyle={{ flex: 1 }} style={styles.restBtn} onPress={() => set((a) => adjustRest(a, -15, Date.now()))}>
                <Text style={styles.restBtnText}>−15s</Text>
              </PressScale>
              <PressScale outerStyle={{ flex: 1 }} style={styles.restBtn} onPress={() => set((a) => adjustRest(a, 15, Date.now()))}>
                <Text style={styles.restBtnText}>+15s</Text>
              </PressScale>
              <PressScale outerStyle={{ flex: 1.4 }} onPress={() => set((a) => ({ ...a, rest: null }))}>
                <Grad style={[styles.restBtn, { flexDirection: 'row', gap: 6 }]}>
                  <Icon name="skip" size={16} color={INK} />
                  <Text style={[styles.restBtnText, { color: INK, fontFamily: F.bold }]}>Salta</Text>
                </Grad>
              </PressScale>
            </View>
          </Glass>
        </ViewIn>
      ) : (
        <Swap style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Stepper
              label="Carico"
              value={fmtNum(s.kg)}
              unit="kg"
              sub={diff === 0 ? "come l'ultima volta" : `${diff > 0 ? '+' : ''}${fmtNum(diff)} kg vs ultima`}
              onDec={() => set((a) => ({ ...a, kg: Math.max(0, a.kg - 2.5) }))}
              onInc={() => set((a) => ({ ...a, kg: a.kg + 2.5 }))}
            />
            <Stepper
              label="Ripetizioni"
              value={String(s.reps)}
              unit="rep"
              sub={prevReps != null ? `ultima volta ${prevReps}` : undefined}
              onDec={() => set((a) => ({ ...a, reps: Math.max(1, a.reps - 1) }))}
              onInc={() => set((a) => ({ ...a, reps: a.reps + 1 }))}
            />
          </View>
          <PressScale
            disabled={exDone}
            onPress={() => {
              setBurst((b) => b + 1);
              haptic('light');
              prepareAlerts();
              set((a) => completeSet(a, w, data.history, Date.now()));
            }}>
            <Grad style={styles.cta}>
              {burst > 0 && (
                <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
                  <Animated.View
                    key={burst}
                    style={{
                      width: 64,
                      height: 64,
                      borderRadius: 32,
                      borderWidth: 3,
                      borderColor: LIME,
                      backgroundColor: 'rgba(200,255,61,0.15)',
                      animationName: {
                        from: { opacity: 0.9, transform: [{ scale: 0.4 }] },
                        to: { opacity: 0, transform: [{ scale: 2.6 }] },
                      },
                      animationDuration: 700,
                      animationTimingFunction: EASE_CSS,
                      animationFillMode: 'forwards',
                    }}
                  />
                </View>
              )}
              <Icon name="check" strokeWidth={3} color={INK} />
              <Text style={styles.ctaText}>{exDone ? 'Esercizio completato' : `Completa serie ${done.length + 1}`}</Text>
            </Grad>
          </PressScale>
        </Swap>
      )}

      <Glass radius={28} style={{ padding: 16 }}>
        <View style={[styles.gridRow, { paddingBottom: 8 }]}>
          <Text style={[styles.th, styles.c0]}>#</Text>
          <Text style={[styles.th, styles.c1]}>Ultima</Text>
          <Text style={[styles.th, styles.c1]}>Kg</Text>
          <Text style={[styles.th, styles.c1]}>Rep</Text>
          <View style={styles.c4} />
        </View>
        {Array.from({ length: Math.max(ex.sets, done.length) }).map((_, i) => {
          const log = done[i];
          const current = i === done.length && !resting;
          const p = prev[i];
          const color = log ? '#fff' : current ? white(0.8) : white(0.3);
          const row = (
            <View style={[styles.gridRow, styles.setRow, current && { backgroundColor: white(0.05) }]}>
              <Text style={[styles.td, styles.c0, { fontSize: 12, color: log ? LIME : color }]}>{i + 1}</Text>
              <Text style={[styles.td, styles.c1, { fontSize: 12, color: white(0.4), fontFamily: F.numMedium }]}>
                {p ? `${fmtNum(p.kg)}×${p.reps}` : '–'}
              </Text>
              <Text style={[styles.td, styles.c1, { color }]}>{log ? fmtNum(log.kg) : current ? fmtNum(s.kg) : '–'}</Text>
              <Text style={[styles.td, styles.c1, { color }]}>{log ? log.reps : current ? s.reps : '–'}</Text>
              <View style={styles.c4}>
                {log && (
                  <PressScale accessibilityLabel="Annulla serie" onPress={() => set((a) => removeSet(a, ex.id, i))}>
                    <Icon name="x" size={14} color={white(0.3)} />
                  </PressScale>
                )}
              </View>
            </View>
          );
          return log ? <Swap key={`${i}-done`}>{row}</Swap> : <View key={`${i}-todo`}>{row}</View>;
        })}
      </Glass>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        {exIndex < w.exercises.length - 1 && (
          <PressScale outerStyle={{ flex: 1 }} onPress={() => set((a) => selectExercise(a, w, data.history, exIndex + 1))}>
            <Glass radius={16} style={styles.bottomBtn}>
              <Text style={styles.bottomText}>Prossimo esercizio</Text>
              <Icon name="chevron" size={16} color={white(0.85)} />
            </Glass>
          </PressScale>
        )}
        <PressScale outerStyle={{ flex: 1 }} onPress={finish}>
          <View style={[styles.bottomBtn, { borderRadius: 16, borderWidth: 1, borderColor: white(0.15) }]}>
            <Text style={[styles.bottomText, { color: '#fff' }]}>Termina</Text>
          </View>
        </PressScale>
      </View>

      <DangerButton
        label="Annulla allenamento"
        confirmLabel="Tocca di nuovo: non verrà salvato"
        onConfirm={() => {
          update((d) => ({ ...d, active: null }));
          setNavDir('l');
          router.navigate('/');
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  emptyIcon: { width: 80, height: 80, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontFamily: F.display, fontSize: 24, color: '#fff', textAlign: 'center' },
  emptyText: { fontFamily: F.regular, fontSize: 13, color: white(0.5), textAlign: 'center', maxWidth: 260 },
  emptyRow: { height: 56, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  kicker: { fontFamily: F.bold, fontSize: 10, letterSpacing: 2.5, textTransform: 'uppercase' },
  kickerMuted: { fontFamily: F.bold, fontSize: 10, letterSpacing: 2.5, textTransform: 'uppercase', color: white(0.45) },
  clock: { fontFamily: F.num, fontSize: 22, color: '#fff' },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between' },
  progressText: { fontFamily: F.medium, fontSize: 11, color: white(0.45) },
  progressStrong: { fontFamily: F.num, color: '#fff' },
  track: { height: 6, borderRadius: 3, backgroundColor: white(0.07), overflow: 'hidden' },
  exTab: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8 },
  exCheck: { width: 16, height: 16, borderRadius: 8, backgroundColor: LIME, alignItems: 'center', justifyContent: 'center' },
  exCount: { fontFamily: F.numMedium, fontSize: 10, color: white(0.4) },
  exTabText: { fontFamily: F.semibold, fontSize: 12 },
  exCard: { padding: 12, flexDirection: 'row', gap: 12 },
  exName: { fontFamily: F.display, fontSize: 20, color: '#fff' },
  exEquip: { fontFamily: F.regular, fontSize: 11, color: white(0.45) },
  restEdit: { padding: 16, gap: 14 },
  preset: { height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.06)' },
  presetText: { fontFamily: F.numMedium, fontSize: 12, color: 'rgba(255,255,255,0.75)' },
  badge: {
    fontFamily: F.numMedium,
    fontSize: 11,
    color: white(0.7),
    backgroundColor: white(0.06),
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    overflow: 'hidden',
  },
  badgeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: white(0.06),
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeTxt: { fontFamily: F.numMedium, fontSize: 11, color: white(0.7) },
  restCard: { padding: 20, alignItems: 'center', gap: 12 },
  restClock: { fontFamily: F.num, fontSize: 34, color: '#fff' },
  restBtn: { height: 44, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: white(0.06) },
  restBtnText: { fontFamily: F.semibold, fontSize: 14, color: white(0.8) },
  cta: {
    height: 56,
    borderRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    boxShadow: '0 16px 36px -14px rgba(200,255,61,0.75)',
  },
  ctaText: { fontFamily: F.extrabold, fontSize: 15, letterSpacing: 0.3, color: INK },
  gridRow: { flexDirection: 'row', alignItems: 'center' },
  setRow: { paddingVertical: 10, paddingHorizontal: 4, marginHorizontal: -4, borderRadius: 12 },
  th: { fontFamily: F.bold, fontSize: 10, letterSpacing: 1.8, textTransform: 'uppercase', color: white(0.35) },
  td: { fontFamily: F.num, fontSize: 14 },
  c0: { width: 28 },
  c1: { flex: 1 },
  c4: { width: 24, alignItems: 'flex-end' },
  bottomBtn: { height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  bottomText: { fontFamily: F.semibold, fontSize: 14, color: white(0.85) },
});
