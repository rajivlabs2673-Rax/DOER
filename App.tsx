import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  AppState,
  LayoutAnimation,
  Linking,
  Pressable,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { DotMatrix, dotMatrixWidth } from './components/DotMatrix';
import Lock from './modules/app-blocker';

const LOCK_HOURS = 5;
const LOCK_MS = LOCK_HOURS * 60 * 60 * 1000;

const C = {
  bg: '#141414',
  card: '#1E1E1E',
  cardBorder: '#2A2A2A',
  dotOff: '#262626',
  dotIdle: '#5C5C5C',
  white: '#FFFFFF',
  text: '#F2F2F2',
  muted: '#8A8A8A',
  faint: '#4A4A4A',
  red: '#FF453A',
};

const MONO = 'Menlo';

const SETUP_STEPS = [
  'Open Shortcuts › Automation › +',
  'Tap App, pick the apps to block, choose “Is Opened” and “Run Immediately”',
  'Add the action “Is DOER Locked?”',
  'Add “If” › Is DOER Locked? is Yes',
  'Inside the If, add “Open App” › DOER',
];

export default function App() {
  const { width } = useWindowDimensions();
  const [lockEndsAt, setLockEndsAt] = useState<number | null>(() => Lock.getLockEndsAt());
  const [now, setNow] = useState(() => Date.now());
  const [showSetup, setShowSetup] = useState(false);

  const locked = lockEndsAt !== null && lockEndsAt > now;
  const remaining = locked ? lockEndsAt! - now : LOCK_MS;
  const progress = locked ? Math.min(1, Math.max(0, 1 - remaining / LOCK_MS)) : 0;

  const refresh = useCallback(() => {
    setLockEndsAt(Lock.getLockEndsAt());
    setNow(Date.now());
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);

  useEffect(() => {
    if (lockEndsAt === null) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= lockEndsAt) {
        refresh();
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [lockEndsAt, refresh]);

  const startPermanentBlock = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(
      'Start Permanent Blocker?',
      `Your blocked apps will be locked for ${LOCK_HOURS} hours.\n\nThis can’t be stopped early.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: `Lock for ${LOCK_HOURS} Hours`,
          style: 'destructive',
          onPress: () => {
            setLockEndsAt(Lock.startLock(LOCK_HOURS * 60 * 60));
            setNow(Date.now());
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          },
        },
      ],
    );
  };

  const toggleSetup = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setShowSetup((v) => !v);
  };

  // Size the countdown dots so "0:00:00" fills the card.
  const clock = formatCountdown(remaining);
  const clockSpace = width - 32 - 48;
  const clockDot = Math.floor((clockSpace / dotMatrixWidth('0:00:00', 10)) * 10 * 10) / 10;

  return (
    <>
      <StatusBar style="light" />
      <ScrollView
        style={styles.screen}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
      >
        {/* Wordmark */}
        <View style={styles.header}>
          <Image
            source={require('./assets/wordmark.png')}
            style={styles.wordmark}
            accessibilityLabel="DOER"
          />
          <View style={[styles.badge, locked && styles.badgeLocked]}>
            <View style={[styles.badgeDot, { backgroundColor: locked ? C.red : C.muted }]} />
            <Text style={[styles.badgeText, locked && { color: C.text }]}>
              {locked ? 'LOCKED' : 'IDLE'}
            </Text>
          </View>
        </View>

        {/* Countdown */}
        <View style={styles.card}>
          <Text style={styles.label}>{locked ? 'TIME LEFT' : 'LOCK LENGTH'}</Text>
          <View style={styles.clock}>
            <DotMatrix
              text={clock}
              dot={clockDot}
              color={locked ? C.white : C.dotIdle}
              offColor={C.dotOff}
            />
          </View>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${progress * 100}%` }]} />
          </View>
          <Text style={styles.caption}>
            {locked
              ? `Apps unlock at ${formatTime(lockEndsAt!)}. Stay with it.`
              : 'Ready when you are.'}
          </Text>
        </View>

        {/* Main action */}
        <Pressable
          onPress={startPermanentBlock}
          disabled={locked}
          style={({ pressed }) => [
            styles.button,
            locked && styles.buttonLocked,
            pressed && { opacity: 0.8, transform: [{ scale: 0.98 }] },
          ]}
        >
          <SymbolView
            name={locked ? 'lock.fill' : 'lock.badge.clock.fill'}
            size={20}
            tintColor={locked ? C.muted : '#000000'}
          />
          <Text style={[styles.buttonText, locked && { color: C.muted }]}>
            {locked ? 'Permanent Blocker On' : 'Start Permanent Blocker'}
          </Text>
        </Pressable>
        <Text style={styles.note}>
          {locked
            ? 'Opening a blocked app brings you back here until the countdown ends.'
            : `Locks your blocked apps for ${LOCK_HOURS} hours. It can’t be stopped early.`}
        </Text>

        {/* Setup guide */}
        <View style={[styles.card, styles.setupCard]}>
          <Pressable onPress={toggleSetup} style={styles.setupHeader}>
            <SymbolView name="square.stack.3d.up.fill" size={18} tintColor={C.muted} />
            <Text style={styles.setupTitle}>Choose apps to block</Text>
            <SymbolView
              name={showSetup ? 'chevron.up' : 'chevron.down'}
              size={13}
              tintColor={C.muted}
            />
          </Pressable>
          {showSetup && (
            <View style={styles.steps}>
              {SETUP_STEPS.map((step, i) => (
                <View key={step} style={styles.step}>
                  <Text style={styles.stepNumber}>{String(i + 1).padStart(2, '0')}</Text>
                  <Text style={styles.stepText}>{step}</Text>
                </View>
              ))}
              <Pressable
                onPress={() => Linking.openURL('shortcuts://')}
                style={({ pressed }) => [styles.linkButton, pressed && { opacity: 0.7 }]}
              >
                <Text style={styles.linkText}>Open Shortcuts</Text>
                <SymbolView name="arrow.up.forward" size={13} tintColor={C.text} />
              </Pressable>
            </View>
          )}
        </View>
      </ScrollView>
    </>
  );
}

