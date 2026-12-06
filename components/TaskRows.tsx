/**
 * To-do rows built from real SwiftUI list rows (Expo UI), so they behave exactly like Reminders:
 * tap the circle to tick, tap the words to edit in place (Return or tapping away saves, empty deletes),
 * swipe left for the system Delete, swipe right to move it to tomorrow (or back to today),
 * press and hold for a menu, and a "New to-do" row at the bottom.
 * Sub-to-dos (steps) sit indented under their to-do with their own circles; ticking all of them
 * ticks the to-do. Add one from the to-do's menu (press and hold › Add Sub-to-do).
 * Render inside a SwiftUI <List> / <Section>.
 */
import {
  Button,
  ContextMenu,
  HStack,
  Image,
  SwipeActions,
  Text,
  TextField,
  useNativeState,
  VStack,
} from "@expo/ui/swift-ui";
import {
  contentShape,
  font,
  foregroundStyle,
  lineLimit,
  onSubmit,
  padding,
  shapes,
  strikethrough,
  submitLabel,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import type { TextFieldRef } from "@expo/ui/swift-ui";
import * as Haptics from "expo-haptics";
import { useEffect, useRef, useState } from "react";
import { Alert } from "react-native";

import { noteFieldActivity } from "../lib/keyboard";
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
} from "../lib/tasks";

const MUTED = "#8E8E93";
const FAINT = "#48484A";

/** `day` is the day being shown; it decides whether a row offers "Do Tomorrow" or "Do Today". */
export function TaskRows({ tasks, day }: { tasks: Task[]; day: string }) {
  return (
    <>
      {tasks.map((t) => (
        <TaskWithSteps key={t.id} task={t} day={day} />
      ))}
    </>
  );
}

function TaskWithSteps({ task, day }: { task: Task; day: string }) {
  return (
    <>
      <TaskRow task={task} day={day} />
      {task.steps.map((s) => (
        <StepRow key={s.id} taskId={task.id} step={s} />
      ))}
    </>
  );
}

function TaskRow({ task, day }: { task: Task; day: string }) {
  const text = useNativeState(task.text);
  const [editing, setEditing] = useState(false);

  // A change from the browser shows up here, unless the to-do is being typed in.
  useEffect(() => {
    if (!editing && text.get() !== task.text) text.set(task.text);
  }, [task.text, editing, text]);

  const save = () => {
    const value = text.get().trim();
    if (!value) deleteTask(task.id);
    else if (value !== task.text) editTask(task.id, value, task.note);
  };

  const toggle = () => {
    Haptics.impactAsync(
      task.done
        ? Haptics.ImpactFeedbackStyle.Light
        : Haptics.ImpactFeedbackStyle.Medium,
    );
    setDone(task.id, !task.done);
  };

  const editNote = () =>
    Alert.prompt(
      task.note ? "Edit Note" : "Add Note",
      task.text,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Save",
          onPress: (note?: string) =>
            editTask(task.id, task.text, (note ?? "").trim()),
        },
      ],
      "plain-text",
      task.note,
    );

  const remove = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    deleteTask(task.id);
  };

  const newStep = () =>
    Alert.prompt(
      "Add Sub-to-do",
      task.text,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Add", onPress: (value?: string) => addStep(task.id, value ?? "") },
      ],
      "plain-text",
    );

  // On today's list (or earlier): push to tomorrow. On the tomorrow list: bring back to today.
  const later = day <= today();
  const move = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    moveTask(task.id, later ? tomorrow() : today());
  };
  const moveLabel = later ? "Do Tomorrow" : "Do Today";
  const moveIcon = later ? "arrow.turn.up.right" : "arrow.uturn.backward";

  const stepsDone = task.steps.filter((s) => s.done).length;

  return (
    <SwipeActions>
      {task.done ? null : (
        <SwipeActions.Actions edge="leading" allowsFullSwipe>
          <Button
            label={later ? "Tomorrow" : "Today"}
            systemImage={moveIcon}
            onPress={move}
            modifiers={[tint("#0A84FF")]}
          />
        </SwipeActions.Actions>
      )}
      <SwipeActions.Actions edge="trailing" allowsFullSwipe>
        <Button
          label="Delete"
          systemImage="trash"
          role="destructive"
          onPress={remove}
        />
      </SwipeActions.Actions>
      <ContextMenu>
        <ContextMenu.Items>
          <Button
            label={task.done ? "Mark as Not Done" : "Mark as Done"}
            systemImage={task.done ? "circle" : "checkmark.circle"}
            onPress={toggle}
          />
          {task.done ? null : (
            <Button label={moveLabel} systemImage={moveIcon} onPress={move} />
          )}
          <Button
            label="Add Sub-to-do"
            systemImage="list.bullet.indent"
            onPress={newStep}
          />
          <Button
            label={task.note ? "Edit Note" : "Add Note"}
            systemImage="note.text"
            onPress={editNote}
          />
          <Button
            label="Delete"
            systemImage="trash"
            role="destructive"
            onPress={remove}
          />
        </ContextMenu.Items>
        <ContextMenu.Trigger>
          <HStack spacing={12} alignment="firstTextBaseline">
            <Image
              systemName={task.done ? "checkmark.circle.fill" : "circle"}
              size={22}
              color={task.done ? "#FFFFFF" : FAINT}
              onPress={toggle}
              modifiers={[
                contentShape(shapes.rectangle()),
                padding({ vertical: 2 }),
              ]}
            />
            <VStack alignment="leading" spacing={2}>
              <TextField
                text={text}
                axis="vertical"
                maxLength={200}
                onFocusChange={(focused) => {
                  setEditing(focused);
                  if (focused) noteFieldActivity();
                  else save();
                }}
                onSelectionChange={noteFieldActivity}
                modifiers={[
                  submitLabel("done"),
                  onSubmit(save),
                  foregroundStyle(task.done ? MUTED : "#FFFFFF"),
                  strikethrough({ isActive: task.done, pattern: "solid", color: MUTED }),
                ]}
              />
              {task.note ? (
                <Text
                  modifiers={[
                    font({ textStyle: "subheadline" }),
                    foregroundStyle(MUTED),
                    lineLimit(3),
                  ]}
                >
                  {task.note}
                </Text>
              ) : null}
              {task.steps.length > 0 ? (
                <Text
                  modifiers={[
                    font({ textStyle: "footnote" }),
                    foregroundStyle(MUTED),
                  ]}
                >
                  {`${stepsDone} of ${task.steps.length} done`}
                </Text>
              ) : null}
            </VStack>
          </HStack>
        </ContextMenu.Trigger>
      </ContextMenu>
    </SwipeActions>
  );
}

