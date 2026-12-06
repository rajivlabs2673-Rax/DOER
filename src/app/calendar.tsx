import { Button, Chart, HStack, Host, List, Picker, RNHostView, Section, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  buttonStyle,
  controlSize,
  font,
  foregroundStyle,
  frame,
  listRowBackground,
  listRowInsets,
  listStyle,
  monospacedDigit,
  padding,
  pickerStyle,
  scrollDismissesKeyboard,
  tag,
} from '@expo/ui/swift-ui/modifiers';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ProgressRing } from '../../components/ProgressRing';
import { SmartPlan } from '../../components/SmartPlan';
import { StatusBarFade } from '../../components/StatusBarFade';
import { NewTaskRow, TaskRows } from '../../components/TaskRows';
import { tapToDismiss } from '../../lib/keyboard';
import { carryOver, dayOffset, progress, tasksFor, tomorrow, useTasks, useToday, type Task } from '../../lib/tasks';

type Tab = 'today' | 'tomorrow';
const MUTED = '#8E8E93';

const dayName = (day: string, opts: Intl.DateTimeFormatOptions) => {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d).toLocaleDateString([], opts);
};

/** Today, plan tomorrow, and the last 14 days, as a native iOS list. */
export default function Calendar() {
  const tasks = useTasks();
  const today = useToday();
  const [tab, setTab] = useState<Tab>('today');
  const [voiceOpen, setVoiceOpen] = useState(false);

  const day = tab === 'today' ? today : tomorrow();
  const list = tasksFor(tasks, day);
  const p = progress(list);
  const yesterday = dayOffset(today, -1);
  const leftover = tasksFor(tasks, yesterday).filter((t) => !t.done);

  return (
    <View style={styles.screen} {...tapToDismiss}>
      <Host style={styles.screen} colorScheme="dark">
        <List modifiers={[listStyle('insetGrouped'), scrollDismissesKeyboard('never')]}>
          <Section>
            <VStack
              alignment="leading"
              spacing={14}
              modifiers={[listRowBackground('clear'), listRowInsets({ top: 0, bottom: 0, leading: 0, trailing: 0 })]}
            >
              <Text modifiers={[font({ size: 34, weight: 'bold' })]}>Calendar</Text>
              <Text modifiers={[font({ textStyle: 'subheadline' }), foregroundStyle(MUTED)]}>
                {dayName(today, { weekday: 'long', day: 'numeric', month: 'long' })}
              </Text>
              <Picker
                selection={tab}
                onSelectionChange={(t: Tab) => {
                  Haptics.selectionAsync();
                  setTab(t);
                }}
                // A little room on each side, so the list row doesn't cut off the rounded ends.
                modifiers={[pickerStyle('segmented'), controlSize('large'), padding({ horizontal: 3, top: 4 })]}
              >
                <Text modifiers={[tag('today')]}>Today</Text>
                <Text modifiers={[tag('tomorrow')]}>Plan Tomorrow</Text>
              </Picker>
            </VStack>
          </Section>

          <Section
            footer={
              <Text>{`Tap a to-do to edit it. Swipe right to move it to ${tab === 'today' ? 'tomorrow' : 'today'}, left to delete. Press and hold for more.`}</Text>
            }
          >
            <HStack spacing={16} modifiers={[padding({ vertical: 6 })]}>
              <RNHostView matchContents>
                <View style={styles.ring}>
                  <ProgressRing pct={p.pct} size={96} sublabel={p.total ? `${p.done} OF ${p.total}` : 'NO TASKS'} />
                </View>
              </RNHostView>
              <VStack alignment="leading" spacing={4}>
                <Text modifiers={[font({ textStyle: 'headline' })]}>
                  {tab === 'today' ? 'What gets done today' : 'Tomorrow’s plan'}
                </Text>
                <Text modifiers={[font({ textStyle: 'subheadline' }), foregroundStyle(MUTED)]}>
                  {tab === 'today'
                    ? p.total === 0
                      ? 'Write down what you’ll finish today. Tick each one off as you go.'
                      : p.pct === 100
                        ? 'All done. You’re good to go for today.'
                        : `${p.total - p.done} left. Keep going.`
                    : 'Write tonight what you’ll do tomorrow, so you can start straight away.'}
                </Text>
              </VStack>
              <Spacer />
            </HStack>
            {tab === 'today' && leftover.length > 0 ? (
              <HStack>
                <Text modifiers={[foregroundStyle(MUTED)]}>{`${leftover.length} unfinished from yesterday`}</Text>
                <Spacer />
                <Button
                  label="Move to Today"
                  onPress={() => carryOver(yesterday)}
                  modifiers={[buttonStyle('bordered')]}
                />
              </HStack>
            ) : null}
            <TaskRows tasks={list} day={day} />
            <NewTaskRow
              key={day}
              day={day}
              placeholder={tab === 'today' ? 'New to-do' : 'e.g. Physics: Ray optics'}
              onVoice={() => setVoiceOpen(true)}
            />
          </Section>

          <History tasks={tasks} today={today} />
        </List>
      </Host>
      <StatusBarFade />
      <SmartPlan
        visible={voiceOpen}
        onClose={() => setVoiceOpen(false)}
        today={today}
        forTomorrow={tab === 'tomorrow'}
      />
    </View>
  );
}

function History({ tasks, today }: { tasks: Task[]; today: string }) {
  const days = Array.from({ length: 14 }, (_, i) => dayOffset(today, i - 13));
  const stats = days.map((d) => ({ day: d, ...progress(tasksFor(tasks, d)) }));
  let streak = 0;
  for (let i = stats.length - 1; i >= 0; i--) {
    const s = stats[i]!;
    if (s.total > 0 && s.pct === 100) streak++;
    else if (i === stats.length - 1) continue; // today may still be in progress
    else break;
  }
  const planned = stats.filter((s) => s.total > 0);
  const avg = planned.length ? Math.round(planned.reduce((a, s) => a + s.pct, 0) / planned.length) : 0;
  // Day of the month on the x axis: unique across 14 days, unlike weekday letters.
  const data = planned.map((s) => ({ x: dayName(s.day, { day: 'numeric', month: 'short' }), y: s.pct }));

  return (
    <Section title="Last 14 Days">
      <HStack spacing={24}>
        <VStack alignment="leading" spacing={2}>
          <Text modifiers={[font({ textStyle: 'subheadline' }), foregroundStyle(MUTED)]}>Average</Text>
          <Text modifiers={[font({ size: 28, weight: 'semibold' }), monospacedDigit()]}>{`${avg}%`}</Text>
        </VStack>
        <VStack alignment="leading" spacing={2}>
          <Text modifiers={[font({ textStyle: 'subheadline' }), foregroundStyle(MUTED)]}>100% in a row</Text>
          <Text modifiers={[font({ size: 28, weight: 'semibold' }), monospacedDigit()]}>
            {`${streak} day${streak === 1 ? '' : 's'}`}
          </Text>
        </VStack>
        <Spacer />
      </HStack>
      {data.length > 0 ? (
        <Chart
          type="line"
          data={data}
          showGrid
          animate
          lineStyle={{ color: '#FFFFFF', width: 2.5, pointStyle: 'circle', pointSize: 30 }}
          modifiers={[frame({ height: 180 }), foregroundStyle('#FFFFFF')]}
        />
      ) : (
        <Text modifiers={[foregroundStyle(MUTED)]}>Plan a day to start your graph.</Text>
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  ring: { width: 96, height: 96 },
});
