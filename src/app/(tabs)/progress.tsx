import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Chart } from '@/components/Chart';
import { Glass } from '@/components/Glass';
import { Glow } from '@/components/Glow';
import { Icon } from '@/components/Icon';
import type { IconName } from '@/components/Icon';
import { Pop, PressScale, Rise, Swap } from '@/components/Motion';
import { setNavDir } from '@/components/nav';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { F, INK, LIME, white } from '@/components/theme';
import { Chip, Grad, IconButton } from '@/components/ui';
import { fmtNum, fmtShortDate } from '@/lib/format';
import { exerciseHistory, muscleSets, prsThisMonth, startOfWeek } from '@/lib/session';
import { useStore } from '@/lib/store';
import type { Exercise, Workout } from '@/lib/types';

type Metric = 'kg' | 'e1rm' | 'reps' | 'volume' | 'timeMin';
const METRICS: { id: Metric; label: string; unit: string }[] = [
  { id: 'kg', label: 'Carico', unit: 'kg' },
  { id: 'e1rm', label: 'Massim.', unit: 'kg' },
  { id: 'reps', label: 'Rep', unit: 'rep' },
  { id: 'volume', label: 'Volume', unit: 'kg' },
  { id: 'timeMin', label: 'Tempo', unit: 'min' },
];
type Range = '10' | '90' | 'all';
const RANGES: { id: Range; label: string; sub: string }[] = [
  { id: '10', label: 'Ultime 10', sub: 'Ultime 10 sessioni' },
  { id: '90', label: '3 mesi', sub: 'Ultimi 3 mesi' },
  { id: 'all', label: 'Tutto', sub: 'Da sempre' },
];
const DAY = 86_400_000;

const BODY_PARTS: { id: string; label: string; re: RegExp }[] = [
  { id: 'petto', label: 'Petto', re: /petto|pettoral/i },
  { id: 'schiena', label: 'Schiena', re: /schiena|dorsal|trapez|lombar/i },
  { id: 'tricipiti', label: 'Tricipiti', re: /tricip/i },
  { id: 'bicipiti', label: 'Bicipiti', re: /bicip|avambracc/i },
  { id: 'gambe', label: 'Gambe', re: /quadric|femoral|glute|polpacc|gamb/i },
  { id: 'spalle', label: 'Spalle', re: /spall|deltoid/i },
];

type GroupItem = { ex: Exercise; workout: Workout };

/** Petto, Schiena, Tricipiti, Bicipiti, Gambe… from each exercise's main muscle. */
function groupByMuscle(workouts: Workout[]) {
  const out = BODY_PARTS.map((b) => ({ id: b.id, label: b.label, items: [] as GroupItem[] }));
  const other = { id: 'altro', label: 'Altro', items: [] as GroupItem[] };
  for (const w of workouts)
    for (const ex of w.exercises) {
      const i = BODY_PARTS.findIndex((b) => b.re.test(ex.muscles[0] ?? ''));
      (i >= 0 ? out[i] : other).items.push({ ex, workout: w });
    }
  return [...out, other].filter((g) => g.items.length);
}

