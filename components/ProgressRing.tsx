import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { C } from '../lib/theme';

type Props = {
  pct: number;
  size: number;
  stroke?: number;
  /** Text in the middle; defaults to the percentage. */
  label?: string;
  sublabel?: string;
};

/** Where the dots of a dotted ring go: evenly round the circle, starting at the top, clockwise. */
export function ringDots(size: number, stroke: number) {
  const r = (size - stroke) / 2;
  const n = Math.max(12, Math.round((2 * Math.PI * r) / (stroke * 1.9)));
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * 2 * Math.PI - Math.PI / 2;
    return { x: size / 2 + r * Math.cos(a), y: size / 2 + r * Math.sin(a) };
  });
}

/** Progress ring made of dots, like DOER's dot-matrix clock: dots light up white as tasks get done. */
export function ProgressRing({ pct, size, stroke = Math.max(4, size / 14), label, sublabel }: Props) {
  const clamped = Math.min(100, Math.max(0, pct));
  const dots = ringDots(size, stroke);
  const lit = Math.round((dots.length * clamped) / 100);
  return (
    <View style={{ width: size, height: size }} accessible accessibilityLabel={`${clamped}% done`}>
      <Svg width={size} height={size}>
        {dots.map((d, i) => (
          <Circle key={i} cx={d.x} cy={d.y} r={stroke / 2} fill={i < lit ? C.white : C.dotOff} />
        ))}
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <Text style={[styles.pct, { fontSize: size * 0.19, color: C.text }]}>{label ?? `${clamped}%`}</Text>
        {sublabel ? <Text style={[styles.sub, { fontSize: Math.max(9, size * 0.075) }]}>{sublabel}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  pct: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  sub: { fontWeight: '600', color: C.muted, marginTop: 2 },
});
