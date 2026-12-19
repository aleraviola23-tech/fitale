import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Glass } from '@/components/Glass';
import { Glow } from '@/components/Glow';
import { Icon } from '@/components/Icon';
import { Wordmark } from '@/components/Logo';
import { PressScale, Pulse, Rise, Swap } from '@/components/Motion';
import { setNavDir } from '@/components/nav';
import { Screen } from '@/components/Screen';
import { alpha, EASE_CSS, F, INK, LIME, MINT, SPRING, white } from '@/components/theme';
import { Grad } from '@/components/ui';
import { fmtLongDate, fmtNum } from '@/lib/format';
import { nextCycleWorkout, planForDay, scheduleOf, weeklyDue } from '@/lib/schedule';
import { estimateMinutes, previousFor, sameDay, sessionTotals, startOfWeek, startSession } from '@/lib/session';
import { newId, useStore } from '@/lib/store';
import { useUI } from '@/lib/ui-state';
import type { CompletedSession, Exercise, Workout } from '@/lib/types';

const LETTERS = ['L', 'M', 'M', 'G', 'V', 'S', 'D'];
const FULL = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];

export default function Home() {
  const { data, update } = useStore();
  const { showSplash } = useUI();

  const now = Date.now();
  const monday = startOfWeek(now);
  const schedule = scheduleOf(data);
  const cycleMode = schedule.mode === 'cycle';
  const dayPlan = (t: number): { plan?: string; overdue?: boolean } => {
    if (!cycleMode) return { plan: data.plan[new Date(t).getDay()] };
    const p = planForDay(data, t, now);
    return p.kind === 'workout' ? { plan: p.workoutId, overdue: p.overdue } : {};
  };
  const weeklyLeft = cycleMode ? weeklyDue(schedule, data.history, now) : [];
  const weeklyAll = cycleMode ? schedule.weekly.map((id) => data.workouts.find((w) => w.id === id)).filter((w): w is Workout => !!w) : [];
  const next = nextCycleWorkout(data, now);
  const nextWorkout = next ? data.workouts.find((w) => w.id === next.workoutId) : undefined;
  const goal = data.weeklyGoal ?? 4;
  const days = useMemo(
    () =>
      Array.from({ length: 7 }).map((_, i) => {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        const sessions = data.history.filter((h) => sameDay(h.date, d.getTime()));
        return {
          date: d,
          letter: LETTERS[i],
          full: FULL[i],
          today: sameDay(d.getTime(), now),
          past: d.getTime() < new Date(now).setHours(0, 0, 0, 0),
          sessions,
          ...dayPlan(d.getTime()),
        };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.history, data.plan, data.schedule, monday.getTime()],
  );
  const todayIdx = days.findIndex((d) => d.today);
  const [sel, setSel] = useState(Math.max(0, todayIdx));
  const day = days[sel];
  const doneWorkout = day.sessions[0] ? data.workouts.find((w) => w.id === day.sessions[0].workoutId) : undefined;
  const planned = data.workouts.find((w) => w.id === day.plan);
  const dayWorkout = doneWorkout ?? planned;
  const weekCount = days.reduce((a, d) => a + d.sessions.length, 0);
  const todayWorkout = data.workouts.find((w) => w.id === days[todayIdx]?.plan);
  const activeWorkout = data.active ? data.workouts.find((w) => w.id === data.active!.workoutId) : undefined;

  const start = (w: Workout) => {
    update((d) => (d.active && d.active.workoutId === w.id ? d : { ...d, active: startSession(w, d.history, Date.now()) }));
    setNavDir('r');
    router.navigate('/workout');
  };
  const openExercise = (id: string) => {
    setNavDir('up');
    router.push({ pathname: '/exercise/[id]', params: { id } });
  };

  return (
    <Screen>
      {/* header */}
      <View style={styles.header}>
        <View style={{ gap: 8 }}>
          <PressScale onPress={showSplash} accessibilityLabel="Mostra intro" scaleTo={0.95}>
            <Wordmark size={30} />
          </PressScale>
          <View>
            <Text style={styles.date}>{fmtLongDate(new Date(now))}</Text>
            <Text style={styles.hello}>Ciao {data.userName} 👊</Text>
          </View>
        </View>
        <Glass radius={999} style={styles.pill}>
          <Icon name="flame" size={14} color={LIME} />
          <Text style={styles.pillText}>
            {weekCount}/{goal} sett
          </Text>
        </Glass>
      </View>

      <Rise delay={50}>
        <WeekStrip days={days} sel={sel} onSelect={setSel} hueOf={(id) => data.workouts.find((w) => w.id === id)?.hue} />
      </Rise>

      <Swap key={sel} style={{ gap: 10 }}>
        <View style={styles.dayRow}>
          <Text style={styles.dayLabel}>
            {day.full} {day.date.getDate()}
            {day.today && <Text style={{ color: LIME, fontFamily: F.bold }}> · oggi</Text>}
          </Text>
          <Text style={[styles.dayStatus, { color: dayWorkout?.hue ?? white(0.4) }]}>
            {doneWorkout
              ? `✓ ${doneWorkout.name}`
              : planned
                ? day.overdue
                  ? `Da recuperare: ${planned.name}`
                  : `In programma: ${planned.name}`
                : cycleMode && day.past
                  ? ''
                  : 'Riposo'}
          </Text>
        </View>
        {day.sessions.length ? (
          <DayStats sessions={day.sessions} onOpen={(id) => router.push({ pathname: '/history/[id]', params: { id } })} />
        ) : planned && !day.past ? (
          <PressScale onPress={() => start(planned)}>
            <Glass strong style={styles.startCard}>
              <Grad colors={[planned.hue, MINT]} style={styles.startIcon}>
                <Icon name="play" size={24} color={INK} />
              </Grad>
              <View style={{ flex: 1 }}>
                <Text style={styles.startTitle}>
                  {day.today ? 'Inizia ora' : 'Anticipa'} {planned.name}
                </Text>
                <Text style={styles.startSub}>
                  {planned.exercises.length} esercizi · ~{estimateMinutes(planned)} min
                </Text>
              </View>
              <Icon name="chevron" color={white(0.4)} />
            </Glass>
          </PressScale>
        ) : (
          <Glass style={{ padding: 16 }}>
            <Text style={{ fontFamily: F.regular, fontSize: 13, color: white(0.55) }}>
              {planned
                ? 'Allenamento saltato: nessuna sessione registrata.'
                : cycleMode && day.past
                  ? 'Nessun allenamento registrato.'
                  : nextWorkout && day.today
                    ? `Giorno di recupero 😴 Prossimo: ${nextWorkout.name} ${next!.inDays === 1 ? 'domani' : `tra ${next!.inDays} giorni`}.`
                    : 'Giorno di recupero: i muscoli crescono adesso 😴'}
            </Text>
          </Glass>
        )}
      </Swap>

      {weeklyAll.map((w) => {
        const left = weeklyLeft.includes(w.id);
        return (
          <Rise key={w.id}>
            <PressScale onPress={() => (left ? start(w) : undefined)} disabled={!left} scaleTo={0.98}>
              <Glass style={styles.startCard}>
                <View style={[styles.weeklyIcon, { backgroundColor: alpha(w.hue, left ? 0.16 : 0.08) }]}>
                  <Icon name={left ? 'dumbbell' : 'check'} size={18} color={w.hue} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.startTitle}>{w.name} · una volta a settimana</Text>
                  <Text style={styles.startSub}>
                    {left ? 'Ancora da fare questa settimana · tocca per iniziare' : 'Fatto questa settimana ✓'}
                  </Text>
                </View>
                {left && <Icon name="play" size={22} color={white(0.7)} />}
              </Glass>
            </PressScale>
          </Rise>
        );
      })}

      {activeWorkout && (
        <Rise>
          <PressScale
            onPress={() => {
              setNavDir('r');
              router.navigate('/workout');
            }}>
            <Glass strong style={styles.startCard}>
              <Pulse style={{ width: 10, height: 10 }}>
                <View style={{ flex: 1, borderRadius: 5, backgroundColor: LIME }} />
              </Pulse>
              <View style={{ flex: 1 }}>
                <Text style={[styles.startTitle, { fontSize: 13 }]}>Allenamento in corso</Text>
                <Text style={styles.startSub}>{activeWorkout.name} · tocca per riprendere</Text>
              </View>
              <Icon name="chevron" color={white(0.5)} />
            </Glass>
          </PressScale>
        </Rise>
      )}

      <View style={styles.sectionHead}>
        <Text style={styles.h2}>Le tue schede</Text>
        {todayWorkout && (
          <Text style={styles.small}>
            Oggi tocca a <Text style={{ color: LIME, fontFamily: F.bold }}>{todayWorkout.name}</Text>
          </Text>
        )}
      </View>

      <View style={{ gap: 14 }}>
        {data.workouts.map((w, i) => (
          <WorkoutCard
            key={w.id}
            workout={w}
            strong={w.id === todayWorkout?.id || (!todayWorkout && i === 0)}
            delay={180 + i * 90}
            onStart={() => start(w)}
            onEdit={() => router.push({ pathname: '/edit/workout/[id]', params: { id: w.id } })}
            onOpenExercise={openExercise}
            lastKg={(e) => Math.max(...previousFor(data.history, e).map((x) => x.kg))}
          />
        ))}
        <PressScale
          onPress={() => {
            const id = newId('w');
            router.push({ pathname: '/edit/workout/[id]', params: { id } });
          }}>
          <Glass style={styles.newCard}>
            <Icon name="plus" size={18} color={white(0.7)} />
            <Text style={styles.newText}>Nuova scheda</Text>
          </Glass>
        </PressScale>
      </View>
    </Screen>
  );
}

