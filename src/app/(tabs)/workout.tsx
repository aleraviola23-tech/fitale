import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated from 'react-native-reanimated';

import { Celebration } from '@/components/Celebration';
import { ExerciseVisual } from '@/components/ExerciseVisual';
import { Glass } from '@/components/Glass';
import { Icon } from '@/components/Icon';
import { FadeInUp, Pop, PressScale, Swap, ViewIn } from '@/components/Motion';
import { setNavDir } from '@/components/nav';
import { Screen } from '@/components/Screen';
import { LoadStepper, PlatesRow } from '@/components/LoadStepper';
import { bigFirstOf, planSequence, rigOf } from '@/lib/plates';
import { Stepper } from '@/components/Stepper';
import { Toast } from '@/components/Toast';
import type { ToastData } from '@/components/Toast';
import { alpha, EASE_CSS, F, GRAD, INK, LIME, white } from '@/components/theme';
import { DangerButton, Grad, IconButton } from '@/components/ui';
import { fmtClock, fmtNum, fmtRest, fmtShortDate } from '@/lib/format';
import {
  adjustRest,
  completeSet,
  elapsedSec,
  finishSession,
  insertSet,
  lastSessionFor,
  nextTimeFor,
  planFor,
  previousFor,
  remainingSets,
  removeSet,
  restRemaining,
  selectExercise,
  sessionTotals,
  startSession,
  togglePause,
  updateSet,
} from '@/lib/session';
import { useScreenAwake } from '@/lib/keepAwake';
import { planForDay } from '@/lib/schedule';
import { prepareAlerts } from '@/lib/restAlert';
import { useNow, useStore } from '@/lib/store';
import { useUI } from '@/lib/ui-state';
import type { ActiveSession, AppData, Exercise, Feel, SetLog } from '@/lib/types';

