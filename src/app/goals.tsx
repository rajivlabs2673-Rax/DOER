/**
 * Goals: the main goal with its deadline, its plan one exam (or phase) at a time, then every other goal
 * with its own deadline. Progress is tasks done and marks from timed papers, never a percentage.
 */
import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ActionSheetIOS, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { DotMatrix } from '../../components/DotMatrix';
import { GlassButton, GlassIconButton, Segmented } from '../../components/Glass';
import { GoalSheet } from '../../components/GoalSheet';
import { Bar, Card, GUTTER, Page, PageTitle, SectionTitle, TextButton, Tick } from '../../components/Page';
import { daysLeft, longDate, shortDate } from '../../lib/dates';
import {
  addItem,
  byPosition,
  daysBetween,
  doToday,
  editItem,
  forecast,
  goals,
  itemsFor,
  mainGoal,
  plan,
  planGroups,
  planTaskId,
  removeItem,
  setItemDone,
  type Forecast,
  type Goal,
  type PlanGroup,
  type PlanItem,
} from '../../lib/goals';
import { CHECKPOINT, latestBySubject, proofs } from '../../lib/proof';
import { tasksFor, useTasks, useToday } from '../../lib/tasks';
import { C } from '../../lib/theme';

export default function Goals() {
  const day = useToday();
  const goalList = goals.useLive();
  const items = plan.useLive();
  const marks = latestBySubject(proofs.useLive());
  const tasks = useTasks();
  const [view, setView] = useState<'goals' | 'plan'>('goals');
  const [picked, setPicked] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{ goal: Goal | null } | null>(null);

  const main = mainGoal(goalList);
  const groups = main ? planGroups(items, main.id) : [];
  const group = groups.find((g) => g.key === picked) ?? groups[0] ?? null;
  const daily = main ? itemsFor(items, main.id).filter((p) => p.daily) : [];
  const others = goalList.filter((g) => g.id !== main?.id).sort(byPosition);
  const active = others.filter((g) => !g.paused);
  const later = others.filter((g) => g.paused);
  const showGoals = !main || view === 'goals';
  const onToday = new Set(tasksFor(tasks, day).map((t) => t.id));

  const open = (goal: Goal) => setSheet({ goal });

  return (
    <>
      <Page>
        <PageTitle title="Goals">
          <GlassIconButton icon="plus" label="New goal" onPress={() => setSheet({ goal: null })} />
        </PageTitle>
        {main && (
          <View style={styles.switch}>
            <Segmented
              options={[
                { id: 'goals', name: 'All goals' },
                { id: 'plan', name: 'Plan' },
              ]}
              value={view}
              onChange={setView}
            />
          </View>
        )}

        {main && view === 'plan' ? null : main ? (
          <MainGoal
            goal={main}
            overall={forecast(items, main.id, main.deadline, day)}
            day={day}
            onEdit={() => open(main)}
            onPlan={() => setView('plan')}
          />
        ) : (
          <Card>
            <Text style={styles.title}>No main goal yet</Text>
            <Text style={styles.target}>Add a goal with the plus button and make it the main one. It then comes first on Today.</Text>
          </Card>
        )}

        {main && view === 'plan' && (
          <>
            <Text style={styles.planIntro}>
              {groups.length > 1 ? `${main.title}, soonest first. Swipe and tap one to see its tasks.` : main.title}
            </Text>
            {groups.length > 1 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.strip}
                contentContainerStyle={styles.stripContent}
                keyboardShouldPersistTaps="always"
              >
                {groups.map((g) => (
                  <GroupCard
                    key={g.key}
                    group={g}
                    day={day}
                    selected={g.key === group?.key}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setPicked(g.key);
                    }}
                  />
                ))}
              </ScrollView>
            )}
            {group ? (
              <GroupTasks group={group} goalId={main.id} day={day} onToday={onToday} />
            ) : (
              <Card>
                <Text style={styles.target}>Nothing in the plan yet.</Text>
                <View style={{ marginTop: 14 }}>
                  <TextButton label="Add a task" onPress={() => askForItem(main.id, null)} />
                </View>
              </Card>
            )}
          </>
        )}

        {main && view === 'plan' && daily.length > 0 && (
          <>
            <SectionTitle title="Every day" />
            <Card style={{ gap: 14 }}>
              {daily.map((p) => (
                <View key={p.id} style={styles.dailyRow}>
                  <SymbolView name="repeat" size={15} tintColor={C.muted} style={styles.dailyIcon} />
                  <View style={styles.flex}>
                    <Text style={styles.itemText}>{p.text}</Text>
                    {!!p.doneWhen && <Text style={styles.itemNote}>{p.doneWhen}</Text>}
                  </View>
                </View>
              ))}
            </Card>
          </>
        )}

        {main?.area === 'study' && view === 'plan' && (
          <>
            <SectionTitle title="Timed papers" note={`Aim for ${CHECKPOINT * 100}% or more`} />
            <Card style={{ gap: 14 }}>
              {marks.length === 0 && <Text style={styles.target}>No marks yet. Add each timed paper on the Log tab.</Text>}
              {marks.map((m) => {
                const ok = m.marks / m.outOf >= CHECKPOINT;
                return (
                  <View key={m.id} style={styles.markRow}>
                    <View style={styles.flex}>
                      <Text style={styles.itemText}>{m.subject}</Text>
                      <Text style={[styles.itemNote, ok && { color: C.text }]}>
                        {ok ? 'At the checkpoint' : `${Math.ceil(m.outOf * CHECKPOINT)} needed`}
                      </Text>
                    </View>
                    <Text style={styles.markValue}>{`${m.marks}/${m.outOf}`}</Text>
                  </View>
                );
              })}
            </Card>
          </>
        )}

        {showGoals && active.length > 0 && <SectionTitle title="Also working on" />}
        {showGoals && active.map((g) => (
          <GoalCard key={g.id} goal={g} day={day} items={items} onPress={() => open(g)} />
        ))}
        {showGoals && later.length > 0 && <SectionTitle title="Later" note="Paused, nothing on Today" />}
        {showGoals && later.map((g) => (
          <GoalCard key={g.id} goal={g} day={day} items={items} onPress={() => open(g)} />
        ))}
      </Page>
      {sheet && <GoalSheet goal={sheet.goal} today={day} onClose={() => setSheet(null)} />}
    </>
  );
}

