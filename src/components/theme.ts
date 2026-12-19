import { Easing } from 'react-native-reanimated';
import { cubicBezier } from 'react-native-reanimated';

export { CYAN, LIME, MINT } from '@/lib/seed';

export const BG = '#060709';
/**
 * iPhone home-screen app: iOS paints the solid status bar with the body background
 * (set to this colour in scripts/pwa.mjs). The glows fade out of it at the top, so the
 * bar reads as part of the app. Keep the two values equal.
 */
export const STATUS_TINT = '#242B14';
export const INK = '#0A0B0D';

export const white = (a: number) => `rgba(255,255,255,${a})`;
/** hex like #C8FF3D + alpha 0..1 → #RRGGBBAA */
export const alpha = (hex: string, a: number) =>
  `${hex}${Math.round(a * 255)
    .toString(16)
    .padStart(2, '0')}`;

export const F = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extrabold: 'Inter_800ExtraBold',
  display: 'SpaceGrotesk_700Bold',
  displayMedium: 'SpaceGrotesk_600SemiBold',
  num: 'SpaceGrotesk_700Bold',
  numMedium: 'SpaceGrotesk_600SemiBold',
  logo: 'RussoOne_400Regular',
};

// Easing curves from the design
export const SPRING_CSS = cubicBezier(0.34, 1.56, 0.64, 1);
export const EASE_CSS = cubicBezier(0.22, 1, 0.36, 1);
export const SPRING = Easing.bezier(0.34, 1.56, 0.64, 1);
export const EASE = Easing.bezier(0.22, 1, 0.36, 1);

export const GRAD = ['#C8FF3D', '#5CFFB0'] as const;