const haptic = () => {
  if (Platform.OS === 'web') return;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
};
const notify = () => {
  if (Platform.OS === 'web') return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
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
  const today = planForDay(data, Date.now(), Date.now());
  const todayId = today.kind === 'workout' ? today.workoutId : undefined;
  const list = data.workouts.filter((w) => w.exercises.length).sort((a, b) => Number(b.id === todayId) - Number(a.id === todayId));
  return (
    <Screen top={40}>
      <FadeInUp style={{ alignItems: 'center', gap: 16 }}>
        <Glass strong radius={28} style={styles.emptyIcon}>
          <Icon name="dumbbell" size={34} color={LIME} />
        </Glass>
        <Text style={styles.emptyTitle}>Nessun allenamento attivo</Text>
        <Text style={styles.emptyText}>Scegli una scheda e parti: timer, carichi e ripetizioni vengono registrati in automatico.</Text>
        <View style={{ alignSelf: 'stretch', gap: 8, marginTop: 8 }}>
          {list.map((w) => (
            <PressScale key={w.id} scaleTo={0.98} onPress={() => update((d) => ({ ...d, active: startSession(w, d.history, Date.now()) }))}>
              <Glass radius={16} style={styles.emptyRow}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: w.hue }} />
                  <Text style={{ fontFamily: F.semibold, color: '#fff', fontSize: 15 }}>{w.name}</Text>
                  {w.id === todayId && <Text style={styles.todayTag}>OGGI</Text>}
                </View>
                <Icon name="play" size={22} color={white(0.7)} />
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
  const insets = useSafeAreaInsets();
  useScreenAwake(data.keepAwake !== false);
  const w = data.workouts.find((x) => x.id === s.workoutId)!;
  const exIndex = Math.min(s.exIndex, w.exercises.length - 1);
  const ex = w.exercises[exIndex];
  const done = s.logs[ex.id] ?? [];
  const prev = previousFor(data.history, ex);
  const plan = planFor(data.history, ex);
  const lastTime = lastSessionFor(data.history, ex.id);
  const totalSets = w.exercises.reduce((a, e) => a + e.sets, 0);
  const totals = sessionTotals(s.logs);
  const left = remainingSets(s, w);
  const exDone = done.length >= ex.sets;
  const remaining = restRemaining(s, now);
  const resting = !!s.rest && remaining > 0;
  const [burst, setBurst] = useState(0);
  const [editRest, setEditRest] = useState(false);
  const [editIdx, setEditIdx] = useState<number | null>(null);
  const [draft, setDraft] = useState<SetLog>({ kg: 0, reps: 0 });
  const [lastDone, setLastDone] = useState<{ exId: string; index: number } | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [toast, setToast] = useState<ToastData | null>(null);
  const hideToast = useCallback(() => setToast(null), []);
  const { showSummary } = useUI();

  const editing = editIdx != null && editIdx < done.length;
  const cur: SetLog = editing ? draft : { kg: s.kg, reps: s.reps };
  const ref = editing ? prev[editIdx!] : prev[Math.min(done.length, prev.length - 1)];
  const diff = Math.round((cur.kg - (ref?.kg ?? ex.startKg)) * 10) / 10;
  // plates set by set, each one starting from what's already on the bar
  const upto = editing ? done.slice(0, editIdx!) : done;
  const plans = planSequence(rigOf(ex), [...upto.map((x) => x.kg), cur.kg], bigFirstOf(ex));
  const platePlan = plans[plans.length - 1] ?? null;
  const onBar = upto.length ? (plans[plans.length - 2]?.stack ?? null) : null;
  const diffText = diff === 0 ? "come l'ultima volta" : `${diff > 0 ? '+' : ''}${fmtNum(diff)} kg vs ultima`;

  // close the set editor when the exercise changes
  useEffect(() => {
    setEditIdx(null);
    setNoteOpen(false);
  }, [ex.id]);

  // celebrate a new record
  const prAt = s.pr?.at;
  useEffect(() => {
    if (prAt && Date.now() - prAt < 3000) notify();
  }, [prAt]);
  // load went up vs last time: big celebration
  const bumpAt = s.bump?.at;
  const [party, setParty] = useState<number | null>(null);
  useEffect(() => {
    if (bumpAt && Date.now() - bumpAt < 3000) {
      setParty(bumpAt);
      notify();
    }
  }, [bumpAt]);
  const endParty = useCallback(() => setParty(null), []);
  const partyEx = party && s.bump ? w.exercises.find((e) => e.id === s.bump!.exerciseId) : undefined;

  const prShown = s.pr && now - s.pr.at < 7000 ? s.pr : null;
  const prEx = prShown ? w.exercises.find((e) => e.id === prShown.exerciseId) : undefined;

  const patchExercise = (patch: Partial<Exercise>) =>
    update((d) => ({
      ...d,
      workouts: d.workouts.map((x) =>
        x.id !== w.id ? x : { ...x, exercises: x.exercises.map((e) => (e.id === ex.id ? { ...e, ...patch } : e)) },
      ),
    }));
  const setRestSec = (v: number) => patchExercise({ restSec: Math.max(15, Math.min(600, v)) });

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

  const complete = () => {
    if (editing) {
      set((a) => updateSet(a, ex.id, editIdx!, { kg: draft.kg, reps: draft.reps }));
      setEditIdx(null);
      return;
    }
    setBurst((b) => b + 1);
    haptic();
    prepareAlerts();
    setLastDone({ exId: ex.id, index: done.length });
    set((a) => completeSet(a, w, data.history, Date.now()));
  };

  const removeAt = (i: number) => {
    const removed = done[i];
    set((a) => removeSet(a, ex.id, i));
    if (editIdx === i) setEditIdx(null);
    setToast({
      id: Date.now(),
      text: `Serie ${i + 1} eliminata`,
      action: { label: 'Annulla', onPress: () => set((a) => insertSet(a, ex.id, i, removed)) },
    });
  };

  const feelTarget = lastDone ? w.exercises.find((e) => e.id === lastDone.exId) : undefined;
  const feelSet = feelTarget ? s.logs[feelTarget.id]?.[lastDone!.index] : undefined;

  // after the planned sets of an exercise: what to do next time, from reps + how it felt
  const feelDone = feelTarget ? (s.logs[feelTarget.id] ?? []) : [];
  const nextTime =
    feelTarget && feelDone.length >= feelTarget.sets && feelDone.some((x) => x.feel)
      ? nextTimeFor(data.history, feelTarget, feelDone)
      : null;
  const nextTopKg = feelDone.length ? Math.max(...feelDone.slice(0, feelTarget?.sets).map((x) => x.kg)) : 0;
  const nextText = !nextTime
    ? null
    : nextTime.reason === 'up'
      ? `Prossima volta: sali a ${fmtNum(nextTime.kg)} kg (+${fmtNum(Math.round((nextTime.kg - nextTopKg) * 10) / 10)})`
      : nextTime.reason === 'down'
        ? `Prossima volta: scendi a ${fmtNum(nextTime.kg)} kg`
        : `Prossima volta: tieni ${fmtNum(nextTime.kg)} kg e prova a fare +1 rep`;

  const feelBlock =
    feelTarget && feelSet ? (
      <View style={{ gap: 10 }}>
        <Text style={styles.feelQ}>
          Com&apos;è andata la serie {lastDone!.index + 1} di {feelTarget.name}?
        </Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {FEELS.map((f) => {
            const on = feelSet.feel === f.id;
            return (
              <PressScale
                key={f.id}
                outerStyle={{ flex: 1 }}
                accessibilityState={{ selected: on }}
                onPress={() => set((a) => updateSet(a, feelTarget.id, lastDone!.index, { feel: on ? undefined : f.id }))}>
                <View style={[styles.feel, { borderColor: alpha(f.color, on ? 1 : 0.35) }, on && { backgroundColor: f.color }]}>
                  <Text style={styles.feelEmoji}>{f.emoji}</Text>
                  <Text style={[styles.feelText, on && { color: INK }]}>{f.label}</Text>
                  <Text style={[styles.feelSub, on && { color: INK }]}>{f.sub}</Text>
                </View>
              </PressScale>
            );
          })}
        </View>
        {nextText ? (
          <View style={[styles.nextRow, nextTime?.reason === 'up' && { borderColor: alpha(LIME, 0.5) }]}>
            <Icon
              name={nextTime?.reason === 'up' ? 'up' : nextTime?.reason === 'down' ? 'down' : 'flame'}
              size={14}
              color={nextTime?.reason === 'up' ? LIME : white(0.75)}
            />
            <Text style={styles.nextText}>{nextText}. Poi decidi tu.</Text>
          </View>
        ) : null}
      </View>
    ) : null;

  const upBy = fmtNum(Math.round((plan.kg - Math.max(...prev.slice(0, ex.sets).map((x) => x.kg))) * 10) / 10);
  const planText =
    plan.reason === 'up'
      ? plan.why === 'easy'
        ? `Oggi +${upBy} kg: la volta scorsa le serie ti sono sembrate facili`
        : `Oggi +${upBy} kg: la volta scorsa hai chiuso tutte le serie in alto nel range`
      : plan.reason === 'down'
        ? `Scarico a ${fmtNum(plan.kg)} kg: due volte sotto il range, riparti più leggero`
        : plan.reason === 'same'
          ? plan.why === 'hard'
            ? `Stesso carico: la volta scorsa eri al limite, consolida prima di salire`
            : `Obiettivo: stesso carico, almeno +1 rep rispetto all'ultima volta`
          : `Prima volta: parti dal carico iniziale e trova il tuo peso`;

  return (
    <View style={{ flex: 1 }}>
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
                width: `${Math.min(100, Math.max((totals.sets / totalSets) * 100, 2))}%`,
                borderRadius: 4,
                overflow: 'hidden',
                transitionProperty: 'width',
                transitionDuration: 800,
                transitionTimingFunction: EASE_CSS,
              }}>
              <Grad colors={GRAD} style={{ flex: 1 }} />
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
                <Text style={[styles.exTabText, { color: active ? '#fff' : white(0.6) }]}>{e.name}</Text>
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

        {prShown && (
          <Pop key={prShown.at}>
            <Grad style={styles.prBanner}>
              <Icon name="trophy" size={20} color={INK} />
              <View style={{ flex: 1 }}>
                <Text style={styles.prTitle}>Nuovo record!</Text>
                <Text style={styles.prSub}>
                  {prEx?.name ?? ''} ·{' '}
                  {prShown.kind === 'kg'
                    ? `${fmtNum(prShown.value)} kg, mai così pesante`
                    : `massimale stimato ${fmtNum(prShown.value)} kg`}
                </Text>
              </View>
            </Grad>
          </Pop>
        )}

        <Swap key={ex.id}>
          <Glass radius={30} style={styles.exCard}>
            <View style={{ flexDirection: 'row', gap: 12 }}>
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
                      <Text style={[styles.badgeTxt, editRest && { color: LIME }]}>{fmtRest(ex.restSec)}</Text>
                      <Icon name="edit" size={11} color={editRest ? LIME : white(0.5)} />
                    </View>
                  </PressScale>
                  <PressScale
                    outerStyle={{ marginLeft: 'auto' }}
                    hitSlop={8}
                    onPress={() => {
                      setNavDir('up');
                      router.push({ pathname: '/exercise/[id]', params: { id: ex.id } });
                    }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Icon name="info" size={14} color={white(0.7)} />
                      <Text style={{ fontFamily: F.medium, fontSize: 12, color: white(0.7) }}>Tips</Text>
                    </View>
                  </PressScale>
                </View>
              </View>
            </View>
            {lastTime ? (
              <View style={styles.lastBox}>
                <Text style={styles.lastTitle}>
                  Lo scorso allenamento è andato così · <Text style={{ color: white(0.5) }}>{fmtLastDate(lastTime.date)}</Text>
                </Text>
                {lastTime.sets.map((x, i) => (
                  <View key={i} style={styles.lastRow}>
                    <Text style={styles.lastNum}>Serie {i + 1}</Text>
                    <Text style={styles.lastVal}>
                      {fmtNum(x.kg)} kg × {x.reps}
                    </Text>
                    <Text style={styles.lastFeel}>{FEELS.find((f) => f.id === x.feel)?.emoji ?? ''}</Text>
                  </View>
                ))}
              </View>
            ) : null}
            <View style={[styles.planRow, { borderColor: plan.reason === 'up' ? alpha(LIME, 0.35) : white(0.08) }]}>
              <Icon
                name={plan.reason === 'up' ? 'up' : plan.reason === 'down' ? 'down' : 'flame'}
                size={14}
                color={plan.reason === 'up' ? LIME : white(0.7)}
              />
              <Text style={styles.planText}>{planText}</Text>
            </View>
            {noteOpen ? (
              <TextInput
                autoFocus
                multiline
                defaultValue={ex.note ?? ''}
                placeholder="Es. sedile al buco 4, presa larga…"
                placeholderTextColor={white(0.35)}
                selectionColor={LIME}
                onEndEditing={(e) => {
                  patchExercise({ note: e.nativeEvent.text.trim() || undefined });
                  setNoteOpen(false);
                }}
                onBlur={() => setNoteOpen(false)}
                style={styles.noteInput}
              />
            ) : (
              <PressScale scaleTo={0.98} onPress={() => setNoteOpen(true)} accessibilityLabel="Modifica nota esercizio">
                <View style={styles.noteRow}>
                  <Icon name="edit" size={12} color={ex.note ? LIME : white(0.5)} />
                  <Text style={[styles.noteText, !ex.note && { color: white(0.5) }]} numberOfLines={2}>
                    {ex.note || 'Aggiungi una nota (regolazioni, presa…)'}
                  </Text>
                </View>
              </PressScale>
            )}
          </Glass>
        </Swap>

        {editRest && (
          <FadeInUp>
            <Glass radius={22} style={styles.restEdit}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={styles.kickerMuted}>Recupero tra le serie</Text>
                <PressScale onPress={() => setEditRest(false)} accessibilityLabel="Chiudi" hitSlop={10}>
                  <Icon name="x" size={16} color={white(0.6)} />
                </PressScale>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <PressScale style={styles.restBtn} outerStyle={{ width: 56 }} onPress={() => setRestSec(ex.restSec - 15)}>
                  <Text style={styles.restBtnText}>−15</Text>
                </PressScale>
                <Text style={[styles.restClock, { flex: 1, textAlign: 'center', fontSize: 30 }]}>{fmtRest(ex.restSec)}</Text>
                <PressScale style={styles.restBtn} outerStyle={{ width: 56 }} onPress={() => setRestSec(ex.restSec + 15)}>
                  <Text style={styles.restBtnText}>+15</Text>
                </PressScale>
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {[90, 120, 150, 180, 240].map((v) => (
                  <PressScale key={v} outerStyle={{ flex: 1 }} onPress={() => setRestSec(v)}>
                    <View style={[styles.preset, ex.restSec === v && { backgroundColor: LIME }]}>
                      <Text style={[styles.presetText, ex.restSec === v && { color: INK }]}>{fmtRest(v)}</Text>
                    </View>
                  </PressScale>
                ))}
              </View>
              <Text style={{ fontFamily: F.regular, fontSize: 12, color: white(0.5) }}>
                Vale da ora in poi per {ex.name}, anche nei prossimi allenamenti.
              </Text>
            </Glass>
          </FadeInUp>
        )}

        {resting && (
          <ViewIn dir="up">
            <Glass strong radius={26} style={styles.restCard}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View>
                  <Text style={styles.kickerMuted}>Recupero</Text>
                  <Text style={styles.restClock}>{fmtClock(remaining)}</Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <PressScale
                    style={styles.restMini}
                    onPress={() => set((a) => adjustRest(a, -15, Date.now()))}
                    accessibilityLabel="Togli 15 secondi">
                    <Text style={styles.restBtnText}>−15</Text>
                  </PressScale>
                  <PressScale
                    style={styles.restMini}
                    onPress={() => set((a) => adjustRest(a, 15, Date.now()))}
                    accessibilityLabel="Aggiungi 15 secondi">
                    <Text style={styles.restBtnText}>+15</Text>
                  </PressScale>
                  <PressScale onPress={() => set((a) => ({ ...a, rest: null }))} accessibilityLabel="Salta recupero">
                    <Grad style={[styles.restMini, { flexDirection: 'row', gap: 4, paddingHorizontal: 12 }]}>
                      <Icon name="skip" size={14} color={INK} />
                      <Text style={[styles.restBtnText, { color: INK, fontFamily: F.bold }]}>Salta</Text>
                    </Grad>
                  </PressScale>
                </View>
              </View>
              <View style={styles.restTrack}>
                <Animated.View
                  style={{
                    height: '100%',
                    width: `${Math.max(0, Math.min(100, (remaining / s.rest!.total) * 100))}%`,
                    transitionProperty: 'width',
                    transitionDuration: 1000,
                    transitionTimingFunction: 'linear',
                  }}>
                  <Grad colors={GRAD} style={{ flex: 1, borderRadius: 3 }} />
                </Animated.View>
              </View>
              {feelBlock}
            </Glass>
          </ViewIn>
        )}

        {!resting && feelTarget && feelSet && (!feelSet.feel || nextTime) && (
          <ViewIn dir="up">
            <Glass strong radius={26} style={styles.restCard}>
              {feelBlock}
            </Glass>
          </ViewIn>
        )}

        <View style={{ gap: 12 }}>
          {editing && (
            <Text style={[styles.kickerMuted, { color: LIME, textAlign: 'center' }]}>Stai correggendo la serie {editIdx! + 1}</Text>
          )}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <LoadStepper
              ex={ex}
              kg={cur.kg}
              stack={onBar}
              sub={diffText}
              onChange={(kg) => (editing ? setDraft((x) => ({ ...x, kg })) : set((a) => ({ ...a, kg })))}
            />
            <Stepper
              label="Ripetizioni"
              value={cur.reps}
              unit="rep"
              step={1}
              min={1}
              decimals={false}
              sub={ref ? `ultima volta ${ref.reps}` : `obiettivo ${ex.reps}`}
              onChange={(reps) => (editing ? setDraft((x) => ({ ...x, reps })) : set((a) => ({ ...a, reps })))}
            />
          </View>
          <PlatesRow ex={ex} kg={cur.kg} plan={platePlan} first={!upto.length} onRigChange={(plates) => patchExercise({ plates })} />
          {exDone && !editing ? (
            <PressScale onPress={complete}>
              <Glass radius={22} style={[styles.cta, { boxShadow: 'none' }]}>
                <Icon name="plus" color={white(0.85)} />
                <Text style={[styles.ctaText, { color: white(0.9) }]}>Aggiungi serie extra</Text>
              </Glass>
            </PressScale>
          ) : (
            <PressScale onPress={complete}>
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
                <Text style={styles.ctaText}>{editing ? `Salva serie ${editIdx! + 1}` : 'Aggiungi questa serie'}</Text>
              </Grad>
            </PressScale>
          )}
          {editing && (
            <PressScale onPress={() => setEditIdx(null)}>
              <Text style={styles.linkText}>Annulla modifica</Text>
            </PressScale>
          )}
        </View>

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
            const current = !editing && i === done.length;
            const isEdit = editing && i === editIdx;
            const p = prev[i];
            const color = log ? '#fff' : current ? white(0.8) : white(0.35);
            const feel = log?.feel ? FEELS.find((f) => f.id === log.feel) : undefined;
            const row = (
              <View
                style={[
                  styles.gridRow,
                  styles.setRow,
                  (current || isEdit) && { backgroundColor: white(0.06) },
                  isEdit && { boxShadow: `0 0 0 1px ${alpha(LIME, 0.6)}` },
                ]}>
                <View style={[styles.c0, { flexDirection: 'row', alignItems: 'center', gap: 3 }]}>
                  <Text style={[styles.td, { fontSize: 13, color: log ? LIME : color }]}>{i + 1}</Text>
                  {feel && <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: feel.color }} />}
                </View>
                <Text style={[styles.td, styles.c1, { fontSize: 13, color: white(0.5), fontFamily: F.numMedium }]}>
                  {p ? `${fmtNum(p.kg)}×${p.reps}` : '–'}
                </Text>
                <Text style={[styles.td, styles.c1, { color }]}>
                  {isEdit ? fmtNum(draft.kg) : log ? fmtNum(log.kg) : current ? fmtNum(s.kg) : '–'}
                </Text>
                <Text style={[styles.td, styles.c1, { color }]}>{isEdit ? draft.reps : log ? log.reps : current ? s.reps : '–'}</Text>
                <View style={styles.c4}>
                  {log && (
                    <PressScale accessibilityLabel={`Elimina serie ${i + 1}`} hitSlop={12} onPress={() => removeAt(i)}>
                      <Icon name="x" size={15} color={white(0.45)} />
                    </PressScale>
                  )}
                </View>
              </View>
            );
            return log ? (
              <PressScale
                key={`${i}-done`}
                scaleTo={0.98}
                accessibilityLabel={`Correggi serie ${i + 1}`}
                onPress={() => {
                  if (isEdit) return setEditIdx(null);
                  setDraft({ kg: log.kg, reps: log.reps });
                  setEditIdx(i);
                }}>
                {row}
              </PressScale>
            ) : (
              <View key={`${i}-todo`}>{row}</View>
            );
          })}
          {done.length > 0 && <Text style={styles.tableHint}>Tocca una serie per correggerla</Text>}
        </Glass>

        {confirmEnd ? (
          <FadeInUp>
            <Glass strong radius={22} style={{ padding: 16, gap: 12 }}>
              <Text style={styles.confirmTitle}>Mancano {left} serie</Text>
              <Text style={styles.confirmText}>Se termini ora, l&apos;allenamento viene salvato con le serie fatte finora.</Text>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <PressScale outerStyle={{ flex: 1 }} onPress={() => setConfirmEnd(false)}>
                  <Glass radius={16} style={styles.bottomBtn}>
                    <Text style={styles.bottomText}>Continua</Text>
                  </Glass>
                </PressScale>
                <PressScale outerStyle={{ flex: 1 }} onPress={finish}>
                  <Grad style={[styles.bottomBtn, { borderRadius: 16 }]}>
                    <Text style={[styles.bottomText, { color: INK, fontFamily: F.bold }]}>Termina e salva</Text>
                  </Grad>
                </PressScale>
              </View>
            </Glass>
          </FadeInUp>
        ) : left === 0 ? (
          <PressScale onPress={finish}>
            <Grad style={styles.cta}>
              <Icon name="trophy" color={INK} />
              <Text style={styles.ctaText}>Termina e salva</Text>
            </Grad>
          </PressScale>
        ) : (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {exIndex < w.exercises.length - 1 && (
              <PressScale outerStyle={{ flex: 1 }} onPress={() => set((a) => selectExercise(a, w, data.history, exIndex + 1))}>
                <Glass radius={16} style={styles.bottomBtn}>
                  <Text style={styles.bottomText}>Prossimo esercizio</Text>
                  <Icon name="chevron" size={16} color={white(0.85)} />
                </Glass>
              </PressScale>
            )}
            <PressScale outerStyle={{ flex: 1 }} onPress={() => setConfirmEnd(true)}>
              <View style={[styles.bottomBtn, { borderRadius: 16, borderWidth: 1, borderColor: white(0.15) }]}>
                <Text style={[styles.bottomText, { color: '#fff' }]}>Termina</Text>
              </View>
            </PressScale>
          </View>
        )}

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
      <View pointerEvents="box-none" style={[styles.toastWrap, { bottom: insets.bottom + 92 }]}>
        <View style={{ width: '100%', maxWidth: 440 }}>
          <Toast toast={toast} onDone={hideToast} />
        </View>
      </View>
      {party && s.bump && <Celebration key={party} name={partyEx?.name ?? ''} from={s.bump.from} to={s.bump.to} onDone={endParty} />}
    </View>
  );
}

