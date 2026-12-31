import { Host, List, RNHostView, Section, VStack } from '@expo/ui/swift-ui';
import { listRowBackground, listRowInsets, listStyle, scrollDismissesKeyboard } from '@expo/ui/swift-ui/modifiers';
import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { ActionSheetIOS, Alert, Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { DotMatrix, dotMatrixWidth } from '../../components/DotMatrix';
import { GlassButton, GlassIconButton, Segmented } from '../../components/Glass';
import { StatusBarFade } from '../../components/StatusBarFade';
import { Settings } from '../../components/Settings';
import { SmartPlan } from '../../components/SmartPlan';
import { NewTaskRow, TaskRows } from '../../components/TaskRows';
import { startFocus } from '../../lib/focus';
import { daysBetween, goals, isMust, mainGoal, nextDate, plan } from '../../lib/goals';
import {
  GYM_TARGET,
  SESSION_CHOICES,
  clearHabit,
  habits,
  isGymSession,
  logFor,
  logHabit,
  sessionFor,
  setSplitDay,
  useSplit,
  weekOf,
} from '../../lib/habits';
import { tapToDismiss } from '../../lib/keyboard';
import { refreshLock, useLock } from '../../lib/lockState';
import { LOCK_LENGTHS, updateSettings, useSettings } from '../../lib/settings';
import { useStreak } from '../../lib/streak';
import { syncNow } from '../../lib/sync';
import { deleteTask, tasksFor, useTasks, useToday, type Task } from '../../lib/tasks';
import { C } from '../../lib/theme';
import Lock from '../../modules/app-blocker';

/**
 * Today: your main goal and its next date, Start Focus, must-dos from your plan, your own to-dos,
 * gym and run, and the lock.
 */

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
  const streak = useStreak(day);
  const goalList = goals.useLive();
  const items = plan.useLive();
  const habitLogs = habits.useLive();
  const split = useSplit();
  const main = mainGoal(goalList);
  const next = main ? nextDate(items, main.id, day) : null;

  // Must-dos first (daily minimum in plan order, then the plan's next task), then your own.
  const order = new Map(items.map((i) => [i.id, i.position]));
  const must = todayTasks
    .filter(isMust)
    .sort((a, b) => Number(b.id.startsWith('daily-')) - Number(a.id.startsWith('daily-')) || (order.get(a.planItemId ?? '') ?? 1e9) - (order.get(b.planItemId ?? '') ?? 1e9));
  const mine = todayTasks.filter((t) => !isMust(t));
  const votes = todayTasks.filter((t) => t.done).length;
  const pushed = todayTasks.filter((t) => !t.done && t.pushCount >= 3);
  const nextUp = must.find((t) => !t.done) ?? mine.find((t) => !t.done) ?? null;
  const hour = new Date(now).getHours();
  const lateNight = hour >= 1 && hour < 5;

  const session = sessionFor(split, day);
  const gymToday = logFor(habitLogs, 'gym', day);
  const runToday = logFor(habitLogs, 'run', day);
  const week = weekOf(day);
  const gymDone = week.filter((d) => logFor(habitLogs, 'gym', d)).length;

  const focusOn = (t: Task | null, targetMinutes: number | null = null) => {
    if (!t) {
      Alert.alert('Nothing left today', 'Add a to-do, or open Goals and pick the next task.');
      return;
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    startFocus({ taskId: t.id, goalId: t.goalId, label: t.text, targetMinutes });
  };

  const toggleGym = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (gymToday) clearHabit('gym', day);
    else {
      logHabit('gym', day, 0, session ?? '');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  };

  const changeSession = () => {
    const [y, m, d] = day.split('-').map(Number) as [number, number, number];
    const weekday = new Date(y, m - 1, d, 12).getDay();
    const options = [...SESSION_CHOICES, 'Rest day', 'Cancel'];
    ActionSheetIOS.showActionSheetWithOptions(
      { title: 'Session for this weekday', options, cancelButtonIndex: options.length - 1 },
      (i) => {
        if (i === options.length - 1) return;
        void Haptics.selectionAsync();
        setSplitDay(weekday, i === options.length - 2 ? null : options[i]!);
      },
    );
  };

  const logRun = () => {
    const mins = [20, 25, 30, 45, 60];
    const options = [...mins.map((n) => `${n} minutes`), ...(runToday ? ['Clear today\u2019s run'] : []), 'Cancel'];
    ActionSheetIOS.showActionSheetWithOptions(
      { title: 'Today\u2019s run', options, cancelButtonIndex: options.length - 1, destructiveButtonIndex: runToday ? mins.length : undefined },
      (i) => {
        if (i < mins.length) {
          logHabit('run', day, mins[i]!);
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } else if (runToday && i === mins.length) clearHabit('run', day);
      },
    );
  };

  const handlePushed = (t: Task) =>
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: `Pushed ${t.pushCount} times`,
        message: t.text,
        options: ['Do 10 minutes now', 'Split it smaller', 'Drop it', 'Cancel'],
        cancelButtonIndex: 3,
        destructiveButtonIndex: 2,
      },
      (i) => {
        if (i === 0) focusOn(t, 10);
        if (i === 1)
          Alert.alert('Split it smaller', 'Press and hold the to-do, then Add Sub-to-do for the first small piece.');
        if (i === 2) deleteTask(t.id);
      },
    );
  const lockMinutes = useSettings().lockMinutes;
  const LOCK_MS = lockMinutes * 60_000;

  const locked = lockEndsAt !== null && lockEndsAt > now;
  // A lock started in the browser can be another length, so measure progress from its own start.
  const lockTotal =
    locked && lockStartedAt !== null && lockStartedAt < lockEndsAt! ? lockEndsAt! - lockStartedAt : LOCK_MS;
  const remaining = locked ? lockEndsAt! - now : LOCK_MS;
  const lockProgress = locked ? Math.min(1, Math.max(0, 1 - remaining / lockTotal)) : 0;

  // Keep the clock fresh for the late-night line, even with no lock running.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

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

          {lateNight && (
            <Section>
              <VStack modifiers={clear}>
                <RNHostView matchContents={{ vertical: true }}>
                  <View style={styles.night}>
                    <SymbolView name="moon.zzz.fill" size={20} tintColor={C.text} />
                    <Text style={styles.nightText}>It\u2019s past 1 AM. Sleep. The next task waits for tomorrow.</Text>
                  </View>
                </RNHostView>
              </VStack>
            </Section>
          )}

          {/* Main goal, next fixed date, votes */}
          <Section>
            <VStack modifiers={[listRowInsets({ top: CELL_PAD, bottom: CELL_PAD, leading: CELL_PAD, trailing: CELL_PAD })]}>
              <RNHostView matchContents={{ vertical: true }}>
                <View>
                  <Text style={styles.label}>{main ? main.title.toUpperCase() : 'NO MAIN GOAL YET'}</Text>
                  <Text style={styles.strip}>
                    {next
                      ? daysBetween(day, next.date) === 0
                        ? `${next.phase} is today`
                        : `${next.phase} in ${daysBetween(day, next.date)} day${daysBetween(day, next.date) === 1 ? '' : 's'}`
                      : main?.deadline
                        ? `${daysBetween(day, main.deadline)} days left`
                        : 'Open Goals to set one'}
                  </Text>
                  <View style={styles.stats}>
                    <Text style={styles.stat}>
                      <Text style={styles.statNum}>{votes}</Text> {votes === 1 ? 'vote' : 'votes'} today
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
          </Section>

          {/* Start focus */}
          <Section>
            <VStack modifiers={clear}>
              <RNHostView matchContents={{ vertical: true }}>
                <View>
                  <GlassButton
                    label={nextUp ? 'Start Focus' : 'All Done Today'}
                    icon={nextUp ? 'play.fill' : 'checkmark'}
                    prominent={!!nextUp}
                    disabled={!nextUp}
                    onPress={() => focusOn(nextUp)}
                    height={58}
                  />
                  {nextUp && (
                    <View style={styles.focusRow}>
                      <Text style={styles.note} numberOfLines={1}>
                        {`On: ${nextUp.text}`}
                      </Text>
                      <Pressable onPress={() => focusOn(nextUp, 10)} hitSlop={8} accessibilityRole="button">
                        <Text style={styles.link}>Start badly (10 min)</Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              </RNHostView>
            </VStack>
          </Section>

          {/* Must do */}
          <Section title="Must do">
            {must.length === 0 && (
              <VStack>
                <RNHostView matchContents={{ vertical: true }}>
                  <Text style={styles.empty}>Your plan\u2019s tasks show up here.</Text>
                </RNHostView>
              </VStack>
            )}
            <TaskRows tasks={must} day={day} />
          </Section>

          {pushed.length > 0 && (
            <Section title="Pushed again">
              <VStack>
                <RNHostView matchContents={{ vertical: true }}>
                  <View style={{ gap: 10 }}>
                    {pushed.map((t) => (
                      <Pressable key={t.id} onPress={() => handlePushed(t)} style={styles.pushedRow} accessibilityRole="button">
                        <View style={styles.pushedBadge}>
                          <Text style={styles.pushedBadgeText}>{t.pushCount}\u00d7</Text>
                        </View>
                        <Text style={styles.pushedText} numberOfLines={2}>
                          {t.text}
                        </Text>
                        <SymbolView name="chevron.right" size={13} tintColor={C.muted} />
                      </Pressable>
                    ))}
                  </View>
                </RNHostView>
              </VStack>
            </Section>
          )}

          {/* Your own to-dos */}
          <Section title="Mine">
            <TaskRows tasks={mine} day={day} />
            <NewTaskRow day={day} placeholder="New to-do" onVoice={() => setVoiceOpen(true)} />
          </Section>

          {/* Gym and run */}
          <Section title="Body">
            <VStack>
              <RNHostView matchContents={{ vertical: true }}>
                <View style={styles.bodyRow}>
                  <Pressable onPress={toggleGym} onLongPress={changeSession} style={[styles.bodyCard, gymToday && styles.bodyCardDone]} accessibilityRole="button" accessibilityHint="Press and hold to change this weekday\u2019s session">
                    <Text style={styles.bodyKicker}>GYM \u00b7 {gymDone}/{GYM_TARGET} THIS WEEK</Text>
                    <Text style={styles.bodyTitle}>{isGymSession(session) ? session : session ?? 'Rest day'}</Text>
                    <View style={styles.weekDots}>
                      {week.map((d) => {
                        const done = !!logFor(habitLogs, 'gym', d);
                        const planned = isGymSession(sessionFor(split, d));
                        return (
                          <View
                            key={d}
                            style={[
                              styles.weekDot,
                              planned && styles.weekDotPlanned,
                              done && styles.weekDotDone,
                              d === day && styles.weekDotToday,
                            ]}
                          />
                        );
                      })}
                    </View>
                    <Text style={styles.bodySub}>{gymToday ? 'Done. Tap to undo.' : 'Tap when you\u2019re done.'}</Text>
                  </Pressable>
                  <Pressable onPress={logRun} style={[styles.bodyCard, runToday && styles.bodyCardDone]} accessibilityRole="button">
                    <Text style={styles.bodyKicker}>RUN \u00b7 20 TO 30 MIN</Text>
                    <Text style={styles.bodyTitle}>{runToday ? `${runToday.minutes} min` : 'Not yet'}</Text>
                    <Text style={styles.bodySub}>{runToday ? 'Logged. Tap to change.' : 'Tap to log today\u2019s run.'}</Text>
                  </Pressable>
                </View>
              </RNHostView>
            </VStack>
          </Section>

          {/* Lock */}
          <Section title="Lock">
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
  night: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 16, backgroundColor: '#1C1C2E' },
  nightText: { flex: 1, fontSize: 15, fontWeight: '600', color: C.text, lineHeight: 20 },
  strip: { marginTop: 6, fontSize: 24, fontWeight: '700', color: C.text },
  stats: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 10 },
  stat: { fontSize: 14, color: C.muted },
  statNum: { fontWeight: '700', color: C.text },
  focusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, marginHorizontal: 12, gap: 12 },
  link: { fontSize: 13, fontWeight: '600', color: C.text },
  empty: { fontSize: 15, color: C.muted, paddingVertical: 4 },
  pushedRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 2 },
  pushedBadge: { minWidth: 30, paddingHorizontal: 6, height: 22, borderRadius: 11, backgroundColor: '#3A1513', alignItems: 'center', justifyContent: 'center' },
  pushedBadgeText: { fontSize: 12, fontWeight: '700', color: C.red },
  pushedText: { flex: 1, fontSize: 15, color: C.text },
  bodyRow: { flexDirection: 'row', gap: 10, paddingVertical: 4 },
  bodyCard: { flex: 1, padding: 14, borderRadius: 14, backgroundColor: C.input, borderWidth: 1, borderColor: C.cardBorder },
  bodyCardDone: { borderColor: '#1F5130', backgroundColor: '#0F2216' },
  bodyKicker: { fontSize: 11, fontWeight: '600', letterSpacing: 0.6, color: C.muted },
  bodyTitle: { marginTop: 6, fontSize: 20, fontWeight: '700', color: C.text },
  bodySub: { marginTop: 8, fontSize: 12, color: C.muted },
  weekDots: { flexDirection: 'row', gap: 5, marginTop: 10 },
  weekDot: { width: 9, height: 9, borderRadius: 4.5, backgroundColor: C.dotOff },
  weekDotPlanned: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: C.dotIdle },
  weekDotDone: { backgroundColor: C.green, borderWidth: 0 },
  weekDotToday: { transform: [{ scale: 1.25 }] },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 },
  streakText: { fontSize: 13, fontWeight: '500', color: C.muted },
});
