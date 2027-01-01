/**
 * The passcode vault card inside Settings › Screen Time passcode.
 * Make a passcode → type it into Screen Time → DOER hides it. Asking for it takes 24 hours.
 */
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { C } from '../lib/theme';
import { vaultCancel, vaultCreate, vaultRequest, vaultReveal, vaultStatus, type VaultStatus } from '../lib/vault';
import { GlassButton } from './Glass';

export function Vault({ signedIn, locked }: { signedIn: boolean; /** A lock is running: the passcode stays hidden. */ locked: boolean }) {
  const [status, setStatus] = useState<VaultStatus | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const run = useCallback(async (fn: () => Promise<VaultStatus>) => {
    setBusy(true);
    setError(null);
    try {
      const s = await fn();
      setStatus(s);
      setCode(s.code ?? null);
    } catch (e) {
      setError(String((e as Error)?.message ?? e));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    vaultStatus().then(
      (s) => {
        if (!live) return;
        setStatus(s);
        setCode(s.code ?? null);
      },
      (e) => live && setError(String((e as Error)?.message ?? e)),
    );
    return () => {
      live = false;
    };
  }, [signedIn]);

  // Countdown, on the server's clock.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  if (!signedIn) {
    return (
      <View style={styles.box}>
        <Text style={styles.title}>Passcode vault</Text>
        <Text style={styles.body}>
          Sign in under Account below first. The vault keeps your passcode in your DOER account, so deleting the app
          doesn’t lose it.
        </Text>
      </View>
    );
  }

  const serverNow = now - (status?.skew ?? 0);
  const inSetup = !!status?.setupUntil && status.setupUntil > serverNow;
  const waiting = !!status?.readyAt && status.readyAt > serverNow;
  const ready = !!status?.readyAt && status.readyAt <= serverNow;

  const create = () => {
    const make = () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      void run(vaultCreate);
    };
    if (status?.exists) {
      Alert.alert(
        'Make a new passcode?',
        'Change your Screen Time passcode to the new one straight away: Settings › Screen Time › Change Screen Time Passcode. You’ll need the current one, which is shown here.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Make New Passcode', onPress: make },
        ],
      );
    } else make();
  };

  const ask = () =>
    Alert.alert(
      'Ask for your passcode?',
      'It shows here in 24 hours. Urges pass long before that. You can cancel any time.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Start 24 Hours', onPress: () => void run(vaultRequest) },
      ],
    );

  let content;
  if (!status) {
    content = <Text style={styles.body}>{error ?? 'Checking the vault…'}</Text>;
  } else if (locked && status.exists && !inSetup) {
    // The passcode opens Shortcuts and Screen Time, so it never shows during a lock, even after the 24 hours.
    content = (
      <Text style={styles.body}>
        <Text style={styles.strong}>Your passcode is hidden.</Text> It can’t be shown or asked for until the lock ends.
      </Text>
    );
  } else if (code) {
    content = (
      <>
        <Text style={styles.body}>
          {inSetup && !status.requestedAt
            ? 'Type this into Screen Time now. It hides when you tap Done, and after 10 minutes on its own.'
            : 'Your Screen Time passcode:'}
        </Text>
        <View style={styles.codeRow} accessible accessibilityLabel={`Passcode ${code.split('').join(' ')}`}>
          {code.split('').map((d, i) => (
            <View key={i} style={styles.digit}>
              <Text style={styles.digitText}>{d}</Text>
            </View>
          ))}
        </View>
        {inSetup && !status.requestedAt ? (
          <View style={styles.steps}>
            <Line n={1} text="Open Settings › Screen Time › Manage Screen Time › Lock Screen Time Settings (or Change Screen Time Passcode)" />
            <Line n={2} text="Type the passcode above, twice" />
            <Line n={3} text="When it asks for your Apple Account for passcode recovery, tap Cancel. Otherwise “Forgot Passcode?” gets you around the vault" />
          </View>
        ) : null}
        <GlassButton
          label={inSetup && !status.requestedAt ? 'Done, Hide It' : 'Hide Again'}
          onPress={() => {
            setCode(null);
            if (status.requestedAt) void run(vaultCancel);
          }}
          prominent
        />
        {ready ? (
          <Pressable onPress={create} hitSlop={8} style={styles.link}>
            <Text style={styles.linkText}>Make a new passcode</Text>
          </Pressable>
        ) : null}
      </>
    );
  } else if (!status.exists) {
    content = (
      <>
        <Text style={styles.body}>
          DOER makes a random passcode, you type it into Screen Time once, then DOER hides it. Asking for it again takes
          24 hours. No one else needs to know it.
        </Text>
        <GlassButton label="Make My Passcode" icon="lock.shield.fill" onPress={create} prominent />
      </>
    );
  } else if (ready) {
    content = (
      <>
        <Text style={styles.body}>The 24 hours are over.</Text>
        <GlassButton label="Show Passcode" icon="eye.fill" onPress={() => void run(vaultReveal)} prominent />
        <Pressable onPress={() => void run(vaultCancel)} hitSlop={8} style={styles.link}>
          <Text style={styles.linkText}>Keep it hidden</Text>
        </Pressable>
      </>
    );
  } else if (waiting) {
    content = (
      <>
        <Text style={styles.body}>
          Your passcode shows in <Text style={styles.strong}>{formatLeft(status.readyAt! - serverNow)}</Text>. Changed your
          mind? Cancel, and nothing happens.
        </Text>
        <GlassButton label="Never Mind" onPress={() => void run(vaultCancel)} />
      </>
    );
  } else {
    content = (
      <>
        <Text style={styles.body}>
          <Text style={styles.strong}>Your passcode is hidden.</Text> Opening Shortcuts, Screen Time’s Allow Website button, deleting
          apps and installing new browsers all need it.
        </Text>
        {inSetup ? (
          <Pressable onPress={() => void run(vaultReveal)} hitSlop={8} style={styles.link}>
            <Text style={styles.linkText}>Mistyped it? Show it again (for a few minutes)</Text>
          </Pressable>
        ) : null}
        <GlassButton label="Ask for Passcode" onPress={ask} />
      </>
    );
  }

  return (
    <View style={styles.box}>
      <View style={styles.head}>
        <Text style={styles.title}>Passcode vault</Text>
        {busy ? <ActivityIndicator size="small" color={C.muted} /> : null}
      </View>
      {content}
      {error && status ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

function Line({ n, text }: { n: number; text: string }) {
  return (
    <View style={styles.line}>
      <Text style={styles.lineN}>{n}</Text>
      <Text style={styles.lineText}>{text}</Text>
    </View>
  );
}

function formatLeft(ms: number) {
  const m = Math.max(1, Math.ceil(ms / 60_000));
  const h = Math.floor(m / 60);
  return h > 0 ? `${h} h ${m % 60} min` : `${m} min`;
}

const styles = StyleSheet.create({
  box: {
    marginTop: 14,
    padding: 16,
    gap: 12,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.cardBorder,
    backgroundColor: C.input,
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 17, fontWeight: '600', color: C.text },
  body: { fontSize: 15, lineHeight: 21, color: C.muted },
  strong: { color: C.text, fontWeight: '600' },
  codeRow: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginVertical: 4 },
  digit: {
    width: 54,
    height: 66,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.cardBorder,
  },
  digitText: { fontSize: 34, fontWeight: '700', color: C.white, fontVariant: ['tabular-nums'] },
  steps: { gap: 8 },
  line: { flexDirection: 'row', gap: 10 },
  lineN: { width: 16, fontSize: 14, fontWeight: '600', color: C.muted, textAlign: 'right' },
  lineText: { flex: 1, fontSize: 14, lineHeight: 19, color: C.text },
  link: { alignSelf: 'center', paddingVertical: 4 },
  linkText: { fontSize: 15, color: C.text, textDecorationLine: 'underline' },
  error: { fontSize: 13, lineHeight: 18, color: C.red },
});
