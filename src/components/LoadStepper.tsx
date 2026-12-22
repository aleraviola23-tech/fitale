import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { fmtNum } from '@/lib/format';
import { bigFirstOf, nearestLoad, rigOf, RIGS, snapKg, stepFromStack } from '@/lib/plates';
import type { PlatePlan } from '@/lib/plates';
import { stepOf } from '@/lib/session';
import type { Exercise, PlateRig } from '@/lib/types';

import { Glass } from './Glass';
import { PressScale } from './Motion';
import { Stepper } from './Stepper';
import { alpha, F, LIME, white } from './theme';

/**
 * "Carico" stepper that knows the plates of the machine: the big number is the
 * total, and on Powertec / rack − / + jump to the next total you can actually
 * build. What to put on each side is drawn in PlatesRow.
 */
export function LoadStepper({
  ex,
  kg,
  sub,
  stack,
  onChange,
}: {
  ex: Exercise;
  kg: number;
  /** Text under the number (e.g. "+2,5 kg vs ultima"). */
  sub?: string;
  /** Plates on one side right now (inside → outside): − / + prefer loads that need few changes. */
  stack?: number[] | null;
  onChange: (kg: number) => void;
}) {
  const rig = rigOf(ex);
  const step = stepOf(ex);
  return (
    <Stepper
      label="Carico"
      value={kg}
      unit="kg"
      step={step}
      sub={sub}
      // with plates, − / + jump to the next total you can build with few plate changes
      stepFn={rig === 'none' ? undefined : (v, dir) => stepFromStack(rig, v, dir, step, stack ?? null, bigFirstOf(ex))}
      snap={rig === 'none' ? undefined : (v) => snapKg(rig, v)}
      onChange={onChange}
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
  plan,
  first,
  onRigChange,
}: {
  ex: Exercise;
  kg: number;
  /** Small text on the right (e.g. "+2,3 kg vs ultima"). */
  note?: string;
  /** Plates for this set worked out from the previous set (what to take off / put on). */
  plan?: PlatePlan | null;
  /** First set of the exercise: nothing loaded yet. */
  first?: boolean;
  onRigChange?: (rig: PlateRig) => void;
}) {
  const rig = rigOf(ex);
  const info = RIGS.find((r) => r.id === rig)!;
  const near = nearestLoad(rig, kg);
  const stackPlates = plan?.stack ?? near?.perSide;
  const load = stackPlates ? { kg: Math.round(stackPlates.reduce((a, b) => a + b, 0) * 20) / 10, perSide: stackPlates } : null;
  const exact = load && Math.abs(load.kg - kg) < 0.3;
  const keep = plan && !first ? plan.keep : load ? load.perSide.length : 0;
  const max = load ? Math.max(...load.perSide) : 1;
  // the weight is written on every disc, on both sides: columns shrink to fit and,
  // when they get narrow, the labels alternate above / below the discs
  const [barW, setBarW] = useState(300);
  const n = load?.perSide.length ?? 1;
  const centerW = n > 5 ? 22 : 44;
  const col = Math.max(10, Math.min(24, Math.floor((barW - centerW - 8) / (2 * n))));
  const stagger = col < 22;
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
        <View style={{ gap: 8 }}>
          <Text style={styles.kicker}>
            Per lato {fmtNum(load.kg / 2)} kg{!exact ? ' (il più vicino)' : ''} · totale {fmtNum(load.kg)} kg
          </Text>
          {/* both sides, like the real bar: heaviest plates in the middle, lightest outside */}
          <View style={styles.bar} onLayout={(e) => setBarW(e.nativeEvent.layout.width)}>
            <View style={styles.pin} />
            <View style={styles.side}>
              {[...load.perSide].reverse().map((p, i, arr) => (
                <Disc
                  key={i}
                  p={p}
                  max={max}
                  col={col}
                  fresh={arr.length - 1 - i >= keep}
                  labelTop={stagger && (arr.length - 1 - i) % 2 === 1}
                />
              ))}
            </View>
            <View style={[styles.center, { width: centerW }]} />
            <View style={styles.side}>
              {load.perSide.map((p, i) => (
                <Disc key={i} p={p} max={max} col={col} fresh={i >= keep} labelTop={stagger && i % 2 === 1} />
              ))}
            </View>
          </View>
          {plan && !first ? (
            <View style={styles.changeRow}>
              {plan.remove.length === 0 && plan.add.length === 0 ? (
                <Text style={styles.changeText}>Stessi dischi della serie prima: non toccare niente 👌</Text>
              ) : (
                <Text style={styles.changeText}>
                  Su ogni lato
                  {plan.remove.length ? <Text style={{ color: '#FF9A7A' }}> togli {plan.remove.map(fmtNumPlate).join(' + ')}</Text> : null}
                  {plan.remove.length && plan.add.length ? ' poi' : ''}
                  {plan.add.length ? <Text style={{ color: LIME }}> metti {plan.add.map(fmtNumPlate).join(' + ')}</Text> : null}
                </Text>
              )}
            </View>
          ) : null}
        </View>
      )}
    </Glass>
  );
}

function Disc({ p, max, col, labelTop, fresh }: { p: number; max: number; col: number; labelTop: boolean; fresh?: boolean }) {
  const label = (
    <Text style={[styles.discText, { width: col * 2, fontSize: Math.min(10, col * 0.8) }]} numberOfLines={1}>
      {fmtNumPlate(p)}
    </Text>
  );
  return (
    <View style={[styles.discCol, { width: col }]}>
      <View style={styles.labelRow}>{labelTop ? label : null}</View>
      <View style={styles.discSlot}>
        <View
          style={[
            styles.disc,
            { width: Math.min(13, col - 3), height: 16 + (p / max) * 32, backgroundColor: alpha(plateColor(p), 0.9) },
            fresh && { boxShadow: `0 0 0 2px #fff, 0 0 10px ${LIME}` },
          ]}
        />
      </View>
      <View style={styles.labelRow}>{labelTop ? null : label}</View>
    </View>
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
  bar: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center' },
  pin: { position: 'absolute', left: 0, right: 0, top: 35, height: 4, borderRadius: 2, backgroundColor: white(0.15) },
  side: { flexDirection: 'row' },
  center: { height: 12, marginTop: 31, marginHorizontal: 4, borderRadius: 3, backgroundColor: white(0.35) },
  discCol: { alignItems: 'center', overflow: 'visible' },
  labelRow: { height: 13, alignItems: 'center', justifyContent: 'center', overflow: 'visible' },
  discSlot: { height: 48, justifyContent: 'center' },
  disc: { width: 13, borderRadius: 4 },
  changeRow: { padding: 10, borderRadius: 12, backgroundColor: white(0.05) },
  changeText: { fontFamily: F.semibold, fontSize: 13, color: '#fff' },
  discText: { fontFamily: F.numMedium, fontSize: 10, color: white(0.85), textAlign: 'center' },
});