function MainGoal({ goal, overall, day, onEdit, onPlan }: { goal: Goal; overall: Forecast; day: string; onEdit: () => void; onPlan: () => void }) {
  const total = overall.done + overall.left;
  const left = goal.deadline ? daysBetween(day, goal.deadline) : null;
  return (
    <>
      <Card>
        <View style={styles.cardTop}>
          <Text style={styles.label}>MAIN GOAL</Text>
          <TextButton label="Edit" onPress={onEdit} />
        </View>
        <Text style={styles.title}>{goal.title}</Text>
        {!!goal.target && <Text style={styles.target}>{goal.target}</Text>}
        {goal.deadline && left !== null ? (
          <View style={styles.countdown} accessible accessibilityLabel={`${daysLeft(day, goal.deadline)}. Deadline ${longDate(goal.deadline)}`}>
            <DotMatrix text={String(Math.abs(left))} dot={7} color={C.white} offColor={C.dotOff} />
            <View style={styles.flex}>
              <Text style={[styles.countLabel, left < 0 && { color: C.red }]}>{`day${Math.abs(left) === 1 ? '' : 's'} ${left < 0 ? 'late' : 'left'}`}</Text>
              <Text style={styles.deadline}>{longDate(goal.deadline)}</Text>
            </View>
          </View>
        ) : (
          <View style={{ marginVertical: 16 }}>
            <TextButton label="Set a deadline" onPress={onEdit} />
          </View>
        )}
        {total > 0 && (
          <>
            <Bar done={overall.done} total={total} />
            <Text style={styles.progress}>{`${overall.done} of ${total} tasks done`}</Text>
            <Text style={styles.forecast}>{forecastLine(overall)}</Text>
          </>
        )}
      </Card>
      <GlassButton label="Open the Plan" icon="list.bullet" prominent height={58} onPress={onPlan} style={{ marginTop: 16 }} />
    </>
  );
}

const isLate = (day: string, g: PlanGroup) => !!g.due && g.due < day && g.left > 0;

/** One exam or phase in the sideways strip: its date, name and days left. */
function GroupCard({ group, day, selected, onPress }: { group: PlanGroup; day: string; selected: boolean; onPress: () => void }) {
  const finished = group.left === 0;
  return (
    <Pressable
      onPress={onPress}
      style={[styles.groupCard, selected && styles.groupPicked]}
      accessibilityRole="button"
      accessibilityState={{ selected }}
    >
      <Text style={styles.groupDate} numberOfLines={1}>
        {group.due ? shortDate(group.due) : 'No date'}
      </Text>
      <Text style={styles.groupName} numberOfLines={3}>
        {group.name}
      </Text>
      <View style={styles.flex} />
      <Text style={[styles.groupDays, finished && { color: C.muted }, isLate(day, group) && { color: C.red }]} numberOfLines={1}>
        {finished ? 'All done' : group.due ? daysLeft(day, group.due) : `${group.left} to do`}
      </Text>
      <Bar done={group.items.length - group.left} total={group.items.length} />
    </Pressable>
  );
}

