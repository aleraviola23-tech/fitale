import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cancelRestAlert, playRestDone, scheduleRestAlert } from '@/lib/restAlert';
import { restRemaining } from '@/lib/session';
import { useNow, useStore } from '@/lib/store';

import { Glass } from './Glass';
import { Icon } from './Icon';
import { EASE_CSS, F, INK, LIME, white } from './theme';
import { Grad } from './ui';

/**
 * Lives at the root so the rest timer is watched on every screen:
 * schedules the system notification (native) and, when the rest ends with
 * the app open, plays the alert and shows a banner.
 */
export function RestWatcher() {
  const { data, update } = useStore();
  const s = data.active;
  const rest = s?.rest ?? null;
  const paused = !!s?.pausedAt;
  const running = !!rest && !paused;
  const now = useNow(running, 500);
  const [banner, setBanner] = useState<{ key: number; text: string } | null>(null);

  const workout = s ? data.workouts.find((w) => w.id === s.workoutId) : undefined;
  const ex = workout && s ? workout.exercises[Math.min(s.exIndex, workout.exercises.length - 1)] : undefined;
  const nextSet = ex && s ? (s.logs[ex.id]?.length ?? 0) + 1 : 0;
  const nextText = ex
    ? nextSet > ex.sets
      ? `${ex.name}: esercizio completato`
      : `Tocca alla serie ${nextSet} di ${ex.name}`
    : 'Torna ad allenarti';

  // keep the scheduled notification in sync with the rest timer
  const textRef = useRef(nextText);
  textRef.current = nextText;
  useEffect(() => {
    if (running && rest) scheduleRestAlert(rest.endsAt, textRef.current);
    else cancelRestAlert();
  }, [running, rest?.endsAt]); // eslint-disable-line react-hooks/exhaustive-deps

  // rest finished while the app is open
  useEffect(() => {
    if (!running || !s || restRemaining(s, now) > 0) return;
    cancelRestAlert();
    playRestDone();
    setBanner({ key: now, text: nextText });
    update((d) => (d.active ? { ...d, active: { ...d.active, rest: null } } : d));
  }, [now, running]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(null), 4000);
    return () => clearTimeout(t);
  }, [banner]);

  if (!banner) return null;
  return <RestBanner key={banner.key} text={banner.text} onClose={() => setBanner(null)} />;
}

function RestBanner({ text, onClose }: { text: string; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { top: insets.top + 10 }]}>
      <Animated.View
        style={{
          width: '100%',
          maxWidth: 440,
          animationName: {
            from: { opacity: 0, transform: [{ translateY: -30 }, { scale: 0.96 }] },
            to: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] },
          },
          animationDuration: 550,
          animationTimingFunction: EASE_CSS,
          animationFillMode: 'both',
        }}>
        <Glass strong radius={22} colors={['rgba(44,50,36,0.96)', 'rgba(24,26,28,0.97)', 'rgba(18,19,22,0.98)']} style={styles.banner}>
          <Grad style={styles.icon}>
            <Icon name="clock" size={18} color={INK} />
          </Grad>
          <View style={{ flex: 1 }} onTouchEnd={onClose}>
            <Text style={styles.title}>Recupero finito</Text>
            <Text style={styles.text} numberOfLines={2}>
              {text}
            </Text>
          </View>
        </Glass>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center', zIndex: 40 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, boxShadow: '0 18px 40px -12px rgba(0,0,0,0.8)' },
  icon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: F.bold, fontSize: 14, color: LIME },
  text: { fontFamily: F.medium, fontSize: 12, color: white(0.75), marginTop: 1 },
});
