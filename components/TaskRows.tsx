/**
 * To-do rows for Today: tap the circle to tick, tap the words to edit in place (Return or tapping away
 * saves, empty deletes), swipe left to delete, swipe right to move it to tomorrow (or back to today),
 * press and hold for everything else, and a "New to-do" row at the bottom.
 * Sub-to-dos (steps) sit indented under their to-do; ticking all of them ticks the to-do.
 */
import * as Haptics from 'expo-haptics';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ActionSheetIOS, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';

import { noteFieldActivity } from '../lib/keyboard';
import {
  addStep,
  addTask,
  deleteStep,
  deleteTask,
  editStep,
  editTask,
  moveTask,
  setDone,
  setStepDone,
  today,
  tomorrow,
  type Step,
  type Task,
} from '../lib/tasks';
import { C } from '../lib/theme';
import { Tick } from './Page';

/** `day` is the day being shown; it decides whether a row offers "Tomorrow" or "Today". */
export function TaskRows({ tasks, day }: { tasks: Task[]; day: string }) {
  return (
    <>
      {tasks.map((t, i) => (
        <View key={t.id}>
          {i > 0 && <View style={styles.divider} />}
          <TaskRow task={t} day={day} />
          {t.steps.map((s) => (
            <StepRow key={s.id} taskId={t.id} step={s} />
          ))}
        </View>
      ))}
    </>
  );
}

function TaskRow({ task, day }: { task: Task; day: string }) {
  const toggle = () => {
    void Haptics.impactAsync(task.done ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium);
    setDone(task.id, !task.done);
  };
  const remove = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    deleteTask(task.id);
  };
  const later = day <= today();
  const move = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    moveTask(task.id, later ? tomorrow() : today());
  };
  const editNote = () =>
    Alert.prompt(
      task.note ? 'Edit note' : 'Add note',
      task.text,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Save', onPress: (note?: string) => editTask(task.id, task.text, (note ?? '').trim()) },
      ],
      'plain-text',
      task.note,
    );
  const newStep = () =>
    Alert.prompt('Add sub-to-do', task.text, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Add', onPress: (value?: string) => addStep(task.id, value ?? '') },
    ]);

  const menu = () => {
    void Haptics.selectionAsync();
    const actions: { label: string; run: () => void }[] = [
      { label: task.done ? 'Mark as not done' : 'Mark as done', run: toggle },
      ...(task.done ? [] : [{ label: later ? 'Do tomorrow' : 'Do today', run: move }]),
      { label: 'Add sub-to-do', run: newStep },
      { label: task.note ? 'Edit note' : 'Add note', run: editNote },
      { label: 'Delete', run: remove },
    ];
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: task.text,
        options: [...actions.map((a) => a.label), 'Cancel'],
        cancelButtonIndex: actions.length,
        destructiveButtonIndex: actions.length - 1,
        userInterfaceStyle: 'dark',
      },
      (i) => actions[i]?.run(),
    );
  };

  const stepsDone = task.steps.filter((s) => s.done).length;

  return (
    <ReanimatedSwipeable
      friction={1.6}
      overshootFriction={8}
      renderLeftActions={
        task.done
          ? undefined
          : (_p, _t, row) => (
              <SwipeButton
                label={later ? 'Tomorrow' : 'Today'}
                icon={later ? 'arrow.turn.up.right' : 'arrow.uturn.backward'}
                color="#0A84FF"
                onPress={() => {
                  row.close();
                  move();
                }}
              />
            )
      }
      renderRightActions={() => <SwipeButton label="Delete" icon="trash.fill" color={C.red} onPress={remove} />}
    >
      <View style={styles.row}>
        <Tick done={task.done} onPress={toggle} label={task.text} />
        <EditableText
          value={task.text}
          done={task.done}
          onLongPress={menu}
          onSave={(v) => (v ? editTask(task.id, v, task.note) : deleteTask(task.id))}
        >
          {/* The note stays when it's done, so ticking never changes the row's height. */}
          {!!task.note && (
            <Text style={styles.note} numberOfLines={3}>
              {task.note}
            </Text>
          )}
          {task.steps.length > 0 && <Text style={styles.note}>{`${stepsDone} of ${task.steps.length} done`}</Text>}
        </EditableText>
      </View>
    </ReanimatedSwipeable>
  );
}

/** A sub-to-do, indented under its to-do. Tap the circle, tap to edit, swipe to delete. */
function StepRow({ taskId, step }: { taskId: string; step: Step }) {
  return (
    <ReanimatedSwipeable
      friction={1.6}
      overshootFriction={8}
      renderRightActions={() => (
        <SwipeButton label="Delete" icon="trash.fill" color={C.red} onPress={() => deleteStep(taskId, step.id)} />
      )}
    >
      <View style={[styles.row, styles.step]}>
        <Tick
          done={step.done}
          size={18}
          label={step.text}
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setStepDone(taskId, step.id, !step.done);
          }}
        />
        <EditableText value={step.text} done={step.done} small onSave={(v) => editStep(taskId, step.id, v)} />
      </View>
    </ReanimatedSwipeable>
  );
}

