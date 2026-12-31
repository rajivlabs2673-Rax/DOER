/**
 * Goals: every goal you're working toward, the main goal's plan, and how your pace compares
 * with the dates. Progress is tasks done against the plan and marks from timed papers, never a percentage.
 */
import { Host, List, RNHostView, Section, VStack } from '@expo/ui/swift-ui';
import { listRowBackground, listRowInsets, listStyle } from '@expo/ui/swift-ui/modifiers';
import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ActionSheetIOS, Alert, LayoutAnimation, Pressable, StyleSheet, Text, View } from 'react-native';

import { StatusBarFade } from '../../components/StatusBarFade';
import {
  addItem,
  byPosition,
  daysBetween,
  doToday,
  forecast,
  goals,
  itemsFor,
  mainGoal,
  makeMain,
  nextDate,
  plan,
  setItemDone,
  updateGoal,
  type Forecast,
  type Goal,
  type PlanItem,
} from '../../lib/goals';
import { CHECKPOINT, latestBySubject, proofs } from '../../lib/proof';
import { useToday } from '../../lib/tasks';
import { C } from '../../lib/theme';

const clear = [listRowBackground('clear'), listRowInsets({ top: 0, bottom: 0, leading: 0, trailing: 0 })];
const PAD = 18;

const nice = (day: string) => {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d, 12).toLocaleDateString([], { day: 'numeric', month: 'short' });
};

