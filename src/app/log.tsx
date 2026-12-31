/**
 * Log: written by itself from the focus timer and your ticks. This week at a glance,
 * the last 7 days, tasks that keep getting pushed, timed-paper marks, and parked ideas.
 */
import { Host, List, RNHostView, Section, VStack } from '@expo/ui/swift-ui';
import { listRowBackground, listRowInsets, listStyle } from '@expo/ui/swift-ui/modifiers';
import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { StatusBarFade } from '../../components/StatusBarFade';
import { minutesByDay, sessions } from '../../lib/focus';
import { GYM_TARGET, habits, logFor, weekOf } from '../../lib/habits';
import { goals, mainGoal } from '../../lib/goals';
import { addProof, CHECKPOINT, clearIdeas, parseMarks, proofs, useIdeas } from '../../lib/proof';
import { dayOffset, isDailyCopy, useTasks, useToday } from '../../lib/tasks';
import { C } from '../../lib/theme';

const clear = [listRowBackground('clear'), listRowInsets({ top: 0, bottom: 0, leading: 0, trailing: 0 })];

const label = (day: string, today: string) => {
  if (day === today) return 'Today';
  if (day === dayOffset(today, -1)) return 'Yesterday';
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d, 12).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
};

const hm = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m` : `${min}m`);

export default function Log() {
  const today = useToday();
  const tasks = useTasks();
  const focus = sessions.useLive();
  const habitLogs = habits.useLive();
  const marks = proofs.useLive();
  const ideas = useIdeas();
  const mins = minutesByDay(focus);
  const live = tasks.filter((t) => !t.deleted);

  const minimumDone = (day: string) => {
    const daily = live.filter((t) => t.day === day && isDailyCopy(t));
    return daily.length > 0 && daily.every((t) => t.done);
  };
  const doneOn = (day: string) => live.filter((t) => t.done && t.doneAt && localDayOf(t.doneAt) === day).length;

  const week = weekOf(today).filter((d) => d <= today);
  const weekMinutes = week.reduce((n, d) => n + (mins.get(d) ?? 0), 0);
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
    <View style={styles.screen}>
      <Host style={styles.screen} colorScheme="dark">
        <List modifiers={[listStyle('insetGrouped')]}>
          <Section>
            <VStack modifiers={clear}>
              <RNHostView matchContents={{ vertical: true }}>
                <Text style={styles.h1}>Log</Text>
              </RNHostView>
            </VStack>
          </Section>

          <Section title="This week">
            <VStack modifiers={[listRowInsets({ top: 18, bottom: 18, leading: 18, trailing: 18 })]}>
              <RNHostView matchContents={{ vertical: true }}>
                <View style={styles.grid}>
                  <Big value={hm(weekMinutes)} label="focused" />
                  <Big value={String(weekDone)} label="tasks done" />
                  <Big value={`${weekGym}/${GYM_TARGET}`} label="gym" />
                  <Big value={String(weekRuns)} label="runs" />
                  <Big value={`${weekMinimum}/${week.length}`} label="minimum done" />
                </View>
              </RNHostView>
            </VStack>
          </Section>

          <Section title="Last 7 days">
            <VStack>
              <RNHostView matchContents={{ vertical: true }}>
                <View style={{ gap: 12 }}>
                  {last7.map((d) => {
                    const gym = logFor(habitLogs, 'gym', d);
                    const run = logFor(habitLogs, 'run', d);
                    return (
                      <View key={d} style={styles.dayRow}>
                        <Text style={styles.dayName}>{label(d, today)}</Text>
                        <Text style={styles.dayStat}>{hm(mins.get(d) ?? 0)}</Text>
                        <Text style={styles.dayStat}>{`${doneOn(d)} done`}</Text>
                        <View style={styles.icons}>
                          <SymbolView name="checkmark.seal.fill" size={15} tintColor={minimumDone(d) ? C.green : C.dotOff} />
                          <SymbolView name="dumbbell.fill" size={15} tintColor={gym ? C.text : C.dotOff} />
                          <SymbolView name="figure.run" size={15} tintColor={run ? C.text : C.dotOff} />
                        </View>
                      </View>
                    );
                  })}
                  <Text style={styles.legend}>Seal: daily minimum done. Then gym and run.</Text>
                </View>
              </RNHostView>
            </VStack>
          </Section>

          {pushed.length > 0 && (
            <Section title="Pushed the most">
              <VStack>
                <RNHostView matchContents={{ vertical: true }}>
                  <View style={{ gap: 10 }}>
                    {pushed.map((t) => (
                      <View key={t.id} style={styles.dayRow}>
                        <Text style={[styles.pushCount, t.done && { color: C.muted }]}>{`${t.pushCount}\u00d7`}</Text>
                        <Text style={[styles.pushText, t.done && styles.strike]} numberOfLines={2}>
                          {t.text}
                        </Text>
                      </View>
                    ))}
                    <Text style={styles.legend}>
                      Three pushes means something is in the way. On Today, tap it to do 10 minutes, split it or drop it.
                    </Text>
                  </View>
                </RNHostView>
              </VStack>
            </Section>
          )}

          <Section title="Proof: timed papers">
            <VStack>
              <RNHostView matchContents={{ vertical: true }}>
                <View style={{ gap: 10 }}>
                  {marks.length === 0 && (
                    <Text style={styles.legend}>Add every timed past paper here, marked strictly. 85% or more means the top grades are in reach.</Text>
                  )}
                  {[...marks]
                    .sort((a, b) => (a.day < b.day ? 1 : -1))
                    .slice(0, 12)
                    .map((m) => (
                      <Pressable
                        key={m.id}
                        onLongPress={() =>
                          Alert.alert('Delete this mark?', `${m.subject} ${m.marks}/${m.outOf}`, [
                            { text: 'Cancel', style: 'cancel' },
                            { text: 'Delete', style: 'destructive', onPress: () => proofs.remove(m.id) },
                          ])
                        }
                        style={styles.dayRow}
                      >
                        <Text style={styles.dayName}>{label(m.day, today)}</Text>
                        <Text style={[styles.pushText]}>{m.subject}</Text>
                        <Text style={[styles.mark, { color: m.marks / m.outOf >= CHECKPOINT ? C.green : C.text }]}>
                          {`${m.marks}/${m.outOf}`}
                        </Text>
                      </Pressable>
                    ))}
                  <Pressable onPress={addMark} hitSlop={8} accessibilityRole="button">
                    <Text style={styles.link}>Add a mark</Text>
                  </Pressable>
                </View>
              </RNHostView>
            </VStack>
          </Section>

          <Section title="Parked ideas">
            <VStack>
              <RNHostView matchContents={{ vertical: true }}>
                <View style={{ gap: 8 }}>
                  {ideas.length === 0 ? (
                    <Text style={styles.legend}>New ideas and plans go here from the focus screen. They wait until your main goal is done.</Text>
                  ) : (
                    <>
                      {ideas.map((i) => (
                        <Text key={i.at} style={styles.idea}>{`\u2022 ${i.text}`}</Text>
                      ))}
                      <Pressable
                        onPress={() =>
                          Alert.alert('Clear parked ideas?', undefined, [
                            { text: 'Cancel', style: 'cancel' },
                            { text: 'Clear', style: 'destructive', onPress: clearIdeas },
                          ])
                        }
                        hitSlop={8}
                      >
                        <Text style={styles.link}>Clear</Text>
                      </Pressable>
                    </>
                  )}
                </View>
              </RNHostView>
            </VStack>
          </Section>
        </List>
      </Host>
      <StatusBarFade />
    </View>
  );
}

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
  screen: { flex: 1, backgroundColor: '#000' },
  h1: { fontSize: 34, fontWeight: '800', color: C.text, paddingHorizontal: 4, paddingTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 16 },
  big: { width: '33%' },
  bigValue: { fontSize: 24, fontWeight: '800', color: C.text, fontVariant: ['tabular-nums'] },
  bigLabel: { marginTop: 2, fontSize: 12, color: C.muted },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dayName: { width: 108, fontSize: 15, color: C.text },
  dayStat: { width: 64, fontSize: 14, color: C.muted, fontVariant: ['tabular-nums'] },
  icons: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  legend: { fontSize: 12, lineHeight: 17, color: C.muted },
  pushCount: { width: 34, fontSize: 15, fontWeight: '700', color: C.red },
  pushText: { flex: 1, fontSize: 15, color: C.text },
  strike: { color: C.muted, textDecorationLine: 'line-through' },
  mark: { fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  link: { fontSize: 14, fontWeight: '600', color: C.text },
  idea: { fontSize: 15, lineHeight: 21, color: C.text },
});
