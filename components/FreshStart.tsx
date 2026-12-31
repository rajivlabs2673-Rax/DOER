/**
 * Shown once, the first time DOER 2 opens: start from nothing, or keep the old data.
 * You press it yourself; nothing is cleared until you do.
 */
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Alert, Modal, StyleSheet, Switch, Text, View } from 'react-native';

import { freshStart, freshStartDone, skipFreshStart } from '../lib/freshStart';
import { useAccount } from '../lib/sync';
import { C } from '../lib/theme';
import { GlassButton } from './Glass';

export function FreshStartPrompt() {
  const [open, setOpen] = useState(() => !freshStartDone());
  const account = useAccount();
  const [everywhere, setEverywhere] = useState(true);
  const [busy, setBusy] = useState(false);
  if (!open) return null;

  const signedIn = !!account.email;

  const run = () =>
    Alert.alert(
      'Start fresh?',
      everywhere && signedIn
        ? 'Every old to-do, streak day and log is cleared on this iPhone and in your account, so the browser extension starts clean too. Your goals and plan stay. This can\u2019t be undone.'
        : 'Every old to-do, streak day and log is cleared on this iPhone. Your goals and plan stay. This can\u2019t be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Start Fresh',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              await freshStart(everywhere && signedIn);
              void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              setOpen(false);
            } catch (e) {
              Alert.alert('Couldn\u2019t clear everything', String((e as Error)?.message ?? e));
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    );

  const keep = () => {
    skipFreshStart();
    setOpen(false);
  };

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={keep}>
      <View style={styles.sheet}>
        <Text style={styles.kicker}>DOER 2</Text>
        <Text style={styles.title}>A clean start from today</Text>
        <Text style={styles.body}>
          DOER now holds your goals. Your main goal comes first: each day shows your daily minimum, then the next task
          of its plan, then your own to-dos.
        </Text>
        <Text style={styles.body}>Clear everything from before, so nothing old is staring at you?</Text>

        {signedIn && (
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Clear it in your account too</Text>
              <Text style={styles.rowSub}>The browser extension drops the old to-dos as well.</Text>
            </View>
            <Switch value={everywhere} onValueChange={setEverywhere} />
          </View>
        )}

        <View style={{ flex: 1 }} />
        <GlassButton label={busy ? 'Clearing\u2026' : 'Start Fresh'} icon="sparkles" prominent disabled={busy} onPress={run} height={56} />
        <GlassButton label="Keep My Old Data" onPress={keep} height={46} style={{ marginTop: 12 }} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: C.bg, padding: 28, paddingTop: 40, paddingBottom: 40 },
  kicker: { fontSize: 13, fontWeight: '600', letterSpacing: 1.2, color: C.muted },
  title: { marginTop: 8, fontSize: 30, fontWeight: '800', color: C.text },
  body: { marginTop: 14, fontSize: 16, lineHeight: 23, color: C.text },
  row: {
    marginTop: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 14,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.cardBorder,
  },
  rowTitle: { fontSize: 16, fontWeight: '600', color: C.text },
  rowSub: { marginTop: 2, fontSize: 13, color: C.muted },
});