export default function Goals() {
  const day = useToday();
  const goalList = goals.useLive();
  const items = plan.useLive();
  const marks = latestBySubject(proofs.useLive());
  const [showAll, setShowAll] = useState(false);
  const main = mainGoal(goalList);
  const others = goalList.filter((g) => g.id !== main?.id).sort(byPosition);

  const mainItems = main ? itemsFor(items, main.id).filter((p) => !p.daily) : [];
  const phases: { name: string; due: string | null; items: PlanItem[] }[] = [];
  for (const p of mainItems) {
    const last = phases[phases.length - 1];
    if (last && last.name === p.phase) last.items.push(p);
    else phases.push({ name: p.phase || 'Plan', due: p.dueDate, items: [p] });
  }
  const openPhases = phases.filter((ph) => ph.items.some((i) => !i.done));
  const shownPhases = showAll ? phases : openPhases.slice(0, 3);
  const overall = main ? forecast(items, main.id, main.deadline, day) : null;
  const next = main ? nextDate(items, main.id, day) : null;
  const nextForecast = main && next ? forecast(items, main.id, next.date, day, next.phase) : null;

  const goalMenu = (g: Goal) => {
    const options = [
      g.paused ? 'Resume' : 'Pause until later',
      ...(g.isMain ? [] : ['Make main goal']),
      'Rename',
      'Change target',
      'Delete goal',
      'Cancel',
    ];
    ActionSheetIOS.showActionSheetWithOptions(
      { title: g.title, message: g.target || undefined, options, cancelButtonIndex: options.length - 1, destructiveButtonIndex: options.length - 2 },
      (i) => {
        const pick = options[i];
        if (pick === 'Resume' || pick === 'Pause until later') updateGoal(g.id, (x) => ({ ...x, paused: !x.paused }));
        if (pick === 'Make main goal') makeMain(g.id);
        if (pick === 'Rename')
          Alert.prompt('Rename goal', undefined, (t) => t?.trim() && updateGoal(g.id, (x) => ({ ...x, title: t.trim().slice(0, 120) })), 'plain-text', g.title);
        if (pick === 'Change target')
          Alert.prompt('What does reaching it look like?', undefined, (t) => updateGoal(g.id, (x) => ({ ...x, target: (t ?? '').trim().slice(0, 300) })), 'plain-text', g.target);
        if (pick === 'Delete goal')
          Alert.alert('Delete this goal?', g.title, [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: () => goals.remove(g.id) },
          ]);
        if (pick) void Haptics.selectionAsync();
      },
    );
  };

  const newGoal = () =>
    Alert.prompt('New goal', 'Paused at first, so your main goal stays first.', (t) => {
      const title = t?.trim().slice(0, 120);
      if (!title) return;
      const now = Date.now();
      goals.put({
        id: `g-${now.toString(36)}`,
        title,
        area: 'future',
        target: '',
        deadline: null,
        isMain: false,
        paused: true,
        why: '',
        position: (others[others.length - 1]?.position ?? 0) + 10,
        createdAt: now,
        updatedAt: now,
        deleted: false,
      });
    });

  const itemMenu = (p: PlanItem) => {
    const options = [p.done ? 'Untick' : 'Do it today', 'Edit', 'Delete', 'Cancel'];
    ActionSheetIOS.showActionSheetWithOptions(
      { title: p.text, message: p.doneWhen || undefined, options, cancelButtonIndex: 3, destructiveButtonIndex: 2 },
      (i) => {
        if (i === 0) {
          if (p.done) setItemDone(p.id, false);
          else {
            doToday(p, day);
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          }
        }
        if (i === 1)
          Alert.prompt('Edit', undefined, (t) => t?.trim() && plan.update(p.id, (x) => ({ ...x, text: t.trim().slice(0, 200), updatedAt: Date.now() })), 'plain-text', p.text);
        if (i === 2) plan.remove(p.id);
      },
    );
  };

  const tick = (p: PlanItem) => {
    void Haptics.impactAsync(p.done ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium);
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setItemDone(p.id, !p.done);
  };

  return (
    <View style={styles.screen}>
      <Host style={styles.screen} colorScheme="dark">
        <List modifiers={[listStyle('insetGrouped')]}>
          <Section>
            <VStack modifiers={clear}>
              <RNHostView matchContents={{ vertical: true }}>
                <View style={styles.head}>
                  <Text style={styles.h1}>Goals</Text>
                  <Pressable onPress={newGoal} hitSlop={8} accessibilityRole="button" accessibilityLabel="New goal">
                    <SymbolView name="plus.circle.fill" size={28} tintColor={C.text} />
                  </Pressable>
                </View>
              </RNHostView>
            </VStack>
          </Section>

          {main && overall && (
            <Section title="Main goal">
              <VStack modifiers={[listRowInsets({ top: PAD, bottom: PAD, leading: PAD, trailing: PAD })]}>
                <RNHostView matchContents={{ vertical: true }}>
                  <Pressable onLongPress={() => goalMenu(main)}>
                    <Text style={styles.title}>{main.title}</Text>
                    {!!main.target && <Text style={styles.target}>{main.target}</Text>}
                    <View style={styles.numbers}>
                      <Stat value={overall.done} label="done" />
                      <Stat value={overall.left} label="left" />
                      {main.deadline && <Stat value={Math.max(0, daysBetween(day, main.deadline))} label="days to go" />}
                    </View>
                    {next && nextForecast && (
                      <Text style={styles.forecast}>
                        <Text style={styles.forecastLead}>{`${next.phase}, ${nice(next.date)}: `}</Text>
                        {forecastLine(nextForecast, nice(next.date))}
                      </Text>
                    )}
                    <Text style={styles.forecast}>
                      <Text style={styles.forecastLead}>Whole plan: </Text>
                      {forecastLine(overall, main.deadline ? nice(main.deadline) : null)}
                    </Text>
                  </Pressable>
                </RNHostView>
              </VStack>
            </Section>
          )}

          {main?.area === 'study' && (
            <Section title="Proof: timed papers">
              <VStack>
                <RNHostView matchContents={{ vertical: true }}>
                  {marks.length === 0 ? (
                    <Text style={styles.muted}>
                      No timed papers yet. Add each mark on the Log tab. The checkpoint is 85% or more.
                    </Text>
                  ) : (
                    <View style={{ gap: 8 }}>
                      {marks.map((m) => {
                        const ok = m.marks / m.outOf >= CHECKPOINT;
                        return (
                          <View key={m.id} style={styles.markRow}>
                            <Text style={styles.markSubject}>{m.subject}</Text>
                            <Text style={[styles.markValue, { color: ok ? C.green : C.text }]}>{`${m.marks}/${m.outOf}`}</Text>
                            <Text style={styles.markNeed}>{ok ? 'at checkpoint' : `${Math.ceil(m.outOf * CHECKPOINT)} needed`}</Text>
                          </View>
                        );
                      })}
                    </View>
                  )}
                </RNHostView>
              </VStack>
            </Section>
          )}

          {main && (
            <Section title="Plan">
              <VStack>
                <RNHostView matchContents={{ vertical: true }}>
                  <View>
                    {shownPhases.map((ph, n) => {
                      const left = ph.items.filter((i) => !i.done).length;
                      return (
                        <View key={`${ph.name}-${n}`} style={n > 0 && styles.phaseGap}>
                          <View style={styles.phaseHead}>
                            <Text style={styles.phaseName}>{ph.name}</Text>
                            <Text style={styles.phaseMeta}>
                              {ph.due ? `${nice(ph.due)} \u00b7 ` : ''}
                              {left === 0 ? 'done' : `${left} left`}
                            </Text>
                          </View>
                          {ph.items.map((p) => (
                            <Pressable key={p.id} onPress={() => tick(p)} onLongPress={() => itemMenu(p)} style={styles.item}>
                              <SymbolView
                                name={p.done ? 'checkmark.circle.fill' : 'circle'}
                                size={22}
                                tintColor={p.done ? C.green : C.faint}
                              />
                              <Text style={[styles.itemText, p.done && styles.itemDone]}>{p.text}</Text>
                            </Pressable>
                          ))}
                        </View>
                      );
                    })}
                    <View style={styles.planFoot}>
                      <Pressable
                        onPress={() => {
                          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                          setShowAll((v) => !v);
                        }}
                        hitSlop={8}
                      >
                        <Text style={styles.link}>{showAll ? 'Show what\u2019s next only' : `Show the whole plan (${phases.length} groups)`}</Text>
                      </Pressable>
                      <Pressable
                        onPress={() =>
                          Alert.prompt('Add to the plan', 'It goes at the end. Press and hold any item for more.', (t) => t && addItem(main.id, t))
                        }
                        hitSlop={8}
                      >
                        <Text style={styles.link}>Add</Text>
                      </Pressable>
                    </View>
                    <Text style={styles.hint}>Tap to tick. Press and hold to do it today, edit or delete.</Text>
                  </View>
                </RNHostView>
              </VStack>
            </Section>
          )}

          <Section title="Other goals">
            <VStack>
              <RNHostView matchContents={{ vertical: true }}>
                <View style={{ gap: 12 }}>
                  {others.map((g) => (
                    <Pressable key={g.id} onPress={() => goalMenu(g)} style={styles.goalRow} accessibilityRole="button">
                      <View style={{ flex: 1 }}>
                        <Text style={styles.goalTitle}>{g.title}</Text>
                        {!!g.target && (
                          <Text style={styles.goalTarget} numberOfLines={2}>
                            {g.target}
                          </Text>
                        )}
                      </View>
                      <View style={[styles.pill, !g.paused && styles.pillLive]}>
                        <Text style={[styles.pillText, !g.paused && { color: C.text }]}>{g.paused ? 'Paused' : 'Live'}</Text>
                      </View>
                    </Pressable>
                  ))}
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

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View>
      <Text style={styles.num}>{value}</Text>
      <Text style={styles.numLabel}>{label}</Text>
    </View>
  );
}