function WeekStrip({
  days,
  sel,
  onSelect,
  hueOf,
}: {
  days: { letter: string; full: string; date: Date; sessions: CompletedSession[]; plan?: string; today: boolean }[];
  sel: number;
  onSelect: (i: number) => void;
  hueOf: (id: string) => string | undefined;
}) {
  const [w, setW] = useState(0);
  const x = useSharedValue(0);
  const cell = w / 7;
  useEffect(() => {
    x.value = withTiming(sel * cell + (cell - 40) / 2, { duration: 550, easing: SPRING });
  }, [sel, cell, x]);
  const ind = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <Glass style={{ padding: 12 }}>
      <View style={{ flexDirection: 'row' }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {w > 0 && (
          <Animated.View pointerEvents="none" style={[styles.dayInd, ind]}>
            <Grad style={{ flex: 1, borderRadius: 16, boxShadow: '0 10px 26px -8px rgba(200,255,61,0.75)' }} />
          </Animated.View>
        )}
        {days.map((d, i) => {
          const active = i === sel;
          const done = d.sessions[0];
          const dot = done ? hueOf(done.workoutId) : d.plan ? white(0.25) : 'transparent';
          return (
            <Pressable
              key={i}
              onPress={() => onSelect(i)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${d.full} ${d.date.getDate()}`}
              style={styles.dayCell}>
              <Text style={[styles.dayLetter, { color: active ? '#fff' : white(0.4) }]}>{d.letter}</Text>
              <Animated.View
                style={[
                  styles.dayNum,
                  {
                    backgroundColor: !active && done ? white(0.07) : 'transparent',
                    transform: [{ scale: active ? 1.05 : 1 }],
                    transitionProperty: ['transform', 'backgroundColor'],
                    transitionDuration: 350,
                    transitionTimingFunction: EASE_CSS,
                  },
                ]}>
                <Text style={[styles.dayNumText, { color: active ? INK : done ? '#fff' : white(0.35) }]}>{d.date.getDate()}</Text>
              </Animated.View>
              <Animated.View
                style={{
                  width: 4,
                  height: 4,
                  borderRadius: 2,
                  backgroundColor: dot,
                  transform: [{ scale: active ? 1.8 : 1 }],
                  transitionProperty: 'transform',
                  transitionDuration: 350,
                  transitionTimingFunction: EASE_CSS,
                }}
              />
            </Pressable>
          );
        })}
      </View>
    </Glass>
  );
}

function DayStats({ sessions, onOpen }: { sessions: CompletedSession[]; onOpen: (id: string) => void }) {
  const totals = sessions.reduce(
    (a, s) => {
      const t = sessionTotals(s.logs);
      return { volume: a.volume + t.volume, sets: a.sets + t.sets, time: a.time + s.durationSec };
    },
    { volume: 0, sets: 0, time: 0 },
  );
  const items = [
    { l: 'Volume', v: fmtNum(Math.round(totals.volume)), u: 'kg' },
    { l: 'Durata', v: String(Math.round(totals.time / 60)), u: 'min' },
    { l: 'Serie', v: String(totals.sets), u: '' },
  ];
  return (
    <PressScale scaleTo={0.98} onPress={() => onOpen(sessions[0].id)} accessibilityLabel="Apri allenamento">
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {items.map((it, i) => (
          <Rise key={it.l} delay={i * 70} style={{ flex: 1 }}>
            <Glass style={{ padding: 14, gap: 4 }}>
              <Text style={styles.statLabel}>{it.l}</Text>
              <Text style={styles.statValue}>
                {it.v}
                <Text style={styles.statUnit}> {it.u}</Text>
              </Text>
            </Glass>
          </Rise>
        ))}
      </View>
      <Text style={styles.openHint}>Tocca per vedere o correggere l&apos;allenamento</Text>
    </PressScale>
  );
}

function WorkoutCard({
  workout: w,
  strong,
  delay,
  onStart,
  onEdit,
  onOpenExercise,
  lastKg,
}: {
  workout: Workout;
  lastKg: (e: Exercise) => number;
  strong: boolean;
  delay: number;
  onStart: () => void;
  onEdit: () => void;
  onOpenExercise: (id: string) => void;
}) {
  const sets = w.exercises.reduce((a, e) => a + e.sets, 0);
  return (
    <Rise delay={delay}>
      <Glass strong={strong} radius={28} style={{ padding: 16, overflow: 'hidden' }}>
        <Glow size={260} color={w.hue} opacity={0.45} style={{ top: -110, right: -80 }} />
        <View style={styles.cardTop}>
          <View style={{ gap: 4, flex: 1 }}>
            <Text style={[styles.tag, { color: w.hue, backgroundColor: alpha(w.hue, 0.1) }]}>{w.short}</Text>
            <Text style={[styles.h2, { marginTop: 4 }]}>{w.name}</Text>
            <Text style={styles.cardSub}>
              {w.exercises.length} esercizi · {sets} serie · ~{estimateMinutes(w)} min
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <PressScale onPress={onEdit} accessibilityLabel={`Modifica ${w.name}`}>
              <View style={styles.editBtn}>
                <Icon name="edit" size={16} color={white(0.7)} />
              </View>
            </PressScale>
            <PressScale onPress={onStart} accessibilityLabel={`Inizia ${w.name}`} disabled={!w.exercises.length}>
              <Grad colors={[w.hue, MINT]} style={[styles.playBtn, { boxShadow: `0 10px 24px -10px ${w.hue}` }]}>
                <Icon name="play" size={26} color={INK} />
              </Grad>
            </PressScale>
          </View>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginTop: 16, marginHorizontal: -4 }}
          contentContainerStyle={{ gap: 8, paddingHorizontal: 4 }}>
          {w.exercises.map((e) => (
            <PressScale key={e.id} onPress={() => onOpenExercise(e.id)}>
              <View style={styles.exChip}>
                <View style={[styles.exChipIcon, { backgroundColor: alpha(w.hue, 0.12) }]}>
                  <Icon name="dumbbell" size={15} color={w.hue} />
                </View>
                <View>
                  <Text style={styles.exChipName} numberOfLines={1}>
                    {e.name}
                  </Text>
                  <Text style={styles.exChipSub}>
                    {fmtNum(lastKg(e))} kg · {e.sets}×{e.reps}
                  </Text>
                </View>
              </View>
            </PressScale>
          ))}
        </ScrollView>
      </Glass>
    </Rise>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  date: { fontFamily: F.medium, fontSize: 12, color: white(0.6) },
  hello: { fontFamily: F.display, fontSize: 20, color: '#fff' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6 },
  pillText: { fontFamily: F.semibold, fontSize: 12, color: white(0.85) },
  dayInd: { position: 'absolute', top: 22, left: 0, width: 40, height: 40 },
  dayCell: { flex: 1, alignItems: 'center', gap: 6 },
  dayLetter: { fontFamily: F.semibold, fontSize: 11 },
  dayNum: { width: 40, height: 40, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  dayNumText: { fontFamily: F.num, fontSize: 13 },
  dayRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4 },
  dayLabel: { fontFamily: F.regular, fontSize: 13, color: white(0.65) },
  dayStatus: { fontFamily: F.semibold, fontSize: 12 },
  startCard: { padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  startIcon: { width: 44, height: 44, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  startTitle: { fontFamily: F.semibold, fontSize: 14, color: '#fff' },
  startSub: { fontFamily: F.regular, fontSize: 12, color: white(0.6) },
  statLabel: { fontFamily: F.bold, fontSize: 10, letterSpacing: 1.8, textTransform: 'uppercase', color: white(0.4) },
  statValue: { fontFamily: F.num, fontSize: 22, color: '#fff' },
  statUnit: { fontFamily: F.semibold, fontSize: 11, color: white(0.45) },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 4 },
  h2: { fontFamily: F.display, fontSize: 22, color: '#fff' },
  small: { fontFamily: F.regular, fontSize: 12, color: white(0.55) },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  tag: {
    alignSelf: 'flex-start',
    fontFamily: F.extrabold,
    fontSize: 10,
    letterSpacing: 2.5,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
  cardSub: { fontFamily: F.regular, fontSize: 12, color: white(0.5) },
  editBtn: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: white(0.06) },
  playBtn: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  exChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 6,
    paddingRight: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: white(0.05),
  },
  exChipIcon: { width: 28, height: 28, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  exChipName: { fontFamily: F.semibold, fontSize: 11, color: white(0.9) },
  newCard: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  newText: { fontFamily: F.semibold, fontSize: 14, color: white(0.7) },
  weeklyIcon: { width: 44, height: 44, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  openHint: { fontFamily: F.regular, fontSize: 11, color: white(0.45), textAlign: 'center', marginTop: 8 },
  exChipSub: { fontFamily: F.numMedium, fontSize: 10, color: white(0.45) },
});
