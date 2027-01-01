/**
 * Log: written by itself from your ticks. This week at a glance,
 * the last 7 days, tasks that keep getting pushed, timed-paper marks, and any ideas parked earlier.
 */
import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { Card, Page, PageTitle, SectionTitle, TextButton } from '../../components/Page';
import { GYM_TARGET, habits, logFor, weekOf } from '../../lib/habits';
import { goals, mainGoal } from '../../lib/goals';
import { addProof, CHECKPOINT, clearIdeas, parseMarks, proofs, useIdeas } from '../../lib/proof';
import { dayOffset, isDailyCopy, useTasks, useToday } from '../../lib/tasks';
import { C } from '../../lib/theme';

const label = (day: string, today: string) => {
  if (day === today) return 'Today';
  if (day === dayOffset(today, -1)) return 'Yesterday';
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d, 12).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
};

export default function Log() {
  const today = useToday();
  const tasks = useTasks();
  const habitLogs = habits.useLive();
  const marks = proofs.useLive();
  const ideas = useIdeas();
  const live = tasks.filter((t) => !t.deleted);

  const minimumDone = (day: string) => {
    const daily = live.filter((t) => t.day === day && isDailyCopy(t));
    return daily.length > 0 && daily.every((t) => t.done);
  };
  const doneOn = (day: string) => live.filter((t) => t.done && t.doneAt && localDayOf(t.doneAt) === day).length;

  const week = weekOf(today).filter((d) => d <= today);
  const weekDone = week.reduce((n, d) => n + doneOn(d), 0);
  const weekGym = weekOf(today).filter((d) => logFor(habitLogs, 'gym', d)).length;
  const weekRuns = week.filter((d) => logFor(habitLogs, 'run', d)).length;
  const weekMinimum = week.filter(minimumDone).length;
  const last7 = Array.from({ length: 7 }, (_, i) => dayOffset(today, -i));
  const pushed = live.filter((t) => t.pushCount >= 3).sort((a, b) => b.pushCount - a.pushCount).slice(0, 8);

  const addMark = () =>
    Alert.prompt('Which subject?', 'A timed past paper, marked strictly.', (subject) => {
      const s = subject?.trim();
      if (!s) return;
      Alert.prompt(`Your mark in ${s}`, 'Like 61/80', (text) => {
        const m = parseMarks(text ?? '');
        if (!m) {
          Alert.alert('Type it like 61/80');
          return;
        }
        addProof(s, m.marks, m.outOf, today, mainGoal(goals.get())?.id ?? null);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      });
    });

  return (
    <Page>
      <PageTitle title="Log" />

      <SectionTitle title="This week" />
      <Card style={styles.grid}>
        <Big value={String(weekDone)} label="tasks done" />
        <Big value={`${weekMinimum}/${week.length}`} label="minimum done" />
        <Big value={`${weekGym}/${GYM_TARGET}`} label="gym days" />
        <Big value={String(weekRuns)} label={weekRuns === 1 ? 'run' : 'runs'} />
      </Card>

      <SectionTitle title="Last 7 days" />
      <Card style={{ gap: 18 }}>
        {last7.map((d) => (
          <View key={d} style={styles.dayRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.dayName}>{label(d, today)}</Text>
              <Text style={styles.dayStat}>{`${doneOn(d)} done`}</Text>
            </View>
            <SymbolView name="checkmark.seal.fill" size={18} tintColor={minimumDone(d) ? C.white : OFF} />
            <SymbolView name="dumbbell.fill" size={18} tintColor={logFor(habitLogs, 'gym', d) ? C.white : OFF} />
            <SymbolView name="figure.run" size={18} tintColor={logFor(habitLogs, 'run', d) ? C.white : OFF} />
          </View>
        ))}
        <Text style={styles.legend}>The icons light up for your daily minimum, gym and a run.</Text>
      </Card>

      {pushed.length > 0 && (
        <>
          <SectionTitle title="Pushed the most" />
          <Card style={{ gap: 14 }}>
            {pushed.map((t) => (
              <View key={t.id} style={styles.dayRow}>
                <Text style={[styles.pushCount, t.done && { color: C.muted }]}>{`${t.pushCount}×`}</Text>
                <Text style={[styles.pushText, t.done && styles.strike]}>{t.text}</Text>
              </View>
            ))}
            <Text style={styles.legend}>Three pushes means something is in the way. On Today, tap it to split it or drop it.</Text>
          </Card>
        </>
      )}

      <SectionTitle title="Timed papers" />
      <Card style={{ gap: 16 }}>
        {marks.length === 0 && (
          <Text style={styles.legend}>Add every timed past paper here, marked strictly. 85% or more means the top grades are in reach.</Text>
        )}
        {[...marks]
          .sort((a, b) => (a.day < b.day ? 1 : -1))
          .slice(0, 12)
          .map((m) => (
            <Pressable
              key={m.id}
              onPress={() =>
                Alert.alert(`${m.subject}: ${m.marks}/${m.outOf}`, label(m.day, today), [
                  { text: 'Close', style: 'cancel' },
                  { text: 'Delete this mark', style: 'destructive', onPress: () => proofs.remove(m.id) },
                ])
              }
              style={styles.dayRow}
              accessibilityRole="button"
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.markSubject}>{m.subject}</Text>
                <Text style={styles.dayStat}>{label(m.day, today)}</Text>
              </View>
              <Text style={[styles.mark, { color: m.marks / m.outOf >= CHECKPOINT ? C.green : C.text }]}>{`${m.marks}/${m.outOf}`}</Text>
            </Pressable>
          ))}
        <TextButton label="Add a mark" onPress={addMark} />
      </Card>

      {ideas.length > 0 && (
        <>
          <SectionTitle title="Parked ideas" />
          <Card style={{ gap: 12 }}>
            {ideas.map((i) => (
              <Text key={i.at} style={styles.idea}>
                {i.text}
              </Text>
            ))}
            <TextButton
              label="Clear"
              onPress={() =>
                Alert.alert('Clear parked ideas?', undefined, [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Clear', style: 'destructive', onPress: clearIdeas },
                ])
              }
            />
          </Card>
        </>
      )}
    </Page>
  );
}

const OFF = C.faint;

function Big({ value, label: text }: { value: string; label: string }) {
  return (
    <View style={styles.big}>
      <Text style={styles.bigValue}>{value}</Text>
      <Text style={styles.bigLabel}>{text}</Text>
    </View>
  );
}

function localDayOf(ms: number) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 18 },
  big: { width: '50%' },
  bigValue: { fontSize: 24, fontWeight: '700', color: C.text, fontVariant: ['tabular-nums'] },
  bigLabel: { marginTop: 2, fontSize: 15, color: C.muted },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dayName: { fontSize: 17, color: C.text },
  dayStat: { fontSize: 15, color: C.muted, fontVariant: ['tabular-nums'] },
  legend: { fontSize: 15, lineHeight: 21, color: C.muted },
  pushCount: { minWidth: 34, fontSize: 15, fontWeight: '700', color: C.red },
  pushText: { flex: 1, fontSize: 17, lineHeight: 22, color: C.text },
  strike: { color: C.muted, textDecorationLine: 'line-through' },
  markSubject: { fontSize: 17, color: C.text },
  mark: { fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
  idea: { fontSize: 17, lineHeight: 23, color: C.text },
});
