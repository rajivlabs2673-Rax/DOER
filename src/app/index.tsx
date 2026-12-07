import { Host, List, RNHostView, Section, VStack } from '@expo/ui/swift-ui';
import { listRowBackground, listRowInsets, listStyle, scrollDismissesKeyboard } from '@expo/ui/swift-ui/modifiers';
import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Alert, Image, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { DotMatrix, dotMatrixWidth } from '../../components/DotMatrix';
import { GlassButton, GlassIconButton, Segmented } from '../../components/Glass';
import { ProgressRing } from '../../components/ProgressRing';
import { StatusBarFade } from '../../components/StatusBarFade';
import { Settings } from '../../components/Settings';
import { SmartPlan } from '../../components/SmartPlan';
import { NewTaskRow, TaskRows } from '../../components/TaskRows';
import { tapToDismiss } from '../../lib/keyboard';
import { refreshLock, useLock } from '../../lib/lockState';
import { LOCK_LENGTHS, updateSettings, useSettings } from '../../lib/settings';
import { useStreak } from '../../lib/streak';
import { syncNow } from '../../lib/sync';
import { progress as taskProgress, tasksFor, useTasks, useToday } from '../../lib/tasks';
import { C } from '../../lib/theme';
import Lock from '../../modules/app-blocker';

/** Side inset of an inset-grouped list, and the padding inside the countdown cell. */
const LIST_INSET = 16;
const CELL_PAD = 20;

const clear = [listRowBackground('clear'), listRowInsets({ top: 0, bottom: 0, leading: 0, trailing: 0 })];

