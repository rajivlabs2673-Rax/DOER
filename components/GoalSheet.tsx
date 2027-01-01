/** Add or change a goal: its name, what reaching it looks like, and a real deadline. */
import { DatePicker, Host } from '@expo/ui/swift-ui';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { daysLeft, longDate, toDate } from '../lib/dates';
import { byPosition, goals, makeMain, reconcile, updateGoal, type Area, type Goal } from '../lib/goals';
import { dayOffset, localDay } from '../lib/tasks';
import { C } from '../lib/theme';
import { TextButton } from './Page';

const AREAS: { id: Area; name: string }[] = [
  { id: 'study', name: 'Study' },
  { id: 'body', name: 'Body' },
  { id: 'mind', name: 'Mind' },
  { id: 'startup', name: 'Startup' },
  { id: 'money', name: 'Money' },
  { id: 'people', name: 'People' },
  { id: 'future', name: 'Future' },
];

/** `goal` is null for a new one. Mount it only while it's open. */
export function GoalSheet({ goal, today, onClose }: { goal: Goal | null; today: string; onClose: () => void }) {
  const [title, setTitle] = useState(goal?.title ?? '');
  const [target, setTarget] = useState(goal?.target ?? '');
  const [deadline, setDeadline] = useState(goal?.deadline ?? null);
  const [area, setArea] = useState<Area>(goal?.area ?? 'study');
  const [active, setActive] = useState(goal ? !goal.paused : false);
  const [main, setMain] = useState(goal?.isMain ?? false);
  const canSave = title.trim().length > 0;

  const save = () => {
    if (!canSave) return;
    const fields = { title: title.trim().slice(0, 120), target: target.trim().slice(0, 300), deadline, area, paused: !active && !main };
    let id = goal?.id;
    if (id) updateGoal(id, (g) => ({ ...g, ...fields }));
    else {
      const now = Date.now();
      const last = goals.get().filter((g) => !g.deleted).sort(byPosition).pop();
      id = `g-${now.toString(36)}`;
      goals.put({ id, ...fields, isMain: false, why: '', position: (last?.position ?? 0) + 10, createdAt: now, updatedAt: now, deleted: false });
    }
    if (main) makeMain(id);
    reconcile();
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onClose();
  };

  const remove = () =>
    Alert.alert('Delete this goal?', goal?.title, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          goals.remove(goal!.id);
          onClose();
        },
      },
    ]);

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.sheet}>
        <View style={styles.bar}>
          <TextButton label="Cancel" onPress={onClose} color={C.muted} />
          <Text style={styles.barTitle}>{goal ? 'Edit goal' : 'New goal'}</Text>
          <TextButton label="Save" onPress={save} color={canSave ? C.white : C.faint} />
        </View>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
          <Text style={styles.label}>Goal</Text>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            placeholder="What do you want to reach?"
            placeholderTextColor={C.muted}
            maxLength={120}
            autoFocus={!goal}
            multiline
            scrollEnabled={false}
            submitBehavior="blurAndSubmit"
            keyboardAppearance="dark"
          />
          <Text style={styles.label}>You’ve reached it when</Text>
          <TextInput
            style={styles.input}
            value={target}
            onChangeText={setTarget}
            placeholder="Something you can check"
            placeholderTextColor={C.muted}
            maxLength={300}
            multiline
            scrollEnabled={false}
            submitBehavior="blurAndSubmit"
            keyboardAppearance="dark"
          />

          <Text style={styles.label}>Deadline</Text>
          <View style={styles.group}>
            <Row title="Has a deadline" value={!!deadline} onChange={(on) => setDeadline(on ? dayOffset(today, 30) : null)} />
            {deadline && (
              <View style={styles.dateRow}>
                <Host style={styles.picker} colorScheme="dark">
                  <DatePicker
                    title="Date"
                    selection={toDate(deadline)}
                    displayedComponents={['date']}
                    onDateChange={(d) => setDeadline(localDay(d.getTime()))}
                  />
                </Host>
                <Text style={styles.sub}>{`${longDate(deadline)}: ${daysLeft(today, deadline).toLowerCase()}`}</Text>
              </View>
            )}
          </View>

          <Text style={styles.label}>Area</Text>
          <View style={styles.areas}>
            {AREAS.map((a) => {
              const on = a.id === area;
              return (
                <Pressable
                  key={a.id}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setArea(a.id);
                  }}
                  style={[styles.area, on && { backgroundColor: C.white }]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                >
                  <Text style={[styles.areaText, on && { color: '#000' }]}>{a.name}</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={[styles.group, { marginTop: 26 }]}>
            {!goal?.isMain && <Row title="Make it the main goal" sub="It comes first on Today" value={main} onChange={setMain} />}
            {!main && <Row title="Working on it now" sub="Off moves it to Later" value={active} onChange={setActive} />}
            {goal?.isMain && <Text style={[styles.sub, { padding: 14 }]}>This is your main goal. To change it, open another goal and make that one the main goal.</Text>}
          </View>

          {goal && (
            <Pressable onPress={remove} style={styles.delete} accessibilityRole="button">
              <Text style={styles.deleteText}>Delete goal</Text>
            </Pressable>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

function Row({ title, sub, value, onChange }: { title: string; sub?: string; value: boolean; onChange: (on: boolean) => void }) {
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        {!!sub && <Text style={styles.sub}>{sub}</Text>}
      </View>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={title} />
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: C.bg },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, height: 60 },
  barTitle: { fontSize: 17, fontWeight: '700', color: C.text },
  body: { padding: 20, paddingTop: 4, paddingBottom: 60 },
  label: { marginTop: 22, marginBottom: 8, fontSize: 15, fontWeight: '600', color: C.muted },
  input: { padding: 14, borderRadius: 14, backgroundColor: C.list, fontSize: 17, color: C.text },
  group: { borderRadius: 14, backgroundColor: C.list },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  rowTitle: { fontSize: 17, color: C.text },
  sub: { marginTop: 2, fontSize: 14, lineHeight: 19, color: C.muted },
  dateRow: { paddingHorizontal: 14, paddingBottom: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.separator, paddingTop: 8 },
  picker: { height: 44, width: '100%' },
  areas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  area: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: C.list },
  areaText: { fontSize: 15, fontWeight: '600', color: C.text },
  delete: { marginTop: 26, minHeight: 50, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: C.list },
  deleteText: { fontSize: 17, fontWeight: '600', color: C.red },
});