/** "oggi", "ieri", "3 giorni fa · 16 dic". */
function fmtLastDate(t: number) {
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 86_400_000);
  if (days <= 0) return 'oggi';
  if (days === 1) return 'ieri';
  return `${days} giorni fa · ${fmtShortDate(t)}`;
}

const FEELS: { id: Feel; label: string; sub: string; color: string; emoji: string }[] = [
  { id: 'easy', label: 'Facile', sub: '3+ rep in canna', color: '#5CFFB0', emoji: '😌' },
  { id: 'ok', label: 'Giusta', sub: '1-2 in canna', color: '#C8FF3D', emoji: '💪' },
  { id: 'hard', label: 'Al limite', sub: 'cedimento', color: '#FF9A7A', emoji: '🥵' },
];

const styles = StyleSheet.create({
  emptyIcon: { width: 80, height: 80, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontFamily: F.display, fontSize: 24, color: '#fff', textAlign: 'center' },
  emptyText: { fontFamily: F.regular, fontSize: 13, color: white(0.5), textAlign: 'center', maxWidth: 260 },
  todayTag: { fontFamily: F.bold, fontSize: 10, letterSpacing: 1.5, color: LIME },
  emptyRow: { height: 56, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  kicker: { fontFamily: F.bold, fontSize: 10, letterSpacing: 2.5, textTransform: 'uppercase' },
  kickerMuted: { fontFamily: F.bold, fontSize: 11, letterSpacing: 2.5, textTransform: 'uppercase', color: white(0.6) },
  clock: { fontFamily: F.num, fontSize: 22, color: '#fff' },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between' },
  progressText: { fontFamily: F.medium, fontSize: 12, color: white(0.6) },
  progressStrong: { fontFamily: F.num, color: '#fff' },
  track: { height: 6, borderRadius: 3, backgroundColor: white(0.07), overflow: 'hidden' },
  exTab: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8 },
  exCheck: { width: 16, height: 16, borderRadius: 8, backgroundColor: LIME, alignItems: 'center', justifyContent: 'center' },
  exCount: { fontFamily: F.numMedium, fontSize: 11, color: white(0.55) },
  exTabText: { fontFamily: F.semibold, fontSize: 12 },
  exCard: { padding: 12, gap: 10 },
  planRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  planText: { flex: 1, fontFamily: F.medium, fontSize: 12, color: white(0.8) },
  lastBox: { gap: 4, padding: 12, borderRadius: 16, backgroundColor: white(0.05), borderWidth: 1, borderColor: white(0.08) },
  lastTitle: { fontFamily: F.semibold, fontSize: 12, color: '#fff', marginBottom: 2 },
  lastRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  lastNum: { width: 56, fontFamily: F.medium, fontSize: 12, color: white(0.55) },
  lastVal: { flex: 1, fontFamily: F.numMedium, fontSize: 15, color: '#fff' },
  lastFeel: { fontSize: 14, width: 20, textAlign: 'center' },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 4 },
  noteText: { flex: 1, fontFamily: F.regular, fontSize: 12, color: white(0.85) },
  noteInput: {
    fontFamily: F.regular,
    fontSize: 13,
    color: '#fff',
    backgroundColor: white(0.06),
    borderRadius: 12,
    padding: 10,
    minHeight: 44,
  },
  prBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 20,
    boxShadow: '0 16px 36px -14px rgba(200,255,61,0.75)',
  },
  prTitle: { fontFamily: F.extrabold, fontSize: 15, color: INK },
  prSub: { fontFamily: F.medium, fontSize: 12, color: INK },
  restTrack: { height: 6, borderRadius: 3, backgroundColor: white(0.08), overflow: 'hidden' },
  restMini: { height: 40, minWidth: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: white(0.07) },
  feelQ: { fontFamily: F.semibold, fontSize: 15, color: '#fff' },
  feel: { borderRadius: 16, paddingVertical: 12, gap: 2, alignItems: 'center', backgroundColor: white(0.06), borderWidth: 1 },
  feelEmoji: { fontSize: 22 },
  feelText: { fontFamily: F.bold, fontSize: 15, color: '#fff' },
  feelSub: { fontFamily: F.regular, fontSize: 11, color: white(0.6) },
  nextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: white(0.1),
    backgroundColor: white(0.04),
  },
  nextText: { flex: 1, fontFamily: F.semibold, fontSize: 13, color: '#fff' },
  linkText: { fontFamily: F.semibold, fontSize: 13, color: white(0.7), textAlign: 'center', paddingVertical: 4 },
  tableHint: { fontFamily: F.regular, fontSize: 11, color: white(0.45), textAlign: 'center', marginTop: 8 },
  confirmTitle: { fontFamily: F.display, fontSize: 18, color: '#fff' },
  confirmText: { fontFamily: F.regular, fontSize: 13, color: white(0.65) },
  toastWrap: { position: 'absolute', left: 20, right: 20, alignItems: 'center', zIndex: 25 },
  exName: { fontFamily: F.display, fontSize: 20, color: '#fff' },
  exEquip: { fontFamily: F.regular, fontSize: 12, color: white(0.6) },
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
  restCard: { padding: 16, gap: 12 },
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
  th: { fontFamily: F.bold, fontSize: 11, letterSpacing: 1.8, textTransform: 'uppercase', color: white(0.5) },
  td: { fontFamily: F.num, fontSize: 16 },
  c0: { width: 36 },
  c1: { flex: 1 },
  c4: { width: 24, alignItems: 'flex-end' },
  bottomBtn: { height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  bottomText: { fontFamily: F.semibold, fontSize: 14, color: white(0.85) },
});