/** Words that turn into a text field when tapped. Changes from sync show up unless it's being edited. */
function EditableText({
  value,
  done,
  small = false,
  onSave,
  onLongPress,
  children,
}: {
  value: string;
  done: boolean;
  small?: boolean;
  onSave: (value: string) => void;
  onLongPress?: () => void;
  children?: ReactNode;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const font = small ? styles.stepText : styles.text;

  const save = () => {
    if (draft === null) return;
    const next = draft.trim();
    setDraft(null);
    if (next !== value) onSave(next);
  };

  if (draft !== null)
    return (
      <View style={styles.words}>
        <TextInput
          style={[font, styles.input]}
          value={draft}
          onChangeText={setDraft}
          onFocus={noteFieldActivity}
          onSelectionChange={noteFieldActivity}
          onBlur={save}
          autoFocus
          multiline
          scrollEnabled={false}
          submitBehavior="blurAndSubmit"
          returnKeyType="done"
          maxLength={200}
          keyboardAppearance="dark"
          selectionColor={C.white}
        />
        {children}
      </View>
    );
  return (
    <Pressable
      style={styles.words}
      onPress={() => setDraft(value)}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityHint={onLongPress ? 'Tap to edit. Press and hold for more.' : 'Tap to edit'}
    >
      <Text style={[font, done && styles.done]}>{value}</Text>
      {children}
    </Pressable>
  );
}

function SwipeButton({ label, icon, color, onPress }: { label: string; icon: SymbolViewProps['name']; color: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.swipe, { backgroundColor: color }]} accessibilityRole="button" accessibilityLabel={label}>
      <SymbolView name={icon} size={18} tintColor={C.white} />
      <Text style={styles.swipeText}>{label}</Text>
    </Pressable>
  );
}

/** The last row: type a to-do and press Return to add it. The mic opens Speak Your Plan. */
export function NewTaskRow({ day, placeholder, onVoice }: { day: string; placeholder: string; onVoice?: () => void }) {
  const [text, setText] = useState('');
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  const typed = !!text.trim();

  const add = () => {
    if (!typed) {
      field.current?.blur();
      return;
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    addTask(day, text);
    setText('');
  };

  return (
    <View style={styles.row}>
      <Pressable onPress={() => field.current?.focus()} style={styles.iconButton} accessibilityLabel="New to-do">
        <SymbolView name="plus.circle.fill" size={22} tintColor={typed ? C.white : C.dotIdle} />
      </Pressable>
      <TextInput
        ref={field}
        style={[styles.text, styles.newInput]}
        value={text}
        onChangeText={setText}
        onFocus={noteFieldActivity}
        onSelectionChange={noteFieldActivity}
        onSubmitEditing={add}
        submitBehavior="submit"
        returnKeyType="done"
        placeholder={placeholder}
        placeholderTextColor={C.muted}
        maxLength={200}
        keyboardAppearance="dark"
        selectionColor={C.white}
      />
      {typed ? (
        <Pressable onPress={add} style={styles.iconButton} accessibilityRole="button" accessibilityLabel="Add">
          <SymbolView name="arrow.up.circle.fill" size={26} tintColor={C.white} />
        </Pressable>
      ) : onVoice ? (
        <Pressable onPress={onVoice} style={styles.iconButton} accessibilityRole="button" accessibilityLabel="Speak your plan">
          <SymbolView name="mic.fill" size={19} tintColor={C.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 52, marginRight: 20, backgroundColor: C.separator },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingLeft: 8, paddingRight: 16, paddingVertical: 10, backgroundColor: C.list },
  step: { minHeight: 46, paddingLeft: 40, paddingVertical: 0 },
  words: { flex: 1, minHeight: 44, justifyContent: 'center' },
  text: { fontSize: 17, lineHeight: 22, color: C.white },
  stepText: { fontSize: 16, lineHeight: 21, color: C.white },
  input: { padding: 0, paddingTop: 0 },
  newInput: { flex: 1, minHeight: 44, lineHeight: undefined, padding: 0 },
  done: { color: C.muted, textDecorationLine: 'line-through' },
  note: { marginTop: 2, fontSize: 15, lineHeight: 20, color: C.muted },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  swipe: { width: 92, alignItems: 'center', justifyContent: 'center', gap: 4 },
  swipeText: { fontSize: 13, fontWeight: '600', color: C.white },
});