/** A sub-to-do, indented under its to-do. Same gestures as a to-do: tap the circle, tap to edit, swipe to delete. */
function StepRow({ taskId, step }: { taskId: string; step: Step }) {
  const text = useNativeState(step.text);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!editing && text.get() !== step.text) text.set(step.text);
  }, [step.text, editing, text]);

  const save = () => {
    const value = text.get().trim();
    if (value !== step.text) editStep(taskId, step.id, value); // empty removes it
  };

  const toggle = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setStepDone(taskId, step.id, !step.done);
  };

  return (
    <SwipeActions>
      <SwipeActions.Actions edge="trailing" allowsFullSwipe>
        <Button
          label="Delete"
          systemImage="trash"
          role="destructive"
          onPress={() => deleteStep(taskId, step.id)}
        />
      </SwipeActions.Actions>
      <HStack
        spacing={10}
        alignment="firstTextBaseline"
        modifiers={[padding({ leading: 34 })]}
      >
        <Image
          systemName={step.done ? "checkmark.circle.fill" : "circle"}
          size={18}
          color={step.done ? "#FFFFFF" : FAINT}
          onPress={toggle}
          modifiers={[contentShape(shapes.rectangle()), padding({ vertical: 2 })]}
        />
        <TextField
          text={text}
          axis="vertical"
          maxLength={200}
          onFocusChange={(focused) => {
            setEditing(focused);
            if (focused) noteFieldActivity();
            else save();
          }}
          onSelectionChange={noteFieldActivity}
          modifiers={[
            submitLabel("done"),
            onSubmit(save),
            font({ textStyle: "subheadline" }),
            foregroundStyle(step.done ? MUTED : "#FFFFFF"),
            strikethrough({ isActive: step.done, pattern: "solid", color: MUTED }),
          ]}
        />
      </HStack>
    </SwipeActions>
  );
}

/** The last row: type a to-do and press Return to add it. The mic opens Speak Your Plan. */
export function NewTaskRow({
  day,
  placeholder,
  onVoice,
}: {
  day: string;
  placeholder: string;
  onVoice?: () => void;
}) {
  const text = useNativeState("");
  const field = useRef<TextFieldRef>(null);
  const [typed, setTyped] = useState(false);
  const [added, setAdded] = useState(0);

  // Stay in the field after adding, like Reminders, so the next to-do can be typed straight away.
  useEffect(() => {
    if (added) void field.current?.focus();
  }, [added]);

  const add = () => {
    const value = text.get().trim();
    if (!value) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    addTask(day, value);
    setTyped(false);
    text.set("");
    setAdded((n) => n + 1);
  };

  return (
    <HStack spacing={12}>
      <Image
        systemName="plus.circle.fill"
        size={22}
        color={typed ? "#FFFFFF" : FAINT}
      />
      <TextField
        ref={field}
        text={text}
        placeholder={placeholder}
        maxLength={200}
        onTextChange={(t) => setTyped(!!t.trim())}
        onFocusChange={(focused) => focused && noteFieldActivity()}
        onSelectionChange={noteFieldActivity}
        modifiers={[submitLabel("done"), onSubmit(add)]}
      />
      {typed ? (
        <Image
          systemName="arrow.up.circle.fill"
          size={26}
          color="#FFFFFF"
          onPress={add}
        />
      ) : onVoice ? (
        <Image
          systemName="mic.fill"
          size={18}
          color={MUTED}
          onPress={onVoice}
        />
      ) : null}
    </HStack>
  );
}
