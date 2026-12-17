import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { StyleProp, TextStyle, ViewStyle } from 'react-native';

import { Glass } from './Glass';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { PressScale } from './Motion';
import { F, GRAD, INK, white } from './theme';

export function Grad({
  style,
  colors = GRAD,
  children,
}: {
  style?: StyleProp<ViewStyle>;
  colors?: readonly [string, string, ...string[]];
  children?: ReactNode;
}) {
  return (
    <LinearGradient colors={colors} start={{ x: 0, y: 0.2 }} end={{ x: 1, y: 0.8 }} style={style}>
      {children}
    </LinearGradient>
  );
}

/** Small square glass button with an icon (back, pause, edit…). */
export function IconButton({
  icon,
  onPress,
  label,
  size = 16,
  color = white(0.8),
}: {
  icon: IconName;
  onPress?: () => void;
  label: string;
  size?: number;
  color?: string;
}) {
  return (
    <PressScale onPress={onPress} accessibilityLabel={label} accessibilityRole="button" scaleTo={0.9}>
      <Glass radius={16} style={styles.iconBtn}>
        <Icon name={icon} size={size === 16 ? 20 : size} color={color} />
      </Glass>
    </PressScale>
  );
}

export function Label({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.label, style]}>{children}</Text>;
}

export function Chip({ active, children, onPress }: { active?: boolean; children: ReactNode; onPress?: () => void }) {
  const text = <Text style={[styles.chipText, { color: active ? INK : white(0.65) }]}>{children}</Text>;
  return (
    <PressScale onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!active }}>
      {active ? (
        <Grad style={[styles.chip, { boxShadow: '0 8px 20px -8px rgba(200,255,61,0.6)' }]}>{text}</Grad>
      ) : (
        <Glass radius={999} style={styles.chip}>
          {text}
        </Glass>
      )}
    </PressScale>
  );
}

/** Big lime gradient call-to-action button. */
export function PrimaryButton({
  children,
  onPress,
  icon,
  disabled,
  style,
}: {
  children: ReactNode;
  onPress?: () => void;
  icon?: IconName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <PressScale onPress={onPress} disabled={disabled} accessibilityRole="button">
      <Grad style={[styles.primary, style]}>
        {icon && <Icon name={icon} color={INK} strokeWidth={3} />}
        <Text style={styles.primaryText}>{children}</Text>
      </Grad>
    </PressScale>
  );
}

export const styles = StyleSheet.create({
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: F.bold, fontSize: 10, letterSpacing: 1.8, textTransform: 'uppercase', color: white(0.4) },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999 },
  chipText: { fontFamily: F.semibold, fontSize: 12 },
  primary: {
    height: 56,
    borderRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    boxShadow: '0 16px 36px -14px rgba(200,255,61,0.75)',
  },
  primaryText: { fontFamily: F.extrabold, fontSize: 15, color: INK, letterSpacing: 0.3 },
});

/** Red destructive button: the first tap arms it, the second confirms (disarms after 4s). */
export function DangerButton({ label, confirmLabel, onConfirm }: { label: string; confirmLabel: string; onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <PressScale onPress={() => (armed ? onConfirm() : setArmed(true))} accessibilityLabel={armed ? confirmLabel : label}>
      <View style={[dangerStyles.btn, armed && dangerStyles.armed]}>
        <Icon name="trash" size={16} color="#FF7A7A" />
        <Text style={dangerStyles.text}>{armed ? confirmLabel : label}</Text>
      </View>
    </PressScale>
  );
}

const dangerStyles = StyleSheet.create({
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: 16,
    backgroundColor: 'rgba(255,90,90,0.10)',
  },
  armed: { backgroundColor: 'rgba(255,90,90,0.22)', boxShadow: '0 0 0 1px rgba(255,122,122,0.5)' },
  text: { fontFamily: F.semibold, fontSize: 14, color: '#FF7A7A' },
});
