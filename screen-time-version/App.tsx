import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  AppState,
  PlatformColor,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import AppBlocker, {
  type AuthorizationStatus,
  type SelectionSummary,
  SelectedAppsView,
} from './modules/app-blocker';

const ROW_HEIGHT = 44;
const LOCK_HOURS = 5;

export default function App() {
  const [auth, setAuth] = useState<AuthorizationStatus>(() => AppBlocker.getAuthorizationStatus());
  const [summary, setSummary] = useState<SelectionSummary>(() => AppBlocker.getSelectionSummary());
  const [blocking, setBlocking] = useState(() => AppBlocker.isBlocking());
  const [lockEndsAt, setLockEndsAt] = useState<number | null>(() => AppBlocker.getLockEndsAt());
  const [now, setNow] = useState(() => Date.now());
  const [revision, setRevision] = useState(0);

  const locked = lockEndsAt !== null && lockEndsAt > now;

  const refresh = useCallback(() => {
    setAuth(AppBlocker.getAuthorizationStatus());
    setSummary(AppBlocker.getSelectionSummary());
    setLockEndsAt(AppBlocker.getLockEndsAt()); // also unblocks if the time is up
    setBlocking(AppBlocker.isBlocking());
    setNow(Date.now());
    setRevision((r) => r + 1);
  }, []);

  // Permission can be revoked in Settings, and the lock can run out, while the app is closed.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);

  // Countdown tick. When it reaches zero, the native side lifts the block.
  useEffect(() => {
    if (lockEndsAt === null) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= lockEndsAt) refresh();
    }, 1000);
    return () => clearInterval(id);
  }, [lockEndsAt, refresh]);

  const requestAccess = async () => {
    try {
      setAuth(await AppBlocker.requestAuthorization());
    } catch {
      Alert.alert(
        'Screen Time Access Needed',
        'App Blocker uses Screen Time to block apps. You can allow it in Settings › Screen Time.',
      );
      setAuth(AppBlocker.getAuthorizationStatus());
    }
  };

  const chooseApps = async () => {
    if (locked) return;
    try {
      setSummary(await AppBlocker.presentPicker());
      setRevision((r) => r + 1);
    } catch (e) {
      Alert.alert('Could not open app picker', String(e));
    }
  };

  const askToChooseApps = () =>
    Alert.alert('No Apps Selected', 'Choose at least one app to block first.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Choose Apps', onPress: chooseApps },
    ]);

  const toggleBlocking = (on: boolean) => {
    if (on) {
      if (!AppBlocker.startBlocking()) return askToChooseApps();
    } else if (!AppBlocker.stopBlocking()) {
      Alert.alert('Locked', 'Permanent Blocker is on. Wait for the countdown to finish.');
    }
    setBlocking(AppBlocker.isBlocking());
  };

  const startPermanentBlock = () => {
    if (summary.total === 0) return askToChooseApps();
    Alert.alert(
      'Turn On Permanent Blocker?',
      `${describe(summary)} will be blocked for ${LOCK_HOURS} hours.\n\nYou can’t unblock them or change your selection until the countdown ends. This can’t be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: `Block for ${LOCK_HOURS} Hours`,
          style: 'destructive',
          onPress: () => {
            const endsAt = AppBlocker.startPermanentBlock(LOCK_HOURS * 60 * 60);
            if (endsAt === null) return askToChooseApps();
            setLockEndsAt(endsAt);
            setBlocking(AppBlocker.isBlocking());
            setNow(Date.now());
          },
        },
      ],
    );
  };

  return (
    <>
      <StatusBar style="auto" />
      <ScrollView
        style={styles.screen}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
      >
        <Text style={styles.largeTitle}>App Blocker</Text>

        {auth === 'approved' ? (
          <>
            {/* Status */}
            <View style={styles.group}>
              <View style={styles.hero}>
                <SymbolView
                  name={locked ? 'lock.fill' : blocking ? 'lock.shield.fill' : 'lock.open.fill'}
                  size={56}
                  tintColor={blocking ? PlatformColor('systemRed') : PlatformColor('systemGray')}
                  type="hierarchical"
                />
                {locked ? (
                  <>
                    <Text style={styles.countdown}>{formatCountdown(lockEndsAt! - now)}</Text>
                    <Text style={styles.heroSubtitle}>
                      {describe(summary)} locked until {formatTime(lockEndsAt!)}
                    </Text>
                  </>
                ) : (
                  <>
                    <Text style={styles.heroTitle}>{blocking ? 'Blocking On' : 'Blocking Off'}</Text>
                    <Text style={styles.heroSubtitle}>
                      {blocking
                        ? `${describe(summary)} blocked`
                        : summary.total > 0
                          ? `${describe(summary)} ready to block`
                          : 'No apps selected yet'}
                    </Text>
                  </>
                )}
              </View>
              <Separator />
              <View style={styles.row}>
                <Text style={[styles.rowLabel, locked && styles.disabled]}>Block Apps</Text>
                <Switch value={blocking} onValueChange={toggleBlocking} disabled={locked} />
              </View>
            </View>

            {/* Selection */}
            <Text style={styles.sectionHeader}>BLOCKED APPS</Text>
            <View style={styles.group}>
              {summary.total > 0 && (
                <SelectedAppsView
                  revision={revision}
                  style={{ height: summary.total * (ROW_HEIGHT + StyleSheet.hairlineWidth) }}
                />
              )}
              <Pressable
                onPress={chooseApps}
                disabled={locked}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
              >
                <Text style={[styles.rowAction, locked && styles.disabled]}>
                  {summary.total > 0 ? 'Edit Apps…' : 'Choose Apps…'}
                </Text>
                <SymbolView
                  name={locked ? 'lock.fill' : 'chevron.right'}
                  size={14}
                  tintColor={PlatformColor('tertiaryLabel')}
                />
              </Pressable>
            </View>
            <Text style={styles.sectionFooter}>
              Blocked apps show a Screen Time shield when opened.
            </Text>

            {/* Permanent Blocker */}
            <Text style={styles.sectionHeader}>PERMANENT BLOCKER</Text>
            <View style={styles.group}>
              <Pressable
                onPress={startPermanentBlock}
                disabled={locked}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
              >
                <View style={styles.rowLeft}>
                  <SymbolView
                    name="lock.badge.clock.fill"
                    size={22}
                    tintColor={PlatformColor(locked ? 'systemGray' : 'systemRed')}
                  />
                  <Text style={[styles.rowDestructive, locked && styles.disabled]}>
                    Permanent Blocker
                  </Text>
                </View>
                {locked && (
                  <Text style={styles.rowValue}>{formatCountdown(lockEndsAt! - now)}</Text>
                )}
              </Pressable>
            </View>
            <Text style={styles.sectionFooter}>
              {locked
                ? 'Your apps unblock automatically when the countdown ends. If the app is closed then, they unblock the next time you open it.'
                : `Blocks your selected apps for ${LOCK_HOURS} hours. Once it starts, it can’t be turned off until the countdown ends.`}
            </Text>
          </>
        ) : (
          <>
            <View style={styles.group}>
              <View style={styles.hero}>
                <SymbolView
                  name="hourglass"
                  size={56}
                  tintColor={PlatformColor('systemIndigo')}
                  type="hierarchical"
                />
                <Text style={styles.heroTitle}>Allow Screen Time Access</Text>
                <Text style={styles.heroSubtitle}>
                  App Blocker uses Apple’s Screen Time to block the apps you choose. Your app list
                  never leaves this device.
                </Text>
              </View>
              <Separator />
              <Pressable
                onPress={requestAccess}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
              >
                <Text style={styles.rowAction}>Continue</Text>
              </Pressable>
            </View>
            {auth === 'denied' && (
              <Text style={styles.sectionFooter}>
                Access was denied. Tap Continue to ask again, or allow it in Settings › Screen Time.
              </Text>
            )}
          </>
        )}
      </ScrollView>
    </>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

function describe({ apps, categories, websites }: SelectionSummary) {
  const parts = [
    apps && plural(apps, 'app'),
    categories && plural(categories, 'category', 'categories'),
    websites && plural(websites, 'website'),
  ].filter(Boolean);
  return parts.join(', ');
}

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

function formatCountdown(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatTime(ms: number) {
  return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: PlatformColor('systemGroupedBackground') },
  content: { paddingHorizontal: 16, paddingBottom: 40 },
  largeTitle: {
    fontSize: 34,
    fontWeight: '700',
    color: PlatformColor('label'),
    marginTop: 8,
    marginBottom: 16,
    marginLeft: 4,
  },
  group: {
    backgroundColor: PlatformColor('secondarySystemGroupedBackground'),
    borderRadius: 12,
    overflow: 'hidden',
  },
  hero: { alignItems: 'center', paddingVertical: 28, paddingHorizontal: 20, gap: 8 },
  heroTitle: { fontSize: 22, fontWeight: '700', color: PlatformColor('label'), marginTop: 4 },
  heroSubtitle: {
    fontSize: 15,
    color: PlatformColor('secondaryLabel'),
    textAlign: 'center',
    lineHeight: 20,
  },
  countdown: {
    fontSize: 44,
    fontWeight: '700',
    color: PlatformColor('label'),
    fontVariant: ['tabular-nums'],
    marginTop: 4,
  },
  row: {
    minHeight: ROW_HEIGHT,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowPressed: { backgroundColor: PlatformColor('systemGray5') },
  rowLabel: { fontSize: 17, color: PlatformColor('label') },
  rowAction: { fontSize: 17, color: PlatformColor('link') },
  rowDestructive: { fontSize: 17, color: PlatformColor('systemRed') },
  rowValue: {
    fontSize: 17,
    color: PlatformColor('secondaryLabel'),
    fontVariant: ['tabular-nums'],
  },
  disabled: { color: PlatformColor('tertiaryLabel') },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: PlatformColor('separator'),
    marginLeft: 16,
  },
  sectionHeader: {
    fontSize: 13,
    color: PlatformColor('secondaryLabel'),
    marginTop: 28,
    marginBottom: 6,
    marginLeft: 16,
  },
  sectionFooter: {
    fontSize: 13,
    color: PlatformColor('secondaryLabel'),
    marginTop: 6,
    marginHorizontal: 16,
    lineHeight: 18,
  },
});
