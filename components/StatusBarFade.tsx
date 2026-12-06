/** Fades list content out under the status bar, like the top edge of Apple's own scrolling screens. */
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

const FADE = 18;

export function StatusBarFade({ color = '#000' }: { color?: string }) {
  const { top } = useSafeAreaInsets();
  const h = top + FADE;
  return (
    <Svg style={[styles.bar, { height: h }]} width="100%" height={h} pointerEvents="none">
      <Defs>
        <LinearGradient id="statusFade" x1="0" y1="0" x2="0" y2="1">
          <Stop offset={0} stopColor={color} stopOpacity={1} />
          <Stop offset={top / h} stopColor={color} stopOpacity={0.92} />
          <Stop offset={1} stopColor={color} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width="100%" height={h} fill="url(#statusFade)" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', top: 0, left: 0, right: 0 },
});