function formatCountdown(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.min(9, Math.floor(total / 3600));
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatTime(ms: number) {
  return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 16, paddingBottom: 48 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    marginBottom: 28,
    paddingHorizontal: 4,
  },
  wordmark: { width: 172, height: (172 * 246) / 712 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  badgeLocked: { borderColor: '#5A1F1B', backgroundColor: '#2A1513' },
  badgeDot: { width: 6, height: 6, borderRadius: 3 },
  badgeText: { fontFamily: MONO, fontSize: 11, letterSpacing: 1.5, color: C.muted },
  card: {
    backgroundColor: C.card,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.cardBorder,
    padding: 24,
  },
  label: { fontFamily: MONO, fontSize: 11, letterSpacing: 2, color: C.muted },
  clock: { alignItems: 'center', marginTop: 22, marginBottom: 24 },
  track: { height: 4, borderRadius: 2, backgroundColor: C.dotOff, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: C.white },
  caption: { marginTop: 14, fontSize: 15, color: C.muted, lineHeight: 20 },
  button: {
    marginTop: 20,
    height: 58,
    borderRadius: 29,
    backgroundColor: C.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  buttonLocked: { backgroundColor: C.card, borderWidth: 1, borderColor: C.cardBorder },
  buttonText: { fontSize: 17, fontWeight: '600', color: '#000000' },
  note: {
    marginTop: 12,
    marginHorizontal: 12,
    fontSize: 13,
    lineHeight: 18,
    color: C.muted,
    textAlign: 'center',
  },
  setupCard: { marginTop: 32, paddingVertical: 4, paddingHorizontal: 20 },
  setupHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
  setupTitle: { flex: 1, fontSize: 16, fontWeight: '500', color: C.text },
  steps: { paddingBottom: 18, gap: 14 },
  step: { flexDirection: 'row', gap: 14 },
  stepNumber: { fontFamily: MONO, fontSize: 13, color: C.faint, marginTop: 2 },
  stepText: { flex: 1, fontSize: 15, lineHeight: 21, color: C.text },
  linkButton: {
    marginTop: 4,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: '#2A2A2A',
  },
  linkText: { fontSize: 14, fontWeight: '500', color: C.text },
});