export default function Home() {
  const { width } = useWindowDimensions();
  const { endsAt: lockEndsAt, startedAt: lockStartedAt } = useLock();
  const [now, setNow] = useState(() => Date.now());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const tasks = useTasks();
  const day = useToday();
  const todayTasks = tasksFor(tasks, day);
  const p = taskProgress(todayTasks);
  const streak = useStreak(day);
  const lockMinutes = useSettings().lockMinutes;
  const LOCK_MS = lockMinutes * 60_000;

  const locked = lockEndsAt !== null && lockEndsAt > now;
  // A lock started in the browser can be another length, so measure progress from its own start.
  const lockTotal =
    locked && lockStartedAt !== null && lockStartedAt < lockEndsAt! ? lockEndsAt! - lockStartedAt : LOCK_MS;
  const remaining = locked ? lockEndsAt! - now : LOCK_MS;
  const lockProgress = locked ? Math.min(1, Math.max(0, 1 - remaining / lockTotal)) : 0;

  useEffect(() => {
    if (lockEndsAt === null) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= lockEndsAt) {
        refreshLock();
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [lockEndsAt]);

  const lockNow = () => {
    Lock.startLock(lockMinutes * 60);
    refreshLock();
    setNow(Date.now());
    void syncNow(refreshLock);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  };

  const startPermanentBlock = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    const hours = lockMinutes / 60;
    Alert.alert(
      `Lock for ${hours} hours?`,
      'Your blocked apps and your browsers stay locked until the countdown ends. It can’t be stopped early.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: `Lock for ${hours} Hours`, style: 'destructive', onPress: lockNow },
      ],
    );
  };

  // Size the countdown dots so "0:00:00" fills the cell.
  const twoDigitHours = (locked ? lockTotal : LOCK_MS) >= 10 * 60 * 60 * 1000;
  const clock = formatCountdown(remaining, twoDigitHours);
  const clockSpace = width - LIST_INSET * 2 - CELL_PAD * 2;
  const clockDot = Math.floor((clockSpace / dotMatrixWidth(twoDigitHours ? '00:00:00' : '0:00:00', 10)) * 10 * 10) / 10;

  return (
    <View style={styles.screen} {...tapToDismiss}>
      <Host style={styles.screen} colorScheme="dark">
        <List modifiers={[listStyle('insetGrouped'), scrollDismissesKeyboard('never')]}>
          {/* Wordmark, status, settings */}
          <Section>
            <VStack modifiers={clear}>
              <RNHostView matchContents={{ vertical: true }}>
                <View style={styles.header}>
                  <Image source={require('../../assets/wordmark.png')} style={styles.wordmark} accessibilityLabel="DOER" />
                  <View style={styles.headerRight}>
                    <View style={[styles.badge, locked && styles.badgeLocked]}>
                      <View style={[styles.badgeDot, { backgroundColor: locked ? C.red : C.muted }]} />
                      <Text style={[styles.badgeText, locked && { color: C.text }]}>{locked ? 'LOCKED' : 'IDLE'}</Text>
                    </View>
                    <GlassIconButton icon="gearshape.fill" label="Settings" onPress={() => setSettingsOpen(true)} />
                  </View>
                </View>
              </RNHostView>
            </VStack>
          </Section>

          {/* Countdown */}
          <Section>
            <VStack modifiers={[listRowInsets({ top: CELL_PAD, bottom: CELL_PAD, leading: CELL_PAD, trailing: CELL_PAD })]}>
              <RNHostView matchContents={{ vertical: true }}>
                <View>
                  <Text style={styles.label}>{locked ? 'TIME LEFT' : 'LOCK LENGTH'}</Text>
                  <View style={styles.clock}>
                    <DotMatrix text={clock} dot={clockDot} color={locked ? C.white : C.dotIdle} offColor={C.dotOff} />
                  </View>
                  {locked ? (
                    <>
                      <View style={styles.track}>
                        <View style={[styles.fill, { width: `${lockProgress * 100}%` }]} />
                      </View>
                      <Text style={styles.caption}>{`Everything unlocks at ${formatTime(lockEndsAt!)}. Stay with it.`}</Text>
                    </>
                  ) : (
                    <>
                      <Segmented
                        options={LOCK_LENGTHS.map((m) => ({ id: String(m), name: `${m / 60}h` }))}
                        value={String(lockMinutes)}
                        onChange={(id) => updateSettings((s) => ({ ...s, lockMinutes: Number(id) }))}
                      />
                      <Text style={styles.caption}>The same length locks your browsers too.</Text>
                    </>
                  )}
                </View>
              </RNHostView>
            </VStack>
          </Section>

          {/* Main action */}
          <Section>
            <VStack modifiers={clear}>
              <RNHostView matchContents={{ vertical: true }}>
                <View>
                  <GlassButton
                    label={locked ? 'Permanent Blocker On' : 'Start Permanent Blocker'}
                    icon={locked ? 'lock.fill' : 'lock.badge.clock.fill'}
                    prominent={!locked}
                    disabled={locked}
                    onPress={startPermanentBlock}
                    height={58}
                  />
                  <Text style={styles.note}>
                    {locked
                      ? 'Opening a blocked app brings you back here until the countdown ends.'
                      : `Locks your blocked apps and browsers for ${lockMinutes / 60} hours. It can’t be stopped early.`}
                  </Text>
                </View>
              </RNHostView>
            </VStack>
          </Section>

          {/* Today */}
          <Section title="Today">
            <VStack>
              <RNHostView matchContents={{ vertical: true }}>
                <View style={styles.todayHead}>
                  <ProgressRing pct={p.pct} size={58} stroke={5} label={todayTasks.length ? `${p.pct}%` : '–'} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.todayCount}>
                      {todayTasks.length === 0
                        ? 'Plan what you’ll get done'
                        : p.pct === 100
                          ? 'All done. Good to go.'
                          : `${p.done} of ${todayTasks.length} done`}
                    </Text>
                    {streak.count > 0 && (
                      <View style={styles.streak}>
                        <SymbolView name="flame.fill" size={13} tintColor={streak.todayDone ? '#FF9F0A' : C.muted} />
                        <Text style={[styles.streakText, streak.todayDone && { color: '#FF9F0A' }]}>
                          {streak.count}-day streak
                        </Text>
                      </View>
                    )}
                  </View>
                </View>
              </RNHostView>
            </VStack>
            <TaskRows tasks={todayTasks} day={day} />
            <NewTaskRow day={day} placeholder="New to-do" onVoice={() => setVoiceOpen(true)} />
          </Section>
        </List>
      </Host>
      <StatusBarFade />
      <SmartPlan visible={voiceOpen} onClose={() => setVoiceOpen(false)} today={day} />
      <Settings
        visible={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        lockedUntil={locked ? lockEndsAt : null}
        onLockChanged={refreshLock}
      />
    </View>
  );
}

/** "4:59:59", or "11:59:59" / "09:59:59" for locks of 10 hours or more (same width all the way down). */
function formatCountdown(ms: number, twoDigitHours: boolean) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = String(Math.floor(total / 3600)).padStart(twoDigitHours ? 2 : 1, '0');
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatTime(ms: number) {
  return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
    paddingHorizontal: 4,
  },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  wordmark: { width: 160, height: (160 * 246) / 712 },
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
  badgeText: { fontSize: 12, fontWeight: '600', color: C.muted },
  label: { fontSize: 13, fontWeight: '500', color: C.muted },
  clock: { alignItems: 'center', marginTop: 22, marginBottom: 24 },
  track: { height: 4, borderRadius: 2, backgroundColor: C.dotOff, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: C.white },
  caption: { marginTop: 14, fontSize: 15, color: C.muted, lineHeight: 20 },
  note: {
    marginTop: 12,
    marginHorizontal: 12,
    fontSize: 13,
    lineHeight: 18,
    color: C.muted,
    textAlign: 'center',
  },
  todayHead: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 4 },
  todayCount: { fontSize: 17, fontWeight: '600', color: C.text },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 },
  streakText: { fontSize: 13, fontWeight: '500', color: C.muted },
});