export default function Progress() {
  const { data } = useStore();
  // exercises grouped by body part (primary muscle), not by workout
  const groups = useMemo(() => groupByMuscle(data.workouts), [data.workouts]);
  const [group, setGroup] = useState(groups[0]?.id);
  const current = groups.find((g) => g.id === group) ?? groups[0];
  const [exId, setExId] = useState(current?.items[0]?.ex.id);
  const item = current?.items.find((x) => x.ex.id === exId) ?? current?.items[0];
  const ex = item?.ex;
  const workout = item?.workout;
  const [metric, setMetric] = useState<Metric>('kg');
  const [range, setRange] = useState<Range>('10');
  const hist = useMemo(() => {
    if (!ex) return [];
    const all = exerciseHistory(data.history, ex.id);
    if (range === '10') return all.slice(-10);
    if (range === '90') return all.filter((p) => p.date >= Date.now() - 90 * DAY);
    return all;
  }, [data.history, ex, range]);
  const prs = prsThisMonth(data, Date.now());
  const weekFrom = startOfWeek(Date.now()).getTime();
  const muscles = useMemo(() => muscleSets(data, weekFrom, weekFrom + 7 * DAY), [data, weekFrom]);
  const maxSets = Math.max(20, ...muscles.map((m) => m.sets));

  if (!workout || !ex || !current) {
    return (
      <Screen>
        <Text style={styles.h1}>Progressi</Text>
      </Screen>
    );
  }

  const values = hist.map((p) => p[metric]);
  const first = values[0] ?? 0;
  const last = values[values.length - 1] ?? 0;
  const delta = last - first;
  const pct = first ? Math.round((delta / first) * 100) : 0;
  const good = metric === 'timeMin' ? delta <= 0 : delta >= 0;
  const unit = METRICS.find((m) => m.id === metric)!.unit;
  const avg = (k: keyof (typeof hist)[number]) => (hist.length ? Math.round(hist.reduce((a, p) => a + p[k], 0) / hist.length) : 0);

  const tiles: { l: string; v: string; u: string; i: IconName }[] = [
    { l: 'Record carico', v: hist.length ? fmtNum(Math.max(...hist.map((p) => p.kg))) : '–', u: 'kg', i: 'trophy' },
    { l: 'Massimale stimato', v: hist.length ? fmtNum(Math.max(...hist.map((p) => p.e1rm))) : '–', u: 'kg', i: 'flame' },
    { l: 'Max rep', v: hist.length ? String(Math.max(...hist.map((p) => p.reps))) : '–', u: 'rep', i: 'up' },
    { l: 'Volume medio', v: hist.length ? fmtNum(avg('volume')) : '–', u: 'kg', i: 'chart' },
  ];

  return (
    <Screen gap={16}>
      <View style={styles.header}>
        <View>
          <Text style={styles.sub}>{RANGES.find((r) => r.id === range)!.sub}</Text>
          <Text style={styles.h1}>Progressi</Text>
        </View>
        <View style={{ marginLeft: 'auto', marginRight: 8 }}>
          <IconButton icon="list" label="Storico allenamenti" onPress={() => router.push('/history')} />
        </View>
        <Glass radius={16} style={styles.prBox}>
          <Icon name="trophy" size={16} color={LIME} />
          <Text style={styles.prText}>
            <Text style={{ fontFamily: F.num, color: '#fff' }}>{prs}</Text> PR questo mese
          </Text>
        </Glass>
      </View>

      <Glass radius={24} style={{ padding: 16, gap: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Text style={styles.cardTitle}>Serie per muscolo</Text>
          <Text style={styles.sub}>questa settimana</Text>
        </View>
        {muscles.length ? (
          muscles.map((m) => (
            <View key={m.name} style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={styles.mName}>{m.name}</Text>
                <Text style={styles.mVal}>{fmtNum(m.sets)}</Text>
              </View>
              <View style={styles.mTrack}>
                <View style={[styles.mZone, { left: `${(10 / maxSets) * 100}%`, width: `${(10 / maxSets) * 100}%` }]} />
                <Grad style={{ height: '100%', width: `${Math.min(100, (m.sets / maxSets) * 100)}%`, borderRadius: 4 }} />
              </View>
            </View>
          ))
        ) : (
          <Text style={styles.emptyText}>Nessuna serie ancora questa settimana.</Text>
        )}
        <Text style={styles.mHint}>
          La fascia chiara indica 10-20 serie a settimana, la zona utile per crescere. I muscoli secondari contano mezza serie.
        </Text>
      </Glass>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -20 }}
        contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
        {groups.map((g) => (
          <Chip
            key={g.id}
            active={g.id === current.id}
            onPress={() => {
              setGroup(g.id);
              setExId(g.items[0]?.ex.id);
            }}>
            {g.label}
          </Chip>
        ))}
      </ScrollView>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -20 }}
        contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
        {current.items.map(({ ex: e }) =>
          e.id === ex.id ? (
            <Glass key={e.id} strong radius={16} style={styles.exTab}>
              <Text style={[styles.exTabText, { color: '#fff' }]}>{e.name}</Text>
            </Glass>
          ) : (
            <PressScale key={e.id} onPress={() => setExId(e.id)} style={styles.exTab}>
              <Text style={styles.exTabText}>{e.name}</Text>
            </PressScale>
          ),
        )}
      </ScrollView>

      <Swap key={ex.id}>
        <Glass strong radius={30} style={{ padding: 16, gap: 12, overflow: 'hidden' }}>
          <Glow size={300} color={workout.hue} opacity={0.32} style={{ top: -120, right: -100 }} />
          <View style={styles.cardTop}>
            <View>
              <PressScale
                onPress={() => {
                  setNavDir('up');
                  router.push({ pathname: '/exercise/[id]', params: { id: ex.id } });
                }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Text style={styles.exTitle}>{ex.name}</Text>
                  <Icon name="chevron" size={16} color={white(0.4)} />
                </View>
              </PressScale>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 4 }}>
                <Pop key={`${ex.id}-${metric}-${last}`}>
                  <Text style={styles.big}>{hist.length ? fmtNum(last) : '–'}</Text>
                </Pop>
                <Text style={styles.unit}>{unit}</Text>
              </View>
            </View>
            {hist.length > 1 &&
              (good ? (
                <Grad style={styles.delta}>
                  <Text style={[styles.deltaText, { color: INK }]}>
                    {delta > 0 ? '+' : ''}
                    {pct}%
                  </Text>
                </Grad>
              ) : (
                <View style={[styles.delta, { backgroundColor: 'rgba(255,90,90,0.25)' }]}>
                  <Text style={[styles.deltaText, { color: '#fff' }]}>
                    {delta > 0 ? '+' : ''}
                    {pct}%
                  </Text>
                </View>
              ))}
          </View>
          <Segmented options={METRICS} value={metric} onChange={setMetric} />
          <Segmented options={RANGES} value={range} onChange={setRange} />
          {hist.length ? (
            <Chart key={metric} values={values} labels={hist.map((p) => fmtShortDate(p.date))} hue={workout.hue} />
          ) : (
            <View style={styles.empty}>
              <Icon name="chart" size={28} color={white(0.3)} />
              <Text style={styles.emptyText}>
                Ancora nessuna sessione per questo esercizio. Completa un allenamento e il grafico si disegnerà qui.
              </Text>
            </View>
          )}
        </Glass>
      </Swap>

      <View style={styles.grid}>
        {tiles.map((t, i) => (
          <Rise key={`${ex.id}-${t.l}`} delay={i * 70} style={styles.tileWrap}>
            <Glass style={{ padding: 14, gap: 8 }}>
              <View style={styles.tileIcon}>
                <Icon name={t.i} size={16} color={LIME} />
              </View>
              <Text style={styles.label}>{t.l}</Text>
              <Text style={styles.tileValue}>
                {t.v}
                <Text style={styles.unitSmall}> {t.u}</Text>
              </Text>
            </Glass>
          </Rise>
        ))}
      </View>

      {hist.length > 0 && (
        <Glass radius={28} style={{ padding: 16 }}>
          <Text style={[styles.label, { fontSize: 12, marginBottom: 8, color: white(0.45) }]}>Storico</Text>
          {[...hist]
            .reverse()
            .slice(0, 5)
            .map((p, i) => (
              <Rise key={`${ex.id}-${p.date}`} delay={i * 60} style={styles.histRow}>
                <Text style={[styles.histText, { color: white(0.5), width: 64 }]}>{fmtShortDate(p.date)}</Text>
                <Text style={[styles.histText, { color: '#fff' }]}>{fmtNum(p.kg)} kg</Text>
                <Text style={[styles.histText, { color: white(0.7) }]}>{p.reps} rep</Text>
                <Text style={[styles.histText, { color: white(0.45) }]}>{p.timeMin} min</Text>
              </Rise>
            ))}
        </Glass>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  sub: { fontFamily: F.regular, fontSize: 12, color: white(0.6) },
  h1: { fontFamily: F.display, fontSize: 28, color: '#fff' },
  prBox: { paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  prText: { fontFamily: F.regular, fontSize: 12, color: white(0.8) },
  exTab: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16 },
  exTabText: { fontFamily: F.semibold, fontSize: 12, color: white(0.6) },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  exTitle: { fontFamily: F.display, fontSize: 19, color: '#fff' },
  big: { fontFamily: F.num, fontSize: 40, lineHeight: 44, color: '#fff' },
  unit: { fontFamily: F.semibold, fontSize: 12, color: white(0.45) },
  unitSmall: { fontFamily: F.semibold, fontSize: 11, color: white(0.45) },
  delta: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  deltaText: { fontFamily: F.num, fontSize: 12 },
  empty: { alignItems: 'center', gap: 10, paddingVertical: 28, paddingHorizontal: 16 },
  emptyText: { fontFamily: F.regular, fontSize: 12, color: white(0.5), textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tileWrap: { width: '47%', flexGrow: 1 },
  tileIcon: { width: 32, height: 32, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: white(0.06) },
  label: { fontFamily: F.bold, fontSize: 10, letterSpacing: 1.5, textTransform: 'uppercase', color: white(0.55) },
  tileValue: { fontFamily: F.num, fontSize: 24, color: '#fff' },
  histRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 },
  histText: { fontFamily: F.numMedium, fontSize: 13 },
  cardTitle: { fontFamily: F.display, fontSize: 17, color: '#fff' },
  mName: { fontFamily: F.semibold, fontSize: 13, color: white(0.85) },
  mVal: { fontFamily: F.num, fontSize: 13, color: '#fff' },
  mTrack: { height: 8, borderRadius: 4, backgroundColor: white(0.07), overflow: 'hidden' },
  mZone: { position: 'absolute', top: 0, bottom: 0, backgroundColor: white(0.1) },
  mHint: { fontFamily: F.regular, fontSize: 11, color: white(0.5), lineHeight: 16 },
});
