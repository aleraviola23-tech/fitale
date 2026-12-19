import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { ExerciseVisual } from '@/components/ExerciseVisual';
import { Glass } from '@/components/Glass';
import { Rise } from '@/components/Motion';
import { setNavDir } from '@/components/nav';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { EASE_CSS, F, INK, LIME, SPRING_CSS, white } from '@/components/theme';
import { Grad, IconButton } from '@/components/ui';
import { fmtNum, fmtRest } from '@/lib/format';
import { exerciseHistory, previousFor } from '@/lib/session';
import { findExercise, useStore } from '@/lib/store';

export default function ExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data } = useStore();
  const found = findExercise(data, id);
  const [open, setOpen] = useState<number | null>(0);
  const [view, setView] = useState<'side' | 'front'>('side');

  const back = () => {
    setNavDir('l');
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  if (!found) {
    return (
      <Screen>
        <IconButton icon="back" label="Indietro" onPress={back} />
        <Text style={styles.h1}>Esercizio non trovato</Text>
      </Screen>
    );
  }
  const { workout, exercise: ex } = found;
  const hist = exerciseHistory(data.history, ex.id).slice(-10);
  const record = Math.max(...(hist.length ? hist.map((p) => p.kg) : previousFor(data.history, ex).map((p) => p.kg)));
  const maxKg = Math.max(...hist.map((p) => p.kg), 1);

  return (
    <Screen gap={16} top={20}>
      <View style={styles.header}>
        <IconButton icon="back" label="Indietro" onPress={back} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.h1} numberOfLines={1}>
            {ex.name}
          </Text>
          <Text style={styles.sub}>{ex.equipment}</Text>
        </View>
        <IconButton
          icon="edit"
          size={18}
          label="Modifica esercizio"
          color={white(0.7)}
          onPress={() => router.push({ pathname: '/edit/exercise/[id]', params: { id: ex.id, workoutId: workout.id } })}
        />
      </View>

      <Rise delay={50}>
        <ExerciseVisual exercise={ex} hue={workout.hue} label={view === 'side' ? 'Vista laterale' : 'Vista frontale'} />
        <View style={styles.viewToggle}>
          <View style={{ width: 120 }}>
            <Segmented
              options={[
                { id: 'side', label: 'Lato' },
                { id: 'front', label: 'Fronte' },
              ]}
              value={view}
              onChange={setView}
            />
          </View>
        </View>
      </Rise>

      <View style={styles.muscles}>
        {ex.muscles.map((m, i) =>
          i === 0 ? (
            <Grad key={m} style={styles.muscle}>
              <Text style={[styles.muscleText, { color: INK }]}>● {m}</Text>
            </Grad>
          ) : (
            <View key={m} style={[styles.muscle, { backgroundColor: white(0.06) }]}>
              <Text style={[styles.muscleText, { color: white(0.75) }]}>{m}</Text>
            </View>
          ),
        )}
      </View>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[
          { l: 'Schema', v: `${ex.sets}×${ex.reps}` },
          { l: 'Recupero', v: fmtRest(ex.restSec) },
          { l: 'Record', v: `${fmtNum(record)}kg` },
        ].map((x) => (
          <Glass key={x.l} style={{ flex: 1, padding: 12, gap: 4 }}>
            <Text style={styles.label}>{x.l}</Text>
            <Text style={styles.value}>{x.v}</Text>
          </Glass>
        ))}
      </View>

      {ex.tips.length > 0 && (
        <View style={{ gap: 8 }}>
          <Text style={styles.h2}>Tips per l&apos;esecuzione</Text>
          {ex.tips.map((tip, i) => {
            const isOpen = open === i;
            return (
              <Rise key={i} delay={120 + i * 70}>
                <Pressable onPress={() => setOpen(isOpen ? null : i)} accessibilityState={{ expanded: isOpen }}>
                  <Glass strong={isOpen} style={styles.tip}>
                    <Animated.View
                      style={[
                        styles.tipNum,
                        {
                          backgroundColor: isOpen ? LIME : white(0.06),
                          transitionProperty: 'backgroundColor',
                          transitionDuration: 350,
                          transitionTimingFunction: EASE_CSS,
                        },
                      ]}>
                      <Text style={{ fontFamily: F.num, fontSize: 12, color: isOpen ? INK : white(0.6) }}>{i + 1}</Text>
                    </Animated.View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.tipHead, { color: isOpen ? '#fff' : white(0.6) }]}>{tip.split(/[.:]/)[0]}</Text>
                      {isOpen && tip.trim().replace(/[.:]$/, '') !== tip.split(/[.:]/)[0].trim() && (
                        <Animated.Text
                          style={[
                            styles.tipBody,
                            {
                              animationName: {
                                from: { opacity: 0, transform: [{ translateY: -4 }] },
                                to: { opacity: 1, transform: [{ translateY: 0 }] },
                              },
                              animationDuration: 450,
                              animationTimingFunction: EASE_CSS,
                            },
                          ]}>
                          {tip}
                        </Animated.Text>
                      )}
                    </View>
                  </Glass>
                </Pressable>
              </Rise>
            );
          })}
        </View>
      )}

      <Glass radius={28} style={{ padding: 16 }}>
        <Text style={[styles.label, { fontSize: 12, color: white(0.45), marginBottom: 8 }]}>Ultime sessioni</Text>
        {hist.length ? (
          <View style={styles.bars}>
            {hist.map((p, i) => {
              const top = p.kg === maxKg;
              const h = Math.max((p.kg / maxKg) * 100 - 40, 8) * 1.6;
              return (
                <View key={p.date} style={styles.barCol}>
                  <Animated.View
                    style={{
                      width: '100%',
                      height: `${Math.min(h, 100)}%`,
                      borderRadius: 6,
                      overflow: 'hidden',
                      transformOrigin: 'bottom',
                      backgroundColor: top ? undefined : white(0.12),
                      animationName: { from: { transform: [{ scaleY: 0 }] }, to: { transform: [{ scaleY: 1 }] } },
                      animationDuration: 800,
                      animationDelay: 300 + i * 50,
                      animationTimingFunction: SPRING_CSS,
                      animationFillMode: 'both',
                    }}>
                    {top && <Grad colors={['#C8FF3D', '#5CFFB0']} style={{ flex: 1 }} />}
                  </Animated.View>
                </View>
              );
            })}
          </View>
        ) : (
          <Text style={{ fontFamily: F.regular, fontSize: 12, color: white(0.5) }}>
            Nessuna sessione registrata. Partenza suggerita: {fmtNum(ex.startKg)} kg.
          </Text>
        )}
      </Glass>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  h1: { fontFamily: F.display, fontSize: 22, color: '#fff' },
  h2: { fontFamily: F.display, fontSize: 18, color: '#fff' },
  sub: { fontFamily: F.regular, fontSize: 11, color: white(0.45) },
  viewToggle: { position: 'absolute', top: 12, right: 12 },
  muscles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  muscle: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  muscleText: { fontFamily: F.semibold, fontSize: 11 },
  label: { fontFamily: F.bold, fontSize: 10, letterSpacing: 1.5, textTransform: 'uppercase', color: white(0.4) },
  value: { fontFamily: F.num, fontSize: 18, color: '#fff' },
  tip: { padding: 14, flexDirection: 'row', gap: 12 },
  tipNum: { width: 28, height: 28, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  tipHead: { fontFamily: F.regular, fontSize: 13, lineHeight: 18 },
  tipBody: { fontFamily: F.regular, fontSize: 12, lineHeight: 17, color: white(0.6), paddingTop: 6 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 96 },
  barCol: { flex: 1, height: '100%', justifyContent: 'flex-end' },
});