/** One plain line: when this pace finishes, against the date. */
function forecastLine(f: Forecast, deadlineLabel: string | null) {
  if (f.left === 0) return 'all done.';
  if (f.pace === 0 || !f.finish) return 'tick a few tasks and your pace shows here.';
  const finish = f.finish;
  const [y, m, d] = finish.split('-').map(Number) as [number, number, number];
  const finishLabel = new Date(y, m - 1, d, 12).toLocaleDateString([], { day: 'numeric', month: 'short' });
  if (f.slack === null || !deadlineLabel) return `at this pace you finish on ${finishLabel}.`;
  if (f.slack >= 0) return `at this pace you finish on ${finishLabel}, ${f.slack} day${f.slack === 1 ? '' : 's'} before ${deadlineLabel}.`;
  return `at this pace you finish on ${finishLabel}, ${-f.slack} day${f.slack === -1 ? '' : 's'} late. Do ${f.catchUp ?? 1} more a day to catch up.`;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4, paddingTop: 4 },
  h1: { fontSize: 34, fontWeight: '800', color: C.text },
  title: { fontSize: 24, fontWeight: '800', color: C.text },
  target: { marginTop: 6, fontSize: 15, lineHeight: 20, color: C.muted },
  numbers: { flexDirection: 'row', gap: 28, marginTop: 16 },
  num: { fontSize: 28, fontWeight: '800', color: C.text, fontVariant: ['tabular-nums'] },
  numLabel: { fontSize: 12, color: C.muted, marginTop: 2 },
  forecast: { marginTop: 12, fontSize: 15, lineHeight: 21, color: C.text },
  forecastLead: { fontWeight: '700' },
  muted: { fontSize: 15, lineHeight: 20, color: C.muted, paddingVertical: 4 },
  markRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  markSubject: { flex: 1, fontSize: 15, color: C.text },
  markValue: { fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
  markNeed: { width: 96, textAlign: 'right', fontSize: 12, color: C.muted },
  phaseGap: { marginTop: 18 },
  phaseHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 6 },
  phaseName: { fontSize: 13, fontWeight: '700', letterSpacing: 0.4, color: C.muted, textTransform: 'uppercase' },
  phaseMeta: { fontSize: 12, color: C.muted },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 7 },
  itemText: { flex: 1, fontSize: 16, lineHeight: 21, color: C.text },
  itemDone: { color: C.muted, textDecorationLine: 'line-through' },
  planFoot: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  link: { fontSize: 14, fontWeight: '600', color: C.text },
  hint: { marginTop: 10, fontSize: 12, color: C.muted },
  goalRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  goalTitle: { fontSize: 16, fontWeight: '600', color: C.text },
  goalTarget: { marginTop: 2, fontSize: 13, lineHeight: 18, color: C.muted },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: C.cardBorder },
  pillLive: { borderColor: '#1F5130', backgroundColor: '#0F2216' },
  pillText: { fontSize: 12, fontWeight: '600', color: C.muted },
});
