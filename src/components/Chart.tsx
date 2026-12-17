import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { GestureResponderEvent } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';

import { fmtNum } from '@/lib/format';

import { EASE, F, MINT, white } from './theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedLine = Animated.createAnimatedComponent(Line);

const W = 320;
const H = 150;
const PAD = 10;

/** Line + area chart that draws itself; drag/hover to inspect a point. */
export function Chart({ values, labels, hue }: { values: number[]; labels: string[]; hue: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const [width, setWidth] = useState(0);
  const min = Math.min(...values);
  const flat = Math.max(...values) === min;
  const range = Math.max(...values) - min || 1;
  const n = values.length;
  const pts = values.map((v, i) => [
    n === 1 ? W / 2 : PAD + (i * (W - PAD * 2)) / (n - 1),
    flat ? H / 2 : PAD + (1 - (v - min) / range) * (H - PAD * 2),
  ]);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const area = `${line} L${pts[n - 1][0]},${H} L${pts[0][0]},${H} Z`;
  const len = pts.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0) || 1;
  const sel = hover ?? n - 1;

  // draw-on + area fade, replayed when the data changes
  const draw = useSharedValue(0);
  const areaO = useSharedValue(0);
  useEffect(() => {
    draw.value = 0;
    areaO.value = 0;
    draw.value = withTiming(1, { duration: 1100, easing: EASE });
    areaO.value = withDelay(150, withTiming(1, { duration: 900, easing: EASE }));
  }, [line, draw, areaO]);
  const lineProps = useAnimatedProps(() => ({ strokeDashoffset: len * (1 - draw.value) }));
  const areaProps = useAnimatedProps(() => ({ opacity: areaO.value }));

  const cx = useSharedValue(pts[sel][0]);
  const cy = useSharedValue(pts[sel][1]);
  useEffect(() => {
    cx.value = withTiming(pts[sel][0], { duration: 300, easing: EASE });
    cy.value = withTiming(pts[sel][1], { duration: 300, easing: EASE });
  }, [sel, pts, cx, cy]);
  const dotProps = useAnimatedProps(() => ({ cx: cx.value, cy: cy.value }));
  const vLine = useAnimatedProps(() => ({ x1: cx.value, x2: cx.value }));

  const pick = (e: GestureResponderEvent) => {
    if (!width) return;
    const x = (e.nativeEvent.locationX / width) * W;
    const i = Math.round(((x - PAD) / (W - PAD * 2)) * (n - 1));
    setHover(Math.max(0, Math.min(n - 1, i)));
  };

  return (
    <View>
      <View
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={pick}
        onResponderMove={pick}
        onResponderRelease={() => setHover(null)}
        onResponderTerminate={() => setHover(null)}
        // web hover
        {...({
          onPointerMove: (e: { nativeEvent: { offsetX: number } }) =>
            width &&
            setHover(Math.max(0, Math.min(n - 1, Math.round((((e.nativeEvent.offsetX / width) * W - PAD) / (W - PAD * 2)) * (n - 1))))),
          onPointerLeave: () => setHover(null),
        } as object)}
        style={{ aspectRatio: W / H }}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} pointerEvents="none">
          <Defs>
            <LinearGradient id="area" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={hue} stopOpacity={0.35} />
              <Stop offset="1" stopColor={hue} stopOpacity={0} />
            </LinearGradient>
            <LinearGradient id="stroke" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={MINT} />
              <Stop offset="1" stopColor={hue} />
            </LinearGradient>
          </Defs>
          {[0.25, 0.5, 0.75].map((f) => (
            <Line key={f} x1={0} x2={W} y1={H * f} y2={H * f} stroke="rgba(255,255,255,0.05)" />
          ))}
          {n > 1 && <AnimatedPath d={area} fill="url(#area)" animatedProps={areaProps} />}
          {n > 1 && (
            <AnimatedPath
              d={line}
              fill="none"
              stroke="url(#stroke)"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={`${len} ${len}`}
              animatedProps={lineProps}
            />
          )}
          <AnimatedLine y1={0} y2={H} stroke="rgba(255,255,255,0.15)" strokeDasharray="3 4" animatedProps={vLine} />
          <AnimatedCircle r={11} fill={hue} opacity={0.18} animatedProps={dotProps} />
          <AnimatedCircle r={5} fill="#0A0B0D" stroke={hue} strokeWidth={2.5} animatedProps={dotProps} />
        </Svg>
      </View>
      <View style={styles.axis}>
        <Text style={styles.axisText}>{labels[0]}</Text>
        <Text style={[styles.axisText, { color: white(0.7), fontFamily: F.num }]}>
          {hover !== null ? `${labels[sel]} · ${fmtNum(values[sel])}` : ''}
        </Text>
        <Text style={styles.axisText}>{labels[n - 1]}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  axisText: { fontFamily: F.numMedium, fontSize: 9, color: white(0.35) },
});
