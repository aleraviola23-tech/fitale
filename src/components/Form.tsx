import type { ReactNode } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import type { TextInputProps } from 'react-native';

import { Glass } from './Glass';
import { Icon } from './Icon';
import { PressScale } from './Motion';
import { F, LIME, white } from './theme';

export function Field({ label, hint, ...input }: TextInputProps & { label: string; hint?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <Glass radius={16}>
        <TextInput
          placeholderTextColor={white(0.3)}
          selectionColor={LIME}
          {...input}
          style={[styles.input, input.multiline && { height: 150, textAlignVertical: 'top', paddingTop: 12 }, input.style]}
        />
      </Glass>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export function NumberField({
  label,
  value,
  step,
  min = 0,
  suffix,
  onChange,
  format,
}: {
  label: string;
  value: number;
  step: number;
  min?: number;
  suffix?: string;
  onChange: (v: number) => void;
  /** Custom text for the value (e.g. 150 → "2:30"). */
  format?: (v: number) => string;
}) {
  return (
    <View style={{ gap: 6, flex: 1 }}>
      <Text style={styles.label}>{label}</Text>
      <Glass radius={16} style={styles.num}>
        <PressScale
          accessibilityLabel={`Diminuisci ${label}`}
          onPress={() => onChange(Math.max(min, Math.round((value - step) * 10) / 10))}
          style={styles.numBtn}>
          <Icon name="minus" size={16} color={white(0.8)} />
        </PressScale>
        <Text style={styles.numValue}>
          {format ? format(value) : String(value).replace('.', ',')}
          {suffix ? <Text style={styles.suffix}> {suffix}</Text> : null}
        </Text>
        <PressScale
          accessibilityLabel={`Aumenta ${label}`}
          onPress={() => onChange(Math.round((value + step) * 10) / 10)}
          style={styles.numBtn}>
          <Icon name="plus" size={16} color={white(0.8)} />
        </PressScale>
      </Glass>
    </View>
  );
}

export function Section({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={styles.section}>{title}</Text>
        {right}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: F.bold, fontSize: 10, letterSpacing: 1.5, textTransform: 'uppercase', color: white(0.45), paddingHorizontal: 4 },
  hint: { fontFamily: F.regular, fontSize: 11, color: white(0.4), paddingHorizontal: 4 },
  input: { fontFamily: F.medium, fontSize: 15, color: '#fff', paddingHorizontal: 14, paddingVertical: 12, minHeight: 48 },
  num: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 4, height: 52 },
  numBtn: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: white(0.06) },
  numValue: { fontFamily: F.num, fontSize: 18, color: '#fff' },
  suffix: { fontFamily: F.semibold, fontSize: 11, color: white(0.45) },
  section: { fontFamily: F.display, fontSize: 18, color: '#fff' },
});
