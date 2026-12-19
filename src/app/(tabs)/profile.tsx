import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Field, NumberField, Section } from '@/components/Form';
import { Glass } from '@/components/Glass';
import { Icon } from '@/components/Icon';
import { FadeInUp, PressScale } from '@/components/Motion';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { alpha, F, INK, LIME, white } from '@/components/theme';
import { Chip, DangerButton, Grad } from '@/components/ui';
import { alertStatus, testRestAlert } from '@/lib/restAlert';
import { canPickFile, exportBackup, parseBackup, pickBackupFile } from '@/lib/backup';
import { fmtNum, fmtShortDate } from '@/lib/format';
import { projectCycle, scheduleOf } from '@/lib/schedule';
import { sameDay } from '@/lib/session';
import { useStore } from '@/lib/store';
import type { AppData, Schedule } from '@/lib/types';

const SHORT_DAYS = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];

export default function Profile() {
  const { data, update } = useStore();
  const schedule = scheduleOf(data);
  const [bw, setBw] = useState(() => data.bodyweight?.[data.bodyweight.length - 1]?.kg ?? 75);
  const [msg, setMsg] = useState<string | null>(null);
  const [alertMsg, setAlertMsg] = useState<string | null>(null);
  const [paste, setPaste] = useState<string | null>(null);
  const [pending, setPending] = useState<AppData | null>(null);

  const setSchedule = (s: Partial<Schedule>) => update((d) => ({ ...d, schedule: { ...scheduleOf(d), ...s } }));
  const nameOf = (id: string) => (id === 'rest' ? 'Riposo' : (data.workouts.find((w) => w.id === id)?.name ?? '?'));
  const hueOf = (id: string) => data.workouts.find((w) => w.id === id)?.hue ?? white(0.3);

  const moveStep = (i: number, dir: -1 | 1) => {
    const c = [...schedule.cycle];
    const j = i + dir;
    if (j < 0 || j >= c.length) return;
    [c[i], c[j]] = [c[j], c[i]];
    setSchedule({ cycle: c });
  };

  const preview = schedule.mode === 'cycle' ? projectCycle(schedule, data.history, Date.now(), 7) : [];
  const weights = data.bodyweight ?? [];
  const lastW = weights[weights.length - 1];

  const doImport = (text: string | null) => {
    if (text == null) return;
    const parsed = parseBackup(text);
    if (!parsed) {
      setMsg('Questo file non è un backup di ALEFIT.');
      return;
    }
    setPending(parsed);
    setMsg(null);
  };

  return (
    <Screen gap={22}>
      <View>
        <Text style={styles.sub}>Impostazioni e dati</Text>
        <Text style={styles.h1}>Profilo</Text>
      </View>

      <Field
        label="Il tuo nome"
        value={data.userName}
        placeholder="Nome"
        onChangeText={(userName) => update((d) => ({ ...d, userName }))}
      />

      <Section title="Programma">
        <Segmented
          options={[
            { id: 'cycle', label: 'A ciclo' },
            { id: 'week', label: 'Giorni fissi' },
          ]}
          value={schedule.mode}
          onChange={(mode) => setSchedule({ mode })}
        />
        {schedule.mode === 'week' ? (
          <Text style={styles.hint}>Ogni scheda ha i suoi giorni della settimana: li scegli modificando la scheda dalla Home.</Text>
        ) : (
          <>
            <Text style={styles.hint}>
              Le schede si ripetono in quest&apos;ordine, qualunque giorno sia. Se salti un giorno, l&apos;allenamento resta in programma e
              non si perde.
            </Text>
            <Glass radius={22} style={{ padding: 8, gap: 2 }}>
              {schedule.cycle.map((step, i) => (
                <View key={`${step}-${i}`} style={styles.stepRow}>
                  <Text style={styles.stepNum}>{i + 1}</Text>
                  <View
                    style={[
                      styles.stepDot,
                      { backgroundColor: step === 'rest' ? 'transparent' : hueOf(step), borderWidth: step === 'rest' ? 1 : 0 },
                    ]}
                  />
                  <Text style={[styles.stepName, step === 'rest' && { color: white(0.6) }]}>{nameOf(step)}</Text>
                  <PressScale hitSlop={6} onPress={() => moveStep(i, -1)} accessibilityLabel="Sposta su" disabled={i === 0}>
                    <View style={styles.stepBtn}>
                      <Icon name="up" size={14} color={white(0.7)} />
                    </View>
                  </PressScale>
                  <PressScale
                    hitSlop={6}
                    onPress={() => moveStep(i, 1)}
                    accessibilityLabel="Sposta giù"
                    disabled={i === schedule.cycle.length - 1}>
                    <View style={styles.stepBtn}>
                      <Icon name="down" size={14} color={white(0.7)} />
                    </View>
                  </PressScale>
                  <PressScale
                    hitSlop={6}
                    onPress={() => setSchedule({ cycle: schedule.cycle.filter((_, j) => j !== i) })}
                    accessibilityLabel={`Togli ${nameOf(step)}`}>
                    <View style={styles.stepBtn}>
                      <Icon name="x" size={14} color={white(0.6)} />
                    </View>
                  </PressScale>
                </View>
              ))}
              {!schedule.cycle.length && (
                <Text style={[styles.hint, { padding: 8 }]}>Aggiungi le schede nell&apos;ordine in cui le fai.</Text>
              )}
            </Glass>
            <Text style={styles.label}>Aggiungi al ciclo</Text>
            <View style={styles.wrap}>
              {data.workouts.map((w) => (
                <Chip key={w.id} onPress={() => setSchedule({ cycle: [...schedule.cycle, w.id] })}>
                  + {w.name}
                </Chip>
              ))}
              <Chip onPress={() => setSchedule({ cycle: [...schedule.cycle, 'rest'] })}>+ Riposo</Chip>
            </View>
            <Text style={styles.label}>Una volta a settimana, fuori dal ciclo</Text>
            <View style={styles.wrap}>
              {data.workouts.map((w) => {
                const on = schedule.weekly.includes(w.id);
                return (
                  <Chip
                    key={w.id}
                    active={on}
                    onPress={() => setSchedule({ weekly: on ? schedule.weekly.filter((x) => x !== w.id) : [...schedule.weekly, w.id] })}>
                    {w.name}
                  </Chip>
                );
              })}
            </View>
            {preview.length > 0 && (
              <Glass radius={20} style={{ padding: 12, gap: 8 }}>
                <Text style={styles.label}>Prossimi 7 giorni</Text>
                <View style={{ flexDirection: 'row', gap: 4 }}>
                  {preview.map((p, i) => {
                    const d = new Date(Date.now() + i * 86_400_000);
                    const wid = p.kind === 'workout' ? p.workoutId : null;
                    const w = wid ? data.workouts.find((x) => x.id === wid) : undefined;
                    return (
                      <View key={i} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                        <Text style={styles.prevDay}>{i === 0 ? 'Oggi' : SHORT_DAYS[d.getDay()]}</Text>
                        <View style={[styles.prevCell, w && { backgroundColor: alpha(w.hue, 0.18) }]}>
                          <Text style={[styles.prevText, w && { color: w.hue }]}>{w ? w.short : '–'}</Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </Glass>
            )}
          </>
        )}
      </Section>

      <Section title="Obiettivo">
        <NumberField
          label="Allenamenti a settimana"
          value={data.weeklyGoal ?? 4}
          step={1}
          min={1}
          onChange={(v) => update((d) => ({ ...d, weeklyGoal: Math.min(7, Math.max(1, v)) }))}
        />
      </Section>

      <Section title="Durante l'allenamento">
        <Pressable
          onPress={() => update((d) => ({ ...d, keepAwake: d.keepAwake === false }))}
          accessibilityRole="switch"
          accessibilityState={{ checked: data.keepAwake !== false }}>
          <Glass radius={18} style={styles.toggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.toggleTitle}>Schermo sempre acceso</Text>
              <Text style={styles.hint}>Il telefono non si blocca mentre ti alleni.</Text>
            </View>
            <View style={[styles.switch, data.keepAwake !== false && { backgroundColor: LIME }]}>
              <View style={[styles.knob, data.keepAwake !== false && { transform: [{ translateX: 20 }], backgroundColor: INK }]} />
            </View>
          </Glass>
        </Pressable>
        <Glass radius={18} style={styles.toggleRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.toggleTitle}>Notifica fine recupero</Text>
            <Text style={styles.hint}>{alertMsg ?? alertStatus()}</Text>
          </View>
          <PressScale
            onPress={() => {
              setAlertMsg('Invio la prova…');
              testRestAlert().then((ok) => setAlertMsg(ok ? 'Prova inviata: blocca il telefono, arriva tra 5 secondi.' : alertStatus()));
            }}
            accessibilityLabel="Prova la notifica di fine recupero">
            <View style={styles.testBtn}>
              <Text style={styles.testText}>Prova</Text>
            </View>
          </PressScale>
        </Glass>
      </Section>

      <Section title="Peso corporeo">
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
          <NumberField label="Oggi" value={bw} step={0.1} suffix="kg" onChange={setBw} />
          <PressScale
            onPress={() =>
              update((d) => {
                const list = (d.bodyweight ?? []).filter((x) => !sameDay(x.date, Date.now()));
                return { ...d, bodyweight: [...list, { date: Date.now(), kg: Math.round(bw * 10) / 10 }] };
              })
            }>
            <Grad style={styles.saveBtn}>
              <Icon name="check" size={16} color={INK} strokeWidth={3} />
              <Text style={styles.saveText}>Salva</Text>
            </Grad>
          </PressScale>
        </View>
        {lastW && (
          <Glass radius={18} style={{ padding: 12, gap: 6 }}>
            {weights
              .slice(-5)
              .reverse()
              .map((x, i, arr) => {
                const prev = arr[i + 1];
                const delta = prev ? Math.round((x.kg - prev.kg) * 10) / 10 : 0;
                return (
                  <View key={x.date} style={styles.wRow}>
                    <Text style={styles.wDate}>{fmtShortDate(x.date)}</Text>
                    <Text style={styles.wVal}>{fmtNum(x.kg)} kg</Text>
                    <Text style={[styles.wDelta, { color: delta === 0 ? white(0.4) : white(0.7) }]}>
                      {prev ? `${delta > 0 ? '+' : ''}${fmtNum(delta)}` : ''}
                    </Text>
                  </View>
                );
              })}
          </Glass>
        )}
      </Section>

      <Section title="I tuoi dati">
        <PressScale scaleTo={0.98} onPress={() => router.push('/history')}>
          <Glass radius={18} style={styles.linkRow}>
            <Icon name="list" size={18} color={LIME} />
            <View style={{ flex: 1 }}>
              <Text style={styles.toggleTitle}>Storico allenamenti</Text>
              <Text style={styles.hint}>{data.history.length} salvati · apri, correggi o aggiungi quelli dimenticati</Text>
            </View>
            <Icon name="chevron" size={16} color={white(0.4)} />
          </Glass>
        </PressScale>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <PressScale outerStyle={{ flex: 1 }} onPress={() => exportBackup(data).then(setMsg, () => setMsg('Esportazione non riuscita.'))}>
            <Glass radius={18} style={styles.backupBtn}>
              <Icon name="download" size={18} color="#fff" />
              <Text style={styles.toggleTitle}>Esporta backup</Text>
            </Glass>
          </PressScale>
          <PressScale outerStyle={{ flex: 1 }} onPress={() => (canPickFile ? pickBackupFile().then(doImport) : setPaste(''))}>
            <Glass radius={18} style={styles.backupBtn}>
              <Icon name="upload" size={18} color="#fff" />
              <Text style={styles.toggleTitle}>Importa backup</Text>
            </Glass>
          </PressScale>
        </View>
        <Text style={styles.hint}>
          I dati stanno solo su questo telefono. Esporta un backup ogni tanto per non perderli se cambi telefono.
        </Text>
        {paste != null && (
          <FadeInUp style={{ gap: 8 }}>
            <Glass radius={16}>
              <TextInput
                value={paste}
                onChangeText={setPaste}
                multiline
                placeholder="Incolla qui il testo del backup"
                placeholderTextColor={white(0.4)}
                style={styles.paste}
              />
            </Glass>
            <PressScale onPress={() => doImport(paste)}>
              <Text style={[styles.toggleTitle, { textAlign: 'center', color: LIME }]}>Controlla backup</Text>
            </PressScale>
          </FadeInUp>
        )}
        {pending && (
          <FadeInUp style={{ gap: 8 }}>
            <Text style={styles.hint}>
              Backup con {pending.workouts.length} schede e {pending.history.length} allenamenti. Sostituirà i dati attuali.
            </Text>
            <DangerButton
              label="Sostituisci i dati con il backup"
              confirmLabel="Tocca di nuovo per confermare"
              onConfirm={() => {
                update(() => pending);
                setPending(null);
                setPaste(null);
                setMsg('Backup importato ✓');
              }}
            />
          </FadeInUp>
        )}
        {msg && <Text style={[styles.hint, { color: LIME }]}>{msg}</Text>}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sub: { fontFamily: F.medium, fontSize: 12, color: white(0.6) },
  h1: { fontFamily: F.display, fontSize: 28, color: '#fff' },
  hint: { fontFamily: F.regular, fontSize: 12, color: white(0.55), lineHeight: 17 },
  label: { fontFamily: F.bold, fontSize: 10, letterSpacing: 1.5, textTransform: 'uppercase', color: white(0.55), paddingHorizontal: 4 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, paddingHorizontal: 8 },
  stepNum: { fontFamily: F.numMedium, fontSize: 12, color: white(0.45), width: 16 },
  stepDot: { width: 10, height: 10, borderRadius: 5, borderColor: white(0.4) },
  stepName: { flex: 1, fontFamily: F.semibold, fontSize: 14, color: '#fff' },
  stepBtn: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: white(0.06) },
  prevDay: { fontFamily: F.medium, fontSize: 10, color: white(0.55) },
  prevCell: { width: '100%', height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: white(0.04) },
  prevText: { fontFamily: F.bold, fontSize: 11, color: white(0.4) },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  testBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, backgroundColor: alpha(LIME, 0.18) },
  testText: { fontFamily: F.bold, fontSize: 13, color: LIME },
  toggleTitle: { fontFamily: F.semibold, fontSize: 14, color: '#fff' },
  switch: { width: 48, height: 28, borderRadius: 14, padding: 3, backgroundColor: white(0.15) },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff' },
  saveBtn: { height: 52, paddingHorizontal: 18, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 6 },
  saveText: { fontFamily: F.bold, fontSize: 14, color: INK },
  wRow: { flexDirection: 'row', alignItems: 'center' },
  wDate: { flex: 1, fontFamily: F.regular, fontSize: 13, color: white(0.6) },
  wVal: { fontFamily: F.num, fontSize: 15, color: '#fff', width: 80, textAlign: 'right' },
  wDelta: { fontFamily: F.numMedium, fontSize: 12, width: 50, textAlign: 'right' },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  backupBtn: { height: 72, alignItems: 'center', justifyContent: 'center', gap: 6 },
  paste: { fontFamily: F.regular, fontSize: 12, color: '#fff', padding: 12, height: 100, textAlignVertical: 'top' },
});