function GroupTasks({ group, goalId, day, onToday }: { group: PlanGroup; goalId: string; day: string; onToday: Set<string> }) {
  const days = group.due ? daysBetween(day, group.due) : null;
  const perDay = days !== null && days > 1 && group.left > 0 ? Math.ceil(group.left / days) : null;
  return (
    <Card style={styles.tasksCard}>
      <View style={styles.tasksHead}>
        <Text style={styles.groupTitle}>{group.name}</Text>
        {group.due && (
          <View style={styles.headLine}>
            <Text style={styles.deadline}>{longDate(group.due)}</Text>
            <Text style={[styles.daysLeft, isLate(day, group) && { color: C.red }]}>{daysLeft(day, group.due)}</Text>
          </View>
        )}
        <Text style={styles.headNote}>
          {group.left === 0 ? 'Everything here is done.' : `${group.left} of ${group.items.length} left${perDay ? `. ${perDay} a day gets you there.` : ''}`}
        </Text>
        {!!group.doneWhen && <Text style={styles.headNote}>{`Each one is done when: ${group.doneWhen}`}</Text>}
      </View>
      {group.items.map((p) => (
        <PlanRow key={p.id} item={p} day={day} note={group.doneWhen ? '' : p.doneWhen} onToday={onToday.has(planTaskId(p.id))} />
      ))}
      <Pressable style={[styles.planRow, styles.addRow]} onPress={() => askForItem(goalId, group)} accessibilityRole="button">
        <View style={styles.addIcon}>
          <SymbolView name="plus.circle.fill" size={22} tintColor={C.dotIdle} />
        </View>
        <Text style={styles.addText}>Add a task</Text>
      </Pressable>
    </Card>
  );
}

function PlanRow({ item, day, note, onToday }: { item: PlanItem; day: string; note: string; onToday: boolean }) {
  const toggle = () => {
    void Haptics.impactAsync(item.done ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium);
    setItemDone(item.id, !item.done);
  };
  const putOnToday = () => {
    doToday(item, day);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };
  const menu = () =>
    ActionSheetIOS.showActionSheetWithOptions(
      { title: item.text, message: item.doneWhen || undefined, options: ['Edit', 'Delete', 'Cancel'], cancelButtonIndex: 2, destructiveButtonIndex: 1, userInterfaceStyle: 'dark' },
      (i) => {
        if (i === 0) Alert.prompt('Edit task', undefined, (t) => editItem(item.id, t ?? ''), 'plain-text', item.text);
        if (i === 1) removeItem(item.id);
      },
    );
  return (
    <View style={styles.planRow}>
      <Tick done={item.done} onPress={toggle} label={item.text} />
      <Pressable style={styles.planText} onPress={menu} accessibilityRole="button" accessibilityHint="Edit or delete">
        <Text style={[styles.itemText, item.done && styles.itemDone]}>{item.text}</Text>
        {!!note && <Text style={styles.itemNote}>{note}</Text>}
      </Pressable>
      {!item.done && (
        <Pressable
          onPress={putOnToday}
          disabled={onToday}
          hitSlop={{ top: 8, bottom: 8 }}
          style={[styles.todayButton, onToday && { backgroundColor: 'transparent' }]}
          accessibilityRole="button"
          accessibilityLabel={onToday ? 'On Today' : `Do today: ${item.text}`}
        >
          <Text style={[styles.todayText, onToday && { color: C.muted }]}>{onToday ? 'On Today' : 'Do today'}</Text>
        </Pressable>
      )}
    </View>
  );
}

function GoalCard({ goal, day, items, onPress }: { goal: Goal; day: string; items: PlanItem[]; onPress: () => void }) {
  const daily = itemsFor(items, goal.id).filter((p) => p.daily);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityHint="Edit this goal" style={({ pressed }) => [styles.goalCard, pressed && { backgroundColor: C.control }]}>
      <View style={styles.cardTop}>
        <Text style={styles.goalTitle}>{goal.title}</Text>
        <SymbolView name="chevron.right" size={13} tintColor={C.muted} />
      </View>
      {!!goal.target && <Text style={styles.target}>{goal.target}</Text>}
      {daily.map((p) => (
        <Text key={p.id} style={styles.goalDaily}>{`Every day: ${p.text}`}</Text>
      ))}
      <View style={styles.goalFoot}>
        {goal.deadline ? (
          <>
            <Text style={styles.deadline}>{longDate(goal.deadline)}</Text>
            <Text style={[styles.daysLeft, goal.deadline < day && { color: C.red }]}>{daysLeft(day, goal.deadline)}</Text>
          </>
        ) : (
          <Text style={styles.noDeadline}>No deadline. Tap to set one.</Text>
        )}
      </View>
    </Pressable>
  );
}

