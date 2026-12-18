import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { fmtNum } from '@/lib/format';

import { Glass } from './Glass';
import { Icon } from './Icon';
import { Pop, PressScale } from './Motion';
import { F, LIME, white } from './theme';

/** Parses "82,5" or "82.5" → 82.5 (null when not a number). */
export const parseNum = (t: string) => {
  const n = Number(t.replace(',', '.').replace(/[^\d.]/g, ''));
  return t.trim() && Number.isFinite(n) ? n : null;
};

/** − / + button that repeats (faster and faster) while held. */
function RepeatButton({ onStep, label, icon, text }: { onStep: () => void; label: string; icon: 'minus' | 'plus'; text?: string }) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const step = useRef(onStep);
  step.current = onStep;
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);
  const loop = (delay: number) => {
    step.current();
    timer.current = setTimeout(() => loop(Math.max(60, delay * 0.8)), delay);
  };
  return (
    <PressScale
      onPress={() => step.current()}
      onLongPress={() => loop(220)}
      delayLongPress={350}
      onPressOut={stop}
      accessibilityLabel={label}
      outerStyle={{ flex: 1 }}
      style={styles.btn}>
      <Icon name={icon} size={18} color={white(0.85)} />
      {text ? <Text style={styles.btnText}>{text}</Text> : null}
    </PressScale>
  );
}

/**
 * Big number with − / + (Carico, Ripetizioni). Tap the number to type it;
 * hold − / + to scroll quickly. The number pops on change.
 */
export function Stepper({
  label,
  value,
  unit,
  sub,
  step,
  min = 0,
  decimals = true,
  onChange,
}: {
  label: string;
  value: number;
  unit: string;
  sub?: string;
  step: number;
  min?: number;
  decimals?: boolean;
  onChange: (v: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const latest = useRef(value);
  latest.current = value;
  const clamp = (v: number) => Math.max(min, Math.round(v * 100) / 100);
  const commit = () => {
    const n = parseNum(text);
    if (n != null) onChange(clamp(decimals ? n : Math.round(n)));
    setEditing(false);
  };
  const stepTxt = step !== 1 ? fmtNum(step) : undefined;
  return (
    <Glass style={styles.box}>
      <Text style={styles.label}>{label}</Text>
      {editing ? (
        <TextInput
          autoFocus
          value={text}
          onChangeText={setText}
          onBlur={commit}
          onSubmitEditing={commit}
          keyboardType={decimals ? 'decimal-pad' : 'number-pad'}
          returnKeyType="done"
          selectTextOnFocus
          selectionColor={LIME}
          style={[styles.value, styles.input]}
          accessibilityLabel={`Scrivi ${label}`}
        />
      ) : (
        <PressScale
          scaleTo={0.96}
          onPress={() => {
            setText(fmtNum(value));
            setEditing(true);
          }}
          accessibilityLabel={`${label} ${fmtNum(value)} ${unit}, tocca per scrivere`}>
          <View style={styles.valueRow}>
            <Pop key={value}>
              <Text style={styles.value}>{fmtNum(value)}</Text>
            </Pop>
            <Text style={styles.unit}>{unit}</Text>
          </View>
        </PressScale>
      )}
      {sub ? (
        <Text style={styles.sub} numberOfLines={1}>
          {sub}
        </Text>
      ) : null}
      <View style={styles.btns}>
        <RepeatButton icon="minus" label={`Diminuisci ${label}`} text={stepTxt} onStep={() => onChange(clamp(latest.current - step))} />
        <RepeatButton icon="plus" label={`Aumenta ${label}`} text={stepTxt} onStep={() => onChange(clamp(latest.current + step))} />
      </View>
    </Glass>
  );
}

const styles = StyleSheet.create({
  box: { flex: 1, padding: 12, alignItems: 'center', gap: 8 },
  label: { fontFamily: F.bold, fontSize: 11, letterSpacing: 2, textTransform: 'uppercase', color: white(0.6) },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    borderBottomWidth: 1,
    borderBottomColor: white(0.12),
    paddingHorizontal: 6,
  },
  value: { fontFamily: F.num, fontSize: 40, lineHeight: 46, color: '#fff' },
  input: { minWidth: 110, textAlign: 'center', borderBottomWidth: 2, borderBottomColor: LIME, padding: 0 },
  unit: { fontFamily: F.semibold, fontSize: 13, color: white(0.55) },
  sub: { fontFamily: F.medium, fontSize: 11, color: white(0.55), marginTop: -4 },
  btns: { flexDirection: 'row', gap: 8, alignSelf: 'stretch' },
  btn: {
    height: 48,
    borderRadius: 16,
    flexDirection: 'row',
    gap: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: white(0.07),
  },
  btnText: { fontFamily: F.numMedium, fontSize: 12, color: white(0.6) },
});
