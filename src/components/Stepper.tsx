import { StyleSheet, Text, View } from 'react-native';

import { Glass } from './Glass';
import { Icon } from './Icon';
import { Pop, PressScale } from './Motion';
import { F, white } from './theme';

/** Big number with − / + buttons (Carico, Ripetizioni). The number pops on change. */
export function Stepper({
  label,
  value,
  unit,
  sub,
  onDec,
  onInc,
}: {
  label: string;
  value: string;
  unit: string;
  sub?: string;
  onDec: () => void;
  onInc: () => void;
}) {
  return (
    <Glass style={styles.box}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.valueRow}>
        <Pop key={value}>
          <Text style={styles.value}>{value}</Text>
        </Pop>
        <Text style={styles.unit}>{unit}</Text>
      </View>
      {sub ? <Text style={styles.sub}>{sub}</Text> : null}
      <View style={styles.btns}>
        <PressScale onPress={onDec} accessibilityLabel={`Diminuisci ${label}`} outerStyle={{ flex: 1 }} style={styles.btn}>
          <Icon name="minus" color={white(0.8)} />
        </PressScale>
        <PressScale onPress={onInc} accessibilityLabel={`Aumenta ${label}`} outerStyle={{ flex: 1 }} style={styles.btn}>
          <Icon name="plus" color={white(0.8)} />
        </PressScale>
      </View>
    </Glass>
  );
}

const styles = StyleSheet.create({
  box: { flex: 1, padding: 12, alignItems: 'center', gap: 8 },
  label: { fontFamily: F.bold, fontSize: 10, letterSpacing: 2, textTransform: 'uppercase', color: white(0.45) },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  value: { fontFamily: F.num, fontSize: 40, lineHeight: 44, color: '#fff' },
  unit: { fontFamily: F.semibold, fontSize: 12, color: white(0.45) },
  sub: { fontFamily: F.regular, fontSize: 10, color: white(0.4), marginTop: -4 },
  btns: { flexDirection: 'row', gap: 8, alignSelf: 'stretch' },
  btn: { flex: 1, height: 44, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: white(0.06) },
});
