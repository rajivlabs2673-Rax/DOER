/**
 * Gym and run on Today. The week is a strip you can swipe, and the gym and run rows below keep
 * the same height whether or not they're done, so nothing on the page shifts when you tap.
 */
import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { ActionSheetIOS, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { weekdayIndex, weekdayShort } from '../lib/dates';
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
} from '../lib/habits';
import { C } from '../lib/theme';
import { Card, GUTTER, SectionTitle } from './Page';

const RUNS = [20, 25, 30, 45, 60];
const DAY_WIDTH = 96;
const GAP = 8;

const success = () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

export function BodySection({ day }: { day: string }) {
  const logs = habits.useLive();
  const split = useSplit();
  const week = weekOf(day);
  const session = sessionFor(split, day);
  const gymToday = logFor(logs, 'gym', day);
  const runToday = logFor(logs, 'run', day);
  const gymDone = week.filter((d) => logFor(logs, 'gym', d)).length;
  const todayAt = week.indexOf(day);

  const toggleGym = (d: string) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (logFor(logs, 'gym', d)) clearHabit('gym', d);
    else {
      const planned = sessionFor(split, d);
      logHabit('gym', d, 0, isGymSession(planned) ? planned! : '');
      success();
    }
  };

  const setRun = (minutes: number) => {
    if (runToday?.minutes === minutes) {
      void Haptics.selectionAsync();
      clearHabit('run', day);
    } else {
      logHabit('run', day, minutes);
      success();
    }
  };

  const dayMenu = (d: string) => {
    const name = weekdayShort(d);
    const past = d <= day;
    const done = !!logFor(logs, 'gym', d);
    const options = [...(past ? [done ? 'Clear gym' : 'Mark gym done'] : []), `Change ${name}’s session`, 'Cancel'];
    ActionSheetIOS.showActionSheetWithOptions(
      { title: `${name}: ${sessionFor(split, d) ?? 'Rest day'}`, options, cancelButtonIndex: options.length - 1, userInterfaceStyle: 'dark' },
      (i) => {
        if (past && i === 0) toggleGym(d);
        if (i === options.length - 2) changeSession(d);
      },
    );
  };

  const changeSession = (d: string) => {
    const options = [...SESSION_CHOICES, 'Rest day', 'Cancel'];
    ActionSheetIOS.showActionSheetWithOptions(
      { title: `Every ${weekdayShort(d)}`, options, cancelButtonIndex: options.length - 1, userInterfaceStyle: 'dark' },
      (i) => {
        if (i === options.length - 1) return;
        void Haptics.selectionAsync();
        setSplitDay(weekdayIndex(d), i === options.length - 2 ? null : options[i]!);
      },
    );
  };

  return (
    <>
      <SectionTitle title="Body" note={`Gym ${gymDone} of ${GYM_TARGET} this week`} />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.strip}
        contentContainerStyle={styles.stripContent}
        contentOffset={{ x: Math.max(0, Math.min(todayAt - 1, 3)) * (DAY_WIDTH + GAP), y: 0 }}
        keyboardShouldPersistTaps="always"
      >
        {week.map((d) => {
          const planned = sessionFor(split, d);
          const gym = !!logFor(logs, 'gym', d);
          const run = !!logFor(logs, 'run', d);
          const isToday = d === day;
          return (
            <Pressable
              key={d}
              onPress={() => dayMenu(d)}
              style={[styles.day, isToday && styles.dayToday]}
              accessibilityRole="button"
              accessibilityLabel={`${weekdayShort(d)}, ${planned ?? 'Rest'}${gym ? ', gym done' : ''}${run ? ', run done' : ''}`}
            >
              <Text style={[styles.dayName, isToday && { color: C.text }]} numberOfLines={1}>
                {isToday ? 'Today' : weekdayShort(d)}
              </Text>
              <Text style={[styles.daySession, !planned && { color: C.muted }]} numberOfLines={1} adjustsFontSizeToFit>
                {planned ?? 'Rest'}
              </Text>
              <View style={styles.dayIcons}>
                <SymbolView name="dumbbell.fill" size={15} tintColor={gym ? C.white : C.dotIdle} />
                <SymbolView name="figure.run" size={15} tintColor={run ? C.white : C.dotIdle} />
              </View>
            </Pressable>
          );
        })}
      </ScrollView>

      <Card style={styles.card}>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Text style={styles.title}>Gym</Text>
            <Text style={styles.sub}>{isGymSession(session) ? session : 'Rest day'}</Text>
          </View>
          <Pressable
            onPress={() => toggleGym(day)}
            style={[styles.button, gymToday ? styles.buttonDone : styles.buttonOn]}
            accessibilityRole="button"
            accessibilityLabel={gymToday ? 'Gym done. Tap to undo' : 'Mark gym done'}
          >
            {gymToday && <SymbolView name="checkmark" size={14} tintColor={C.text} />}
            <Text style={[styles.buttonText, { color: gymToday ? C.text : '#000' }]}>{gymToday ? 'Done' : 'Mark done'}</Text>
          </Pressable>
        </View>
        <View style={styles.divider} />
        <View>
          <Text style={styles.title}>{session === 'Long run' ? 'Long run' : 'Run'}</Text>
          <Text style={styles.sub}>{runToday ? `${runToday.minutes} minutes logged. Tap again to clear.` : 'Tap the minutes you ran.'}</Text>
        </View>
        <View style={styles.runs}>
          {RUNS.map((n) => {
            const on = runToday?.minutes === n;
            return (
              <Pressable
                key={n}
                onPress={() => setRun(n)}
                style={[styles.run, on && { backgroundColor: C.white }]}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${n} minutes`}
              >
                <Text style={[styles.runText, on && { color: '#000' }]}>{n}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>
      <Text style={styles.hint}>Tap a day to change its session or mark it done.</Text>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  strip: { marginHorizontal: -GUTTER, flexGrow: 0 },
  stripContent: { paddingHorizontal: GUTTER, gap: GAP },
  day: { width: DAY_WIDTH, height: 100, padding: 14, borderRadius: 20, backgroundColor: C.list, justifyContent: 'space-between' },
  dayToday: { backgroundColor: '#3A3A3C' },
  dayName: { fontSize: 13, fontWeight: '500', color: C.muted },
  daySession: { fontSize: 16, fontWeight: '600', color: C.text },
  dayIcons: { flexDirection: 'row', gap: 10 },
  card: { marginTop: 10, gap: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: C.separator },
  title: { fontSize: 17, fontWeight: '600', color: C.text },
  sub: { marginTop: 2, fontSize: 15, lineHeight: 20, color: C.muted },
  button: { width: 116, height: 44, borderRadius: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  buttonOn: { backgroundColor: C.white },
  buttonDone: { backgroundColor: C.control },
  buttonText: { fontSize: 15, fontWeight: '600' },
  runs: { flexDirection: 'row', gap: 8 },
  run: { flex: 1, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: C.control },
  runText: { fontSize: 16, fontWeight: '600', color: C.text, fontVariant: ['tabular-nums'] },
  hint: { marginTop: 10, paddingHorizontal: 16, fontSize: 13, color: C.muted },
});
