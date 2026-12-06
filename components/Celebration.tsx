import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { C } from '../lib/theme';
import { ringDots } from './ProgressRing';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const DOTS = 36;
const RING = 168;
const STROKE = 10;
const RING_DOTS = ringDots(RING, STROKE);

/** Full-screen "100% complete": a spiral of dots spins out while the ring closes. */
export function Celebration({ count, onClose }: { count: number; onClose: () => void }) {
  // Animated values live for the whole time the celebration is shown.
  const [{ spin, ring, pop, dots }] = useState(() => ({
    spin: new Animated.Value(0),
    ring: new Animated.Value(0),
    pop: new Animated.Value(0),
    dots: Array.from({ length: DOTS }, () => new Animated.Value(0)),
  }));

  useEffect(() => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled) return;
      if (reduce) {
        [ring, pop, ...dots].forEach((v) => v.setValue(1));
        return;
      }
      Animated.parallel([
        Animated.timing(ring, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
        Animated.spring(pop, { toValue: 1, friction: 5, tension: 60, delay: 500, useNativeDriver: true }),
        Animated.stagger(
          28,
          dots.map((d) =>
            Animated.timing(d, { toValue: 1, duration: 700, easing: Easing.out(Easing.back(1.6)), useNativeDriver: true }),
          ),
        ),
        Animated.loop(Animated.timing(spin, { toValue: 1, duration: 9000, easing: Easing.linear, useNativeDriver: true })),
      ]).start();
    });
    const t = setTimeout(onClose, 6500);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close">
        <View style={styles.stage}>
          <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ rotate }] }]}>
            {dots.map((d, i) => {
              // Golden-angle spiral: each dot a little further out.
              const angle = (i * 137.508 * Math.PI) / 180;
              const radius = 96 + i * 3.4;
              const x = Math.cos(angle) * radius;
              const y = Math.sin(angle) * radius;
              const size = 5 + (i % 4) * 1.5;
              return (
                <Animated.View
                  key={i}
                  style={[
                    styles.dot,
                    {
                      width: size,
                      height: size,
                      borderRadius: size / 2,
                      backgroundColor: i % 3 === 0 ? C.muted : C.white,
                      opacity: d,
                      transform: [
                        { translateX: d.interpolate({ inputRange: [0, 1], outputRange: [0, x] }) },
                        { translateY: d.interpolate({ inputRange: [0, 1], outputRange: [0, y] }) },
                        { scale: d },
                      ],
                    },
                  ]}
                />
              );
            })}
          </Animated.View>
          <Svg width={RING} height={RING}>
            {RING_DOTS.map((d, i) => (
              <Circle key={`off${i}`} cx={d.x} cy={d.y} r={STROKE / 2} fill={C.dotOff} />
            ))}
            {RING_DOTS.map((d, i) => (
              <AnimatedCircle
                key={`on${i}`}
                cx={d.x}
                cy={d.y}
                r={STROKE / 2}
                fill={C.white}
                opacity={ring.interpolate({
                  inputRange: [i / RING_DOTS.length, (i + 1) / RING_DOTS.length],
                  outputRange: [0, 1],
                  extrapolate: 'clamp',
                })}
              />
            ))}
          </Svg>
          <Animated.View style={[StyleSheet.absoluteFill, styles.center, { transform: [{ scale: pop }] }]}>
            <Text style={styles.pct}>100%</Text>
            <Text style={styles.complete}>COMPLETE</Text>
          </Animated.View>
        </View>
        <Text style={styles.title}>You did everything you planned.</Text>
        <Text style={styles.sub}>
          {count} of {count} done. You’re good to go for today.
        </Text>
        <View style={styles.button}>
          <Text style={styles.buttonText}>Nice</Text>
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(10,10,10,0.94)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  stage: { width: 320, height: 320, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  dot: { position: 'absolute', left: 160, top: 160, marginLeft: -3, marginTop: -3 },
  center: { alignItems: 'center', justifyContent: 'center' },
  pct: { fontSize: 44, fontWeight: '800', color: C.white, fontVariant: ['tabular-nums'] },
  complete: { fontSize: 13, fontWeight: '600', letterSpacing: 1, color: C.muted, marginTop: 2 },
  title: { fontSize: 22, fontWeight: '600', color: C.text, textAlign: 'center' },
  sub: { marginTop: 8, fontSize: 15, color: C.muted, textAlign: 'center' },
  button: {
    marginTop: 28,
    height: 50,
    paddingHorizontal: 44,
    borderRadius: 25,
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { fontSize: 16, fontWeight: '600', color: '#000' },
});
