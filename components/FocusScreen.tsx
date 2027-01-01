/**
 * Full-screen focus timer. It counts up, so there's no slot to fall behind.
 * Press and hold to stop (haptics build while you hold), so it can't end by accident.
 * Stopping asks one thing: finished, carry on later, or stuck.
 */
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActionSheetIOS,
  Alert,
  Animated,
  Easing,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { stopFocus, useFocus, type StopHow } from '../lib/focus';
import { parkIdea } from '../lib/proof';
import { C } from '../lib/theme';
import { DotMatrix, dotMatrixWidth } from './DotMatrix';
import { GlassButton } from './Glass';

const HOLD_MS = 900;

export function FocusScreen() {
  const active = useFocus();
  const { width } = useWindowDimensions();
  const [now, setNow] = useState(() => Date.now());
  const [holding, setHolding] = useState(false);
  const [{ fill, breathe }] = useState(() => ({ fill: new Animated.Value(0), breathe: new Animated.Value(0) }));
  const holdTimers = useRef<ReturnType<typeof setTimeout>[]>([]);

  // One buzz when a short session reaches its target.
  const reached = !!active?.targetMinutes && now - active.startedAt >= active.targetMinutes * 60_000;
  useEffect(() => {
    if (reached) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [reached]);

  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    // A slow breathing glow behind the timer, unless Reduce Motion is on.
    let loop: Animated.CompositeAnimation | null = null;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce) return;
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(breathe, { toValue: 1, duration: 4000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(breathe, { toValue: 0, duration: 4000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ]),
      );
      loop.start();
    });
    return () => {
      clearInterval(id);
      loop?.stop();
    };
  }, [active, breathe]);

  if (!active) return null;

  const elapsed = Math.max(0, now - active.startedAt);
  const target = active.targetMinutes ? active.targetMinutes * 60_000 : null;
  const clock = formatElapsed(elapsed);
  const sample = clock.length > 5 ? '0:00:00' : '00:00';
  const dot = Math.floor(((width - 64) / dotMatrixWidth(sample, 10)) * 10 * 10) / 10;

  const finish = (how: StopHow) => {
    stopFocus(how);
    void Haptics.notificationAsync(
      how === 'done' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning,
    );
    if (how === 'stuck')
      Alert.alert('Marked as stuck', 'Move to the next task. Send a photo of where you\u2019re stuck to Claude.');
  };

  const askHow = () => {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: `${Math.floor(elapsed / 60_000)} minutes on ${active.label}`,
        options: ['Finished it', 'Carry on later', 'I\u2019m stuck', 'Keep going'],
        cancelButtonIndex: 3,
      },
      (i) => {
        if (i === 0) finish('done');
        else if (i === 1) finish('later');
        else if (i === 2) finish('stuck');
      },
    );
  };

  const holdStart = () => {
    setHolding(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Animated.timing(fill, { toValue: 1, duration: HOLD_MS, easing: Easing.linear, useNativeDriver: false }).start();
    holdTimers.current = [
      setTimeout(() => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium), HOLD_MS * 0.4),
      setTimeout(() => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy), HOLD_MS * 0.75),
      setTimeout(() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
        holdEnd();
        askHow();
      }, HOLD_MS),
    ];
  };

  const holdEnd = () => {
    holdTimers.current.forEach(clearTimeout);
    holdTimers.current = [];
    setHolding(false);
    fill.stopAnimation();
    Animated.timing(fill, { toValue: 0, duration: 180, useNativeDriver: false }).start();
  };

  const park = () =>
    Alert.prompt('Park it', 'One line. It waits until your main goal is done.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Park',
        onPress: (t?: string) => {
          parkIdea(t ?? '');
          void Haptics.selectionAsync();
        },
      },
    ]);

  return (
    <Modal visible animationType="fade" presentationStyle="fullScreen" statusBarTranslucent>
      <View style={styles.screen}>
        <Text style={styles.kicker}>{target ? 'START BADLY' : 'FOCUS'}</Text>
        <Text style={styles.label} numberOfLines={3}>
          {active.label}
        </Text>

        <View style={styles.clockWrap}>
          <Animated.View
            style={[
              styles.glow,
              {
                opacity: breathe.interpolate({ inputRange: [0, 1], outputRange: [0.05, 0.16] }),
                transform: [{ scale: breathe.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.05] }) }],
              },
            ]}
          />
          <DotMatrix text={clock} dot={dot} color={C.white} offColor={C.dotOff} />
        </View>

        <Text style={styles.caption}>
          {target
            ? elapsed >= target
              ? 'Ten minutes done. Keep going while it\u2019s moving.'
              : 'Only the smallest piece. Ten minutes, then decide.'
            : 'Phone face down. One task. The minutes save themselves.'}
        </Text>

        <View style={styles.bottom}>
          <Pressable
            onPressIn={holdStart}
            onPressOut={holdEnd}
            accessibilityRole="button"
            accessibilityLabel="Press and hold to stop"
            style={styles.holdOuter}
          >
            <Animated.View
              style={[styles.holdFill, { width: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]}
            />
            <Text style={styles.holdText}>{holding ? 'Keep holding\u2026' : 'Hold to stop'}</Text>
          </Pressable>
          <GlassButton label="Park an idea" icon="tray.and.arrow.down" onPress={park} height={44} />
        </View>
      </View>
    </Modal>
  );
}

function formatElapsed(ms: number) {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000', paddingHorizontal: 32, paddingTop: 96, paddingBottom: 48 },
  kicker: { fontSize: 13, fontWeight: '600', letterSpacing: 1.2, color: C.muted },
  label: { marginTop: 10, fontSize: 26, fontWeight: '700', color: C.text, lineHeight: 32 },
  clockWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', width: 320, height: 320, borderRadius: 160, backgroundColor: '#FFFFFF' },
  caption: { fontSize: 15, lineHeight: 21, color: C.muted, textAlign: 'center', marginBottom: 28 },
  bottom: { gap: 14 },
  holdOuter: {
    height: 58,
    borderRadius: 29,
    borderWidth: 1,
    borderColor: C.cardBorder,
    backgroundColor: C.card,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  holdFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#3A3A3C' },
  holdText: { fontSize: 17, fontWeight: '600', color: C.text },
});
