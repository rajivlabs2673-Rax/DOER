/** "Start my day", then a live clock: time since you started, and time left until bedtime. */
import { DatePicker, Host } from '@expo/ui/swift-ui';
import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Alert, AppState, StyleSheet, Text, View } from 'react-native';

import { bedtimeAt, resetMyDay, setBedtime, startMyDay, useMyDay } from '../lib/myDay';
import { C } from '../lib/theme';
import { DotMatrix } from './DotMatrix';
import { GlassButton } from './Glass';
import { Bar, Card, TextButton } from './Page';

export function MyDayCard() {
  const [now, setNow] = useState(() => Date.now());
  const my = useMyDay(now);
  const started = my.startedAt !== null;

  // Every second while the clock runs; otherwise just often enough to notice a new day.
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const id = setInterval(tick, started ? 1000 : 30_000);
    const app = AppState.addEventListener('change', (s) => s === 'active' && tick());
    return () => {
      clearInterval(id);
      app.remove();
    };
  }, [started]);

  const bedtime = bedtimeAt(my);
  const left = bedtime - now;
  const elapsed = started ? Math.max(0, now - my.startedAt!) : 0;

  const start = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    startMyDay();
    setNow(Date.now());
  };

  const confirmReset = () =>
    Alert.alert('Reset today’s clock?', 'The time since you started goes back to zero. Your bedtime stays.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset', style: 'destructive', onPress: resetMyDay },
    ]);

  return (
    <Card style={styles.card}>
      <View style={styles.top}>
        <Text style={styles.label}>MY DAY</Text>
        {started && <TextButton label="Reset" color={C.muted} onPress={confirmReset} />}
      </View>

      {started ? (
        <>
          <ClockRow label="Since you started" ms={elapsed} />
          <ClockRow label={left >= 0 ? 'Until bedtime' : 'Past bedtime'} ms={Math.abs(left)} color={left >= 0 ? C.white : C.red} />
          <Bar done={elapsed} total={Math.max(1, bedtime - my.startedAt!)} label="Day used" />
          <Text style={styles.sub}>{`Started at ${formatTime(my.startedAt!)}`}</Text>
        </>
      ) : (
        <GlassButton label="Start My Day" icon="sun.max.fill" prominent height={54} onPress={start} />
      )}

      <Host style={styles.picker} colorScheme="dark">
        <DatePicker
          title="Bedtime tonight"
          selection={new Date(bedtime)}
          displayedComponents={['hourAndMinute']}
          onDateChange={(d) => {
            setBedtime(d.getHours() * 60 + d.getMinutes());
            setNow(Date.now());
          }}
        />
      </Host>
    </Card>
  );
}

function ClockRow({ label, ms, color = C.white }: { label: string; ms: number; color?: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <DotMatrix text={hms(ms)} dot={3.6} color={color} offColor={C.dotOff} />
    </View>
  );
}

/** "09:05:30" */
function hms(ms: number) {
  const total = Math.floor(ms / 1000);
  return [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60].map((n) => String(n).padStart(2, '0')).join(':');
}

const formatTime = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

const styles = StyleSheet.create({
  card: { marginBottom: 12, gap: 16 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontSize: 13, fontWeight: '500', color: C.muted },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  rowLabel: { flexShrink: 1, fontSize: 15, lineHeight: 20, color: C.text },
  sub: { marginTop: -6, fontSize: 15, color: C.muted },
  picker: { height: 40, width: '100%' },
});