/** Asks for a new plan task. It joins the group on screen, so it keeps that exam's date. */
function askForItem(goalId: string, group: PlanGroup | null) {
  Alert.prompt('Add a task', group?.due ? `For ${group.name}, ${shortDate(group.due)}` : undefined, (t) => {
    if (t?.trim()) addItem(goalId, t, group?.items[0]?.phase ?? '', group?.due ?? null);
  });
}

/** One plain line: when this pace finishes, against the deadline. Needs 3 ticks in 2 weeks to mean anything. */
function forecastLine(f: Forecast) {
  if (f.left === 0) return 'The whole plan is done.';
  if (f.pace * 14 < 3 || !f.finish) return 'Tick off a few tasks to see when you’ll finish.';
  const finish = longDate(f.finish);
  if (f.slack === null) return `At this pace you finish on ${finish}.`;
  if (f.slack >= 0) return `At this pace you finish on ${finish}, ${f.slack} day${f.slack === 1 ? '' : 's'} early.`;
  return `At this pace you finish on ${finish}, ${-f.slack} day${f.slack === -1 ? '' : 's'} late. Do ${f.catchUp ?? 1} more a day to catch up.`;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  label: { fontSize: 13, fontWeight: '500', color: C.muted },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { marginTop: 8, fontSize: 24, lineHeight: 30, fontWeight: '700', color: C.text },
  target: { marginTop: 6, fontSize: 15, lineHeight: 21, color: C.muted },
  countdown: { flexDirection: 'row', alignItems: 'center', gap: 20, marginTop: 24, marginBottom: 24 },
  countLabel: { fontSize: 20, fontWeight: '700', color: C.text },
  deadline: { flexShrink: 1, fontSize: 15, lineHeight: 21, color: C.muted },
  daysLeft: { fontSize: 15, lineHeight: 21, fontWeight: '600', color: C.text },
  progress: { marginTop: 14, fontSize: 15, fontWeight: '600', color: C.text },
  forecast: { marginTop: 3, fontSize: 15, lineHeight: 21, color: C.muted },
  dailyRow: { flexDirection: 'row', gap: 12 },
  dailyIcon: { marginTop: 3 },
  switch: { marginBottom: 16 },
  planIntro: { marginBottom: 14, paddingHorizontal: 4, fontSize: 15, lineHeight: 21, color: C.muted },
  strip: { marginHorizontal: -GUTTER, marginBottom: 10, flexGrow: 0 },
  stripContent: { paddingHorizontal: GUTTER, gap: 8 },
  groupCard: { width: 146, minHeight: 148, padding: 16, gap: 6, borderRadius: 22, backgroundColor: C.list },
  groupPicked: { backgroundColor: '#3A3A3C' },
  groupDate: { fontSize: 13, color: C.muted },
  groupName: { fontSize: 16, lineHeight: 20, fontWeight: '600', color: C.text },
  groupDays: { marginBottom: 4, fontSize: 15, fontWeight: '600', color: C.text },
  tasksCard: { paddingHorizontal: 0, paddingTop: 0, paddingBottom: 4, overflow: 'hidden' },
  tasksHead: { padding: 20, gap: 6 },
  groupTitle: { fontSize: 20, lineHeight: 25, fontWeight: '700', color: C.text },
  headLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12 },
  headNote: { fontSize: 15, lineHeight: 21, color: C.muted },
  planRow: { flexDirection: 'row', alignItems: 'center', minHeight: 58, paddingLeft: 8, paddingRight: 16, paddingVertical: 9, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.separator },
  planText: { flex: 1, minHeight: 40, justifyContent: 'center', paddingRight: 10 },
  itemText: { fontSize: 17, lineHeight: 22, color: C.text },
  itemDone: { color: C.muted, textDecorationLine: 'line-through' },
  itemNote: { marginTop: 2, fontSize: 15, lineHeight: 20, color: C.muted },
  todayButton: { minHeight: 32, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 16, backgroundColor: C.control },
  todayText: { fontSize: 13, fontWeight: '600', color: C.text },
  addRow: { paddingVertical: 4 },
  addIcon: { width: 44, alignItems: 'center' },
  addText: { fontSize: 17, color: C.muted },
  markRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  markValue: { fontSize: 20, fontWeight: '700', color: C.text, fontVariant: ['tabular-nums'] },
  goalCard: { marginBottom: 10, borderRadius: 26, padding: 20, backgroundColor: C.list },
  goalTitle: { flex: 1, fontSize: 18, lineHeight: 23, fontWeight: '600', color: C.text },
  goalDaily: { marginTop: 6, fontSize: 15, lineHeight: 21, color: C.text },
  goalFoot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, marginTop: 14 },
  noDeadline: { fontSize: 15, color: C.muted },
});
