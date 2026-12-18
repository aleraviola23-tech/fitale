import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Glass } from '@/components/Glass';
import { Icon } from '@/components/Icon';
import { FadeInUp, PressScale } from '@/components/Motion';
import { setNavDir } from '@/components/nav';
import { Screen } from '@/components/Screen';
import { F, INK, LIME, white } from '@/components/theme';
import { Chip, IconButton, PrimaryButton } from '@/components/ui';
import { fmtLongDate, fmtNum } from '@/lib/format';
import { sessionPRs, sessionTotals } from '@/lib/session';
import { useStore } from '@/lib/store';

const MONTHS = [
  'Gennaio',
  'Febbraio',
  'Marzo',
  'Aprile',
  'Maggio',
  'Giugno',
  'Luglio',
  'Agosto',
  'Settembre',
  'Ottobre',
  'Novembre',
  'Dicembre',
];
const DAY = 86_400_000;

export default function History() {
  const { data, update } = useStore();
  const [adding, setAdding] = useState(false);
  const workouts = data.workouts.filter((w) => w.exercises.length);
  const [wid, setWid] = useState(workouts[0]?.id);
  const [daysAgo, setDaysAgo] = useState(1);

  const back = () => {
    setNavDir('l');
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };
  const open = (id: string) => router.push({ pathname: '/history/[id]', params: { id } });

  const sorted = [...data.history].sort((a, b) => b.date - a.date);
  const groups: { title: string; items: typeof sorted }[] = [];
  for (const h of sorted) {
    const d = new Date(h.date);
    const title = `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
    if (groups[groups.length - 1]?.title !== title) groups.push({ title, items: [] });
    groups[groups.length - 1].items.push(h);
  }

  const addPast = () => {
    const w = data.workouts.find((x) => x.id === wid);
    if (!w) return;
    const d = new Date(Date.now() - daysAgo * DAY);
    d.setHours(18, 0, 0, 0);
    const id = `${Date.now()}`;
    update((x) => ({
      ...x,
      history: [...x.history, { id, workoutId: w.id, workoutName: w.name, date: d.getTime(), durationSec: 3600, logs: {} }].sort(
        (a, b) => a.date - b.date,
      ),
    }));
    setAdding(false);
    open(id);
  };

  const pastDate = new Date(Date.now() - daysAgo * DAY);

  return (
    <Screen gap={16} top={20}>
      <View style={styles.header}>
        <IconButton icon="back" label="Indietro" onPress={back} />
        <Text style={styles.h1}>Storico</Text>
        <View style={{ width: 40 }} />
      </View>

      {adding ? (
        <FadeInUp>
          <Glass strong radius={24} style={{ padding: 16, gap: 14 }}>
            <Text style={styles.kicker}>Allenamento dimenticato</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {workouts.map((w) => (
                <Chip key={w.id} active={w.id === wid} onPress={() => setWid(w.id)}>
                  {w.name}
                </Chip>
              ))}
            </View>
            <View style={styles.dateRow}>
              <PressScale style={styles.dateBtn} onPress={() => setDaysAgo((n) => n + 1)} accessibilityLabel="Giorno prima">
                <Icon name="back" size={18} color={white(0.85)} />
              </PressScale>
              <View style={{ alignItems: 'center', flex: 1 }}>
                <Text style={styles.dateText}>{fmtLongDate(pastDate)}</Text>
                <Text style={styles.dateSub}>{daysAgo === 0 ? 'oggi' : daysAgo === 1 ? 'ieri' : `${daysAgo} giorni fa`}</Text>
              </View>
              <PressScale
                style={[styles.dateBtn, daysAgo === 0 && { opacity: 0.3 }]}
                disabled={daysAgo === 0}
                onPress={() => setDaysAgo((n) => Math.max(0, n - 1))}
                accessibilityLabel="Giorno dopo">
                <Icon name="chevron" size={18} color={white(0.85)} />
              </PressScale>
            </View>
            <PrimaryButton icon="plus" onPress={addPast}>
              Crea e aggiungi le serie
            </PrimaryButton>
            <PressScale onPress={() => setAdding(false)}>
              <Text style={styles.link}>Annulla</Text>
            </PressScale>
          </Glass>
        </FadeInUp>
      ) : (
        <PressScale onPress={() => setAdding(true)} scaleTo={0.98}>
          <Glass style={styles.addCard}>
            <Icon name="plus" size={18} color={LIME} />
            <Text style={styles.addText}>Registra un allenamento passato</Text>
          </Glass>
        </PressScale>
      )}

      {!sorted.length && <Text style={styles.empty}>Ancora nessun allenamento salvato. Finisci il primo e lo trovi qui.</Text>}

      {groups.map((g) => (
        <View key={g.title} style={{ gap: 8 }}>
          <Text style={styles.kicker}>{g.title}</Text>
          {g.items.map((h) => {
            const t = sessionTotals(h.logs);
            const w = data.workouts.find((x) => x.id === h.workoutId);
            const prs = sessionPRs(data.history, h).length;
            return (
              <PressScale key={h.id} scaleTo={0.98} onPress={() => open(h.id)}>
                <Glass radius={18} style={styles.row}>
                  <View style={[styles.dot, { backgroundColor: w?.hue ?? white(0.4) }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{h.workoutName}</Text>
                    <Text style={styles.rowSub}>
                      {fmtLongDate(new Date(h.date))} · {Math.round(h.durationSec / 60)} min · {t.sets} serie ·{' '}
                      {fmtNum(Math.round(t.volume))} kg
                    </Text>
                  </View>
                  {prs > 0 && (
                    <View style={styles.pr}>
                      <Icon name="trophy" size={11} color={INK} />
                      <Text style={styles.prText}>{prs}</Text>
                    </View>
                  )}
                  <Icon name="chevron" size={16} color={white(0.4)} />
                </Glass>
              </PressScale>
            );
          })}
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  h1: { fontFamily: F.display, fontSize: 24, color: '#fff' },
  kicker: { fontFamily: F.bold, fontSize: 11, letterSpacing: 2, textTransform: 'uppercase', color: white(0.55), paddingHorizontal: 4 },
  addCard: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  addText: { fontFamily: F.semibold, fontSize: 14, color: '#fff' },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dateBtn: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: white(0.07) },
  dateText: { fontFamily: F.semibold, fontSize: 15, color: '#fff' },
  dateSub: { fontFamily: F.regular, fontSize: 12, color: white(0.55) },
  link: { fontFamily: F.semibold, fontSize: 13, color: white(0.7), textAlign: 'center' },
  empty: { fontFamily: F.regular, fontSize: 13, color: white(0.55), textAlign: 'center', marginTop: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  rowTitle: { fontFamily: F.semibold, fontSize: 15, color: '#fff' },
  rowSub: { fontFamily: F.regular, fontSize: 12, color: white(0.6), marginTop: 2 },
  pr: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: LIME,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  prText: { fontFamily: F.bold, fontSize: 11, color: INK },
});
