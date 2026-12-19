import { StyleSheet, Text, View } from 'react-native';

import { fmtNum } from '@/lib/format';
import { nearestLoad, rigOf, RIGS, snapKg, stepKg } from '@/lib/plates';
import { stepOf } from '@/lib/session';
import type { Exercise, PlateRig } from '@/lib/types';

import { Glass } from './Glass';
import { PressScale } from './Motion';
import { Stepper } from './Stepper';
import { alpha, F, LIME, white } from './theme';

const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * "Carico" stepper that knows the plates of the machine. On Powertec / rack
 * the big number is the weight on ONE pin (how you think while loading) and
 * − / + jump to the next combination you can actually build; the total is
 * shown underneath. Stored values stay the total, as before.
 */
export function LoadStepper({
  ex,
  kg,
  sub,
  onChange,
}: {
  ex: Exercise;
  kg: number;
  /** Text under the number when the exercise has no plates. */
  sub?: string;
  onChange: (kg: number) => void;
}) {
  const rig = rigOf(ex);
  const step = stepOf(ex);
  if (rig === 'none') return <Stepper label="Carico" value={kg} unit="kg" step={step} sub={sub} onChange={onChange} />;
  return (
    <Stepper
      label="Per spuntone"
      value={kg / 2}
      unit="kg"
      step={step / 2}
      sub={`totale ${fmtNum(kg)} kg`}
      stepFn={(v, dir) => stepKg(rig, v * 2, dir, step) / 2}
      snap={(v) => snapKg(rig, v * 2) / 2}
      onChange={(v) => onChange(r1(v * 2))}
    />
  );
}

const plateColor = (p: number) => (p >= 15 ? '#FF6B6B' : p >= 10 ? '#4DA3FF' : p >= 5 ? '#FFD23F' : p >= 2 ? LIME : white(0.85));

/**
 * The plates to put on each pin, biggest first, drawn like discs on a bar.
 * Tap the machine name to switch Powertec / Dischi rack / Libero.
 */
export function PlatesRow({
  ex,
  kg,
  note,
  onRigChange,
}: {
  ex: Exercise;
  kg: number;
  /** Small text on the right (e.g. "+2,3 kg vs ultima"). */
  note?: string;
  onRigChange?: (rig: PlateRig) => void;
}) {
  const rig = rigOf(ex);
  const info = RIGS.find((r) => r.id === rig)!;
  const load = nearestLoad(rig, kg);
  const exact = load && Math.abs(load.kg - kg) < 0.06;
  const max = load ? Math.max(...load.perSide) : 1;
  const cycle = () => {
    const i = RIGS.findIndex((r) => r.id === rig);
    onRigChange?.(RIGS[(i + 1) % RIGS.length].id);
  };
  return (
    <Glass radius={20} style={styles.box}>
      <View style={styles.head}>
        <PressScale onPress={cycle} disabled={!onRigChange} accessibilityLabel={`Macchina: ${info.label}, tocca per cambiare`} hitSlop={8}>
          <View style={styles.rig}>
            <Text style={styles.rigText}>{info.label}</Text>
            {onRigChange ? <Text style={styles.rigSwap}>cambia</Text> : null}
          </View>
        </PressScale>
        {note ? <Text style={styles.note}>{note}</Text> : null}
      </View>
      {rig === 'none' ? (
        <Text style={styles.hint}>
          Nessun disco: − e + cambiano di {fmtNum(stepOf(ex))} kg. Tocca il nome per scegliere Powertec o Dischi rack.
        </Text>
      ) : !load ? (
        <Text style={styles.hint}>Nessun disco caricato.</Text>
      ) : (
        <View style={{ gap: 6 }}>
          <Text style={styles.kicker}>Su ogni spuntone{!exact ? ` (il più vicino: ${fmtNum(load.kg / 2)} kg)` : ''}</Text>
          <View style={styles.bar}>
            <View style={styles.pin} />
            {load.perSide.map((p, i) => (
              <View key={i} style={{ alignItems: 'center', gap: 3 }}>
                <View style={styles.discSlot}>
                  <View style={[styles.disc, { height: 18 + (p / max) * 30, backgroundColor: alpha(plateColor(p), 0.9) }]} />
                </View>
                <Text style={styles.discText}>{fmtNumPlate(p)}</Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </Glass>
  );
}

/** 1,13 keeps its two decimals so it matches what is written on the plate. */
const fmtNumPlate = (p: number) => (Math.round(p * 100) % 10 ? String(p).replace('.', ',') : fmtNum(p));

const styles = StyleSheet.create({
  box: { padding: 12, gap: 8 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rig: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: white(0.08),
  },
  rigText: { fontFamily: F.bold, fontSize: 12, color: '#fff' },
  rigSwap: { fontFamily: F.medium, fontSize: 11, color: LIME },
  note: { fontFamily: F.medium, fontSize: 12, color: white(0.6) },
  kicker: { fontFamily: F.bold, fontSize: 10, letterSpacing: 1.5, textTransform: 'uppercase', color: white(0.55) },
  hint: { fontFamily: F.regular, fontSize: 12, color: white(0.55) },
  bar: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, flexWrap: 'wrap', paddingLeft: 4 },
  pin: { position: 'absolute', left: 0, right: 0, top: 22, height: 4, borderRadius: 2, backgroundColor: white(0.15) },
  discSlot: { height: 48, justifyContent: 'center' },
  disc: { width: 16, borderRadius: 5 },
  discText: { fontFamily: F.numMedium, fontSize: 11, color: white(0.85) },
});
