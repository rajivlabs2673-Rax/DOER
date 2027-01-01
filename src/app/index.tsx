import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { ActionSheetIOS, Alert, Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { BodySection } from '../../components/BodySection';
import { DotMatrix, dotMatrixWidth } from '../../components/DotMatrix';
import { GlassButton, GlassIconButton, Segmented } from '../../components/Glass';
import { MyDayCard } from '../../components/MyDayCard';
import { Bar, Card, GUTTER, Page, SectionTitle, TextButton } from '../../components/Page';
import { ProgressRing } from '../../components/ProgressRing';
import { Settings } from '../../components/Settings';
import { SmartPlan } from '../../components/SmartPlan';
import { NewTaskRow, TaskRows } from '../../components/TaskRows';
import { daysLeft, longDate } from '../../lib/dates';
import { startFocus } from '../../lib/focus';
import { goals, isMust, mainGoal, plan, planGroups } from '../../lib/goals';
import { refreshLock, useLock } from '../../lib/lockState';
import { bedtimeAt, useMyDay } from '../../lib/myDay';
import { LOCK_LENGTHS, updateSettings, useSettings } from '../../lib/settings';
import { useStreak } from '../../lib/streak';
import { syncNow } from '../../lib/sync';
import { deleteTask, progress, tasksFor, useTasks, useToday, type Task } from '../../lib/tasks';
import { C } from '../../lib/theme';
import Lock from '../../modules/app-blocker';

/**
 * Today: your main goal and its next date, Start Focus, must-dos from your plan, your own to-dos,
 * gym and run, and the lock.
 */

/** Padding inside a card. */
const CARD_PAD = 20;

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
  const main = mainGoal(goalList);
  // The next exam or phase that still has work in it, otherwise the goal's own deadline.
  const next = main ? (planGroups(items, main.id).find((g) => g.due && g.due >= day && g.left > 0) ?? null) : null;

  // Must-dos first (daily minimum in plan order, then the plan's next task), then your own.
  const order = new Map(items.map((i) => [i.id, i.position]));
  const must = todayTasks
    .filter(isMust)
    .sort((a, b) => Number(b.id.startsWith('daily-')) - Number(a.id.startsWith('daily-')) || (order.get(a.planItemId ?? '') ?? 1e9) - (order.get(b.planItemId ?? '') ?? 1e9));
  const mine = todayTasks.filter((t) => !isMust(t));
  const p = progress(todayTasks);
  const nextDue = next?.due ?? main?.deadline ?? null;
  const pushed = todayTasks.filter((t) => !t.done && t.pushCount >= 3);
  const nextUp = must.find((t) => !t.done) ?? mine.find((t) => !t.done) ?? null;
  const pastBedtime = now >= bedtimeAt(useMyDay(now));

  const focusOn = (t: Task | null, targetMinutes: number | null = null) => {
    if (!t) {
      Alert.alert('Nothing left today', 'Add a to-do, or open Goals and pick the next task.');
      return;
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    startFocus({ taskId: t.id, goalId: t.goalId, label: t.text, targetMinutes });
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
  const clockSpace = width - GUTTER * 2 - CARD_PAD * 2;
  const clockDot = Math.floor((clockSpace / dotMatrixWidth(twoDigitHours ? '00:00:00' : '0:00:00', 10)) * 10 * 10) / 10;

  return (
    <>
      <Page>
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

        {pastBedtime && (
          <Card style={styles.night}>
            <SymbolView name="moon.zzz.fill" size={20} tintColor={C.text} />
            <Text style={styles.nightText}>It’s past your bedtime. Sleep. The next task waits for tomorrow.</Text>
          </Card>
        )}

        <MyDayCard />

        {/* Main goal and its next date */}
        <Card>
          <Text style={styles.label}>{main ? main.title.toUpperCase() : 'NO MAIN GOAL YET'}</Text>
          <Text style={styles.nextName}>{next ? next.name : main ? (main.deadline ? 'Deadline' : 'No dates set yet') : 'Open Goals to set one'}</Text>
          {nextDue && (
            <View style={styles.nextLine}>
              <Text style={styles.nextDate}>{longDate(nextDue)}</Text>
              <Text style={[styles.nextDays, nextDue < day && { color: C.red }]}>{daysLeft(day, nextDue)}</Text>
            </View>
          )}
        </Card>

        {/* Start focus */}
        <GlassButton
          label={nextUp ? 'Start Focus' : 'All Done Today'}
          icon={nextUp ? 'play.fill' : 'checkmark'}
          prominent={!!nextUp}
          disabled={!nextUp}
          onPress={() => focusOn(nextUp)}
          height={58}
          style={styles.action}
        />
        {nextUp && (
          <View style={styles.focusUnder}>
            <Text style={styles.note}>{`On: ${nextUp.text}`}</Text>
            <TextButton label="Start badly (10 min)" onPress={() => focusOn(nextUp, 10)} />
          </View>
        )}

        <SectionTitle title="Today" />
        <Card style={styles.list}>
          <View style={styles.todayHead}>
            <ProgressRing pct={p.pct} size={58} stroke={5} label={todayTasks.length ? `${p.pct}%` : '–'} />
            <View style={{ flex: 1 }}>
              <Text style={styles.todayCount}>
                {todayTasks.length === 0 ? 'Plan what you’ll get done' : p.pct === 100 ? 'All done. Good to go.' : `${p.done} of ${p.total} done`}
              </Text>
              {streak.count > 0 && (
                <View style={styles.streak}>
                  <SymbolView name="flame.fill" size={13} tintColor={streak.todayDone ? C.flame : C.muted} />
                  <Text style={[styles.streakText, streak.todayDone && { color: C.flame }]}>{`${streak.count}-day streak`}</Text>
                </View>
              )}
            </View>
          </View>
        </Card>

        <SectionTitle title="Must do" />
        <Card style={styles.list}>
          {must.length === 0 && <Text style={styles.empty}>Your plan’s tasks show up here.</Text>}
          <TaskRows tasks={must} day={day} />
        </Card>

        {pushed.length > 0 && (
          <>
            <SectionTitle title="Pushed again" />
            <Card style={styles.list}>
              {pushed.map((t, i) => (
                <View key={t.id}>
                  {i > 0 && <View style={styles.divider} />}
                  <Pressable onPress={() => handlePushed(t)} style={styles.pushedRow} accessibilityRole="button">
                    <Text style={styles.pushedCount}>{`${t.pushCount}×`}</Text>
                    <Text style={styles.pushedText}>{t.text}</Text>
                    <SymbolView name="chevron.right" size={13} tintColor={C.muted} />
                  </Pressable>
                </View>
              ))}
            </Card>
          </>
        )}

        <SectionTitle title="Mine" />
        <Card style={styles.list}>
          <TaskRows tasks={mine} day={day} />
          {mine.length > 0 && <View style={styles.divider} />}
          <NewTaskRow day={day} placeholder="New to-do" onVoice={() => setVoiceOpen(true)} />
        </Card>

        <BodySection day={day} />

        <SectionTitle title="Lock" />
        <Card>
          <Text style={styles.label}>{locked ? 'TIME LEFT' : 'LOCK LENGTH'}</Text>
          <View style={styles.clock}>
            <DotMatrix text={clock} dot={clockDot} color={locked ? C.white : C.dotIdle} offColor={C.dotOff} />
          </View>
          {locked ? (
            <Bar done={lockProgress} total={1} />
          ) : (
            <Segmented
              options={LOCK_LENGTHS.map((m) => ({ id: String(m), name: `${m / 60}h` }))}
              value={String(lockMinutes)}
              onChange={(id) => updateSettings((s) => ({ ...s, lockMinutes: Number(id) }))}
            />
          )}
          <Text style={styles.caption}>
            {locked ? `Everything unlocks at ${formatTime(lockEndsAt!)}. Stay with it.` : 'The same length locks your browsers too.'}
          </Text>
        </Card>
        <GlassButton
          label={locked ? 'Permanent Blocker On' : 'Start Permanent Blocker'}
          icon={locked ? 'lock.fill' : 'lock.badge.clock.fill'}
          prominent={!locked}
          disabled={locked}
          onPress={startPermanentBlock}
          height={58}
          style={styles.action}
        />
        <Text style={[styles.note, { marginTop: 12 }]}>
          {locked
            ? 'Opening a blocked app brings you back here until the countdown ends.'
            : `Locks your blocked apps and browsers for ${lockMinutes / 60} hours. It can’t be stopped early.`}
        </Text>
      </Page>
      <SmartPlan visible={voiceOpen} onClose={() => setVoiceOpen(false)} today={day} />
      <Settings
        visible={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        lockedUntil={locked ? lockEndsAt : null}
        onLockChanged={refreshLock}
      />
    </>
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
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4, paddingTop: 4, marginBottom: 28 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  wordmark: { width: 160, height: (160 * 246) / 712 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, borderWidth: 1, borderColor: C.cardBorder },
  badgeLocked: { borderColor: '#5A1F1B', backgroundColor: '#2A1513' },
  badgeDot: { width: 6, height: 6, borderRadius: 3 },
  badgeText: { fontSize: 12, fontWeight: '600', color: C.muted },
  night: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  nightText: { flex: 1, fontSize: 15, fontWeight: '600', color: C.text, lineHeight: 20 },
  label: { fontSize: 13, fontWeight: '500', color: C.muted },
  nextName: { marginTop: 6, fontSize: 24, lineHeight: 30, fontWeight: '700', color: C.text },
  nextLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginTop: 10 },
  nextDate: { fontSize: 15, color: C.muted },
  nextDays: { fontSize: 15, fontWeight: '600', color: C.text },
  action: { marginTop: 24 },
  focusUnder: { alignItems: 'center', gap: 12, marginTop: 12 },
  note: { marginHorizontal: 12, fontSize: 13, lineHeight: 18, color: C.muted, textAlign: 'center' },
  list: { padding: 0, overflow: 'hidden' },
  todayHead: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18 },
  todayCount: { fontSize: 17, fontWeight: '600', color: C.text },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 },
  streakText: { fontSize: 13, fontWeight: '500', color: C.muted },
  empty: { padding: 20, fontSize: 15, color: C.muted },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 52, marginRight: 20, backgroundColor: C.separator },
  pushedRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 20, paddingVertical: 12 },
  pushedCount: { minWidth: 20, fontSize: 15, fontWeight: '700', color: C.red },
  pushedText: { flex: 1, fontSize: 17, lineHeight: 22, color: C.text },
  clock: { alignItems: 'center', marginTop: 22, marginBottom: 24 },
  caption: { marginTop: 14, fontSize: 15, color: C.muted, lineHeight: 20 },
});
