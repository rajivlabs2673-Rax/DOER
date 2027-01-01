import { NativeTabs } from 'expo-router/native-tabs';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { Celebration } from '../../components/Celebration';
import { FocusScreen } from '../../components/FocusScreen';
import { FreshStartPrompt } from '../../components/FreshStart';
import { sessions } from '../../lib/focus';
import { dailyTaskId, goals, plan, reconcile, seedOnce } from '../../lib/goals';
import { habits, logFor } from '../../lib/habits';
import { refreshLock } from '../../lib/lockState';
import { proofs } from '../../lib/proof';
import { setOnSettingsChange } from '../../lib/settings';
import { markDayComplete, unmarkDay } from '../../lib/streak';
import { listenLive, syncNow, syncSoon } from '../../lib/sync';
import { isDailyCopy, rollOver, setDone, setOnLocalChange, tasksFor, useTasks, useToday } from '../../lib/tasks';
import { C } from '../../lib/theme';

// The starting goals and plan, once, before the first screen draws.
seedOnce();

/** After syncing: move unfinished to-dos to today, then put today's must-dos on it. */
const afterSync = () => {
  rollOver();
  reconcile();
};

/**
 * Three native iOS tabs (Today, Goals, Log), plus the work every screen shares:
 * sync, roll-over, today's must-dos, the streak, the focus timer and the one-time Fresh start.
 */
export default function RootLayout() {
  const tasks = useTasks();
  const day = useToday();
  const goalList = goals.use();
  const items = plan.use();
  const habitLogs = habits.useLive();
  const todayTasks = tasksFor(tasks, day);
  const daily = todayTasks.filter(isDailyCopy);
  // The streak and the celebration follow the daily minimum (or every to-do, if there's no minimum).
  const counted = daily.length > 0 ? daily : todayTasks;
  const doneCount = counted.filter((t) => t.done).length;
  const allDone = counted.length > 0 && doneCount === counted.length;
  const [celebrate, closeCelebrate] = useJustCompleted(counted.length, doneCount);

  // Sync with DOER in the browser (and with Claude's changes): on open, when coming back, every minute,
  // after changes, and straight away when the plan changes on the server.
  useEffect(() => {
    refreshLock();
    const soon = () => syncSoon(refreshLock);
    const collections = [goals, plan, sessions, habits, proofs] as const;
    setOnLocalChange(soon);
    setOnSettingsChange(soon);
    for (const c of collections) c.onLocalChange(soon);
    reconcile();
    void syncNow(refreshLock).finally(afterSync);
    const stopLive = listenLive(() => void syncNow(refreshLock).finally(afterSync));
    let active = true;
    const sub = AppState.addEventListener('change', (s) => {
      active = s === 'active';
      if (active) {
        refreshLock();
        void syncNow(refreshLock).finally(afterSync);
      }
    });
    const id = setInterval(() => active && void syncNow(refreshLock).finally(afterSync), 60_000);
    return () => {
      sub.remove();
      clearInterval(id);
      stopLive();
      setOnLocalChange(null);
      setOnSettingsChange(null);
      for (const c of collections) c.onLocalChange(null);
    };
  }, []);

  // At midnight (app left open), yesterday's unfinished to-dos move over and today's must-dos appear.
  const firstDay = useRef(day);
  useEffect(() => {
    if (day !== firstDay.current) afterSync();
  }, [day]);

  // When the plan or goals change (here or from Claude), Today follows.
  useEffect(() => {
    reconcile(day);
  }, [goalList, items, tasks, day]);

  // Logging gym or a run ticks "Move" in the daily minimum.
  const moved = !!(logFor(habitLogs, 'gym', day) || logFor(habitLogs, 'run', day));
  useEffect(() => {
    if (!moved) return;
    for (const p of items) {
      if (!p.daily || p.deleted || !/^move\b/i.test(p.text)) continue;
      const t = tasks.find((x) => x.id === dailyTaskId(p.id, day));
      if (t && !t.done) setDone(t.id, true);
    }
  }, [moved, items, tasks, day]);

  useEffect(() => {
    if (allDone) markDayComplete(day);
    else unmarkDay(day);
  }, [day, allDone]);

  return (
    <GestureHandlerRootView style={styles.root}>
      <StatusBar style="light" />
      <NativeTabs tintColor={C.white}>
        <NativeTabs.Trigger name="index">
          <NativeTabs.Trigger.Label>Today</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'sun.max', selected: 'sun.max.fill' }} md="today" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="goals">
          <NativeTabs.Trigger.Label>Goals</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'scope', selected: 'scope' }} md="flag" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="log">
          <NativeTabs.Trigger.Label>Log</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'chart.bar', selected: 'chart.bar.fill' }} md="bar_chart" />
        </NativeTabs.Trigger>
      </NativeTabs>
      {celebrate && <Celebration count={counted.length} onClose={closeCelebrate} />}
      <FocusScreen />
      <FreshStartPrompt />
    </GestureHandlerRootView>
  );
}

/** True right after the counted list goes from not-done to all done while the app is open. */
function useJustCompleted(total: number, done: number) {
  const [celebrate, setCelebrate] = useState(false);
  const prev = useRef<{ total: number; done: number } | null>(null);
  useEffect(() => {
    const before = prev.current;
    if (before && total > 0 && done === total && before.done < before.total && done > before.done) setCelebrate(true);
    prev.current = { total, done };
  }, [total, done]);
  return [celebrate, () => setCelebrate(false)] as const;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
});
