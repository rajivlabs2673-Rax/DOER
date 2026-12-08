import { NativeTabs } from 'expo-router/native-tabs';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import { Celebration } from '../../components/Celebration';
import { refreshLock } from '../../lib/lockState';
import { setOnSettingsChange } from '../../lib/settings';
import { markDayComplete, unmarkDay } from '../../lib/streak';
import { syncNow, syncSoon } from '../../lib/sync';
import { progress, rollOver, setOnLocalChange, tasksFor, useJustCompleted, useTasks, useToday } from '../../lib/tasks';
import { C } from '../../lib/theme';

/** Two native iOS tabs, Home and Calendar, plus the work every screen shares: sync, roll-over, streak. */
export default function RootLayout() {
  const tasks = useTasks();
  const day = useToday();
  const todayTasks = tasksFor(tasks, day);
  const p = progress(todayTasks);
  const [celebrate, closeCelebrate] = useJustCompleted(todayTasks);

  // Sync with DOER in the browser: on open, when coming back to the app, every minute, and after changes.
  useEffect(() => {
    // Also brings back the Lock Screen countdown if iOS ended it (after 8 hours, or an app update).
    refreshLock();
    setOnLocalChange(() => syncSoon(refreshLock));
    setOnSettingsChange(() => syncSoon(refreshLock));
    // Unfinished to-dos from earlier days move to today, after syncing so a to-do finished elsewhere stays put.
    void syncNow(refreshLock).finally(rollOver);
    let active = true;
    const sub = AppState.addEventListener('change', (s) => {
      active = s === 'active';
      if (active) {
        refreshLock();
        void syncNow(refreshLock).finally(rollOver);
      }
    });
    const id = setInterval(() => active && void syncNow(refreshLock), 60_000);
    return () => {
      sub.remove();
      clearInterval(id);
      setOnLocalChange(null);
      setOnSettingsChange(null);
    };
  }, []);

  // At midnight (app left open), yesterday's unfinished to-dos move to the new day.
  const firstDay = useRef(day);
  useEffect(() => {
    if (day !== firstDay.current) rollOver();
  }, [day]);

  // Every to-do of the day done: today counts toward the streak. Un-tick one (or add a new one) and it doesn't.
  useEffect(() => {
    if (todayTasks.length > 0 && p.pct === 100) markDayComplete(day);
    else unmarkDay(day);
  }, [day, todayTasks.length, p.pct]);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <NativeTabs tintColor={C.white}>
        <NativeTabs.Trigger name="index">
          <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="calendar">
          <NativeTabs.Trigger.Label>Calendar</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: 'calendar', selected: 'calendar' }} md="calendar_today" />
        </NativeTabs.Trigger>
      </NativeTabs>
      {celebrate && <Celebration count={todayTasks.length} onClose={closeCelebrate} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
});
