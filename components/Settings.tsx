import * as Haptics from 'expo-haptics';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useEffect, useState, type ReactNode } from 'react';
import {
  Alert,
  LayoutAnimation,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  CATEGORIES,
  LOCK_LENGTHS,
  THEMES,
  YOUTUBE_MODES,
  normalizeDomain,
  updateSettings,
  useSettings,
  type SharedSettings,
} from '../lib/settings';
import { freshStart } from '../lib/freshStart';
import { links } from '../lib/links';
import { signIn, signOut, syncNow, useAccount } from '../lib/sync';
import { C, MONO } from '../lib/theme';
import Native from '../modules/app-blocker';
import { GlassButton, Segmented } from './Glass';
import { Vault } from './Vault';

/** Rows in Settings › About: title, address, SF Symbol. */
const ABOUT_LINKS: [string, string, SymbolViewProps['name']][] = [
  ['DOER website', links.website, 'globe'],
  ['Privacy Policy', links.privacy, 'hand.raised'],
  ['Support', links.support, 'questionmark.circle'],
];

/** The DNS profile (CleanBrowsing Adult Filter), served by the DOER Supabase project. */
const PORN_FILTER_URL = 'https://hlkguanglyxyuihmcjgh.supabase.co/functions/v1/dns-profile';

/**
 * Adult sites the porn filter (CleanBrowsing) lets through, checked Dec 2026.
 * They go on Screen Time's "Never Allow" list, which covers every app.
 */
const NEVER_ALLOW = [
  'archiveofourown.org',
  'ao3.org',
  'fanfiction.net',
  'fanfiction.ws',
  'fictionpress.com',
  'wattpad.com',
  'quotev.com',
  'squidgeworld.org',
  'scribblehub.com',
  'fanfix.io',
  'sankaku.app',
];

const STEP_IDS = ['browsers', 'safari', 'filter', 'apps', 'shortcuts', 'screentime'] as const;
type StepId = (typeof STEP_IDS)[number];

const formatHours = (m: number) => `${m / 60}h`;

// Which iPhone setup steps you've ticked off (iOS doesn't let apps check them).
function loadDone(): StepId[] {
  try {
    const v = JSON.parse(Native.getItem('setupDone') ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function Settings({
  visible,
  onClose,
  lockedUntil,
  onLockChanged,
}: {
  visible: boolean;
  onClose: () => void;
  /** When the running lock ends (ms), or null when there's no lock. Blocking settings can't change until then. */
  lockedUntil: number | null;
  onLockChanged: () => void;
}) {
  const settings = useSettings();
  const account = useAccount();
  const [site, setSite] = useState('');
  const [backUrl, setBackUrl] = useState<string | null>(null);
  const [open, setOpen] = useState<StepId | null>(null);
  const [done, setDone] = useState<StepId[]>(loadDone);
  const doneCount = done.filter((d) => STEP_IDS.includes(d)).length;
  const [copied, setCopied] = useState<string | null>(null);
  const locked = lockedUntil !== null;

  const change = (fn: (s: SharedSettings) => SharedSettings) => {
    if (!locked) updateSettings(fn);
  };

  const toggleStep = (id: StepId) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpen((o) => (o === id ? null : id));
  };

  const markDone = (id: StepId) => {
    const wasDone = done.includes(id);
    const next = wasDone ? done.filter((d) => d !== id) : [...done, id];
    setDone(next);
    Native.setItem('setupDone', JSON.stringify(next));
    if (!wasDone) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setOpen(null);
    }
  };

  const copy = (text: string) => {
    Native.copyText(text);
    setCopied(text);
    void Haptics.selectionAsync();
  };

  const addSite = () => {
    const d = normalizeDomain(site);
    if (!d) {
      Alert.alert('Not a website', 'Type a site like example.com.');
      return;
    }
    change((s) => ({ ...s, customDomains: s.customDomains.includes(d) ? s.customDomains : [...s.customDomains, d] }));
    setSite('');
  };

  const openSettings = () => void Linking.openURL('App-prefs:');

  const step = (id: StepId, n: number, title: string, subtitle: string, body: ReactNode) => (
    <SetupStep
      key={id}
      n={n}
      title={title}
      subtitle={subtitle}
      open={open === id}
      done={done.includes(id)}
      first={n === 1}
      onToggle={() => toggleStep(id)}
      onDone={() => markDone(id)}
    >
      {body}
    </SetupStep>
  );

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.sheet}>
        <View style={styles.top}>
          <Text style={styles.title}>Settings</Text>
          <GlassButton label="Done" onPress={onClose} height={40} />
        </View>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          automaticallyAdjustKeyboardInsets
        >
          {/* ── Protect this iPhone ─────────────────────────────── */}
          {/* In this order: the Screen Time passcode at the end locks everything before it. */}
          <View style={styles.labelRow}>
            <Text style={styles.label}>PROTECT THIS IPHONE</Text>
            <Text style={[styles.label, doneCount === STEP_IDS.length && { color: C.text }]}>
              {doneCount}/{STEP_IDS.length} DONE
            </Text>
          </View>
          <View style={[styles.card, styles.stepsCard]}>
            {step(
              'browsers',
              1,
              'Only Safari and Google',
              'Delete Chrome and other browsers',
              <>
                <Text style={styles.body}>
                  Keep Safari and the Google app. Safari gets DOER’s block page; the Google app is covered by the porn
                  filter (step 3) and Screen Time (step 6). Other browsers dodge parts of this, so they go.
                </Text>
                <Steps
                  steps={[
                    'Press and hold Chrome › Remove App › Delete App',
                    'Do the same for Firefox, DuckDuckGo, Brave, Opera, Edge and any other browser',
                    'Step 6 stops them being installed again',
                  ]}
                />
              </>,
            )}
            {step(
              'safari',
              2,
              'Safari extension',
              'DOER’s block page and SafeSearch in Safari',
              <>
                <Text style={styles.body}>
                  The same DOER extension as on your computer: the same block page, SafeSearch always on, and porn
                  searches stopped. It uses the blocking settings below and syncs locks with your computer.
                </Text>
                <Steps
                  steps={[
                    'Open Settings › Screen Time › Apps and Websites › Restrictions and set web content to Unrestricted for now (Screen Time’s adult limit greys out the extension switch)',
                    'Open Settings › Apps › Safari › Extensions › DOER — Lock In and turn it on',
                    'Set All Websites to Allow, and turn on Allow in Private Browsing',
                    'Go back to Restrictions and pick Limit Adult Websites again',
                  ]}
                />
                <BigButton label="Open Settings" onPress={openSettings} />
              </>,
            )}
            {step(
              'filter',
              3,
              'Porn filter',
              'Porn sites stop loading in every app',
              <>
                <Text style={styles.body}>
                  A free filter for the whole iPhone (CleanBrowsing’s Adult Filter). It blocks porn sites in every app,
                  including the Google app, and keeps SafeSearch on. iCloud Private Relay sends Safari around it, so turn
                  that off.
                </Text>
                <Steps
                  steps={[
                    'Tap Install porn filter, then Allow',
                    'Open Settings › Profile Downloaded › Install',
                    'Check it’s listed in Settings › General › VPN & Device Management',
                    'Open Settings › your name › iCloud › Private Relay and turn it off',
                    'Check: in the Google app, tap your picture › SafeSearch. It should be on and locked',
                  ]}
                />
                <BigButton label="Install porn filter" onPress={() => void Linking.openURL(PORN_FILTER_URL)} />
              </>,
            )}
            {step(
              'apps',
              4,
              'Block apps during a lock',
              'Instagram, X, TikTok, Google…',
              <>
                <Text style={styles.body}>
                  Opening one of these apps during a lock sends you straight back to DOER. Add the Settings app too, so
                  Screen Time, the clock and the Safari extension can’t be changed during a lock.
                </Text>
                <Steps
                  steps={[
                    'Open Shortcuts, tap +, then Edit › Automation › App (When App is Opened)',
                    'Choose the apps to block: Instagram, X, TikTok, Settings, and the Google app (the Google Search switch below only covers browsers)',
                    'Add “Is DOER Locked?” under it',
                    'Add “If” (Is DOER Locked? is true) and inside it add “Open App” › DOER',
                  ]}
                />
                <BigButton label="Open Shortcuts" onPress={() => void Linking.openURL('shortcuts://')} />
              </>,
            )}
            {step(
              'shortcuts',
              5,
              'Block the Shortcuts app',
              'So the automation can’t be changed',
              <>
                <Text style={styles.body}>
                  Apple doesn’t let an automation guard Shortcuts itself, and only paid developer accounts can block apps
                  from DOER. So Screen Time blocks Shortcuts, all the time. Until step 6 gives it a passcode you don’t
                  know, you can still unblock it.
                </Text>
                <Steps
                  steps={[
                    'Finish step 4 first. Changing it later needs the passcode',
                    'Open Settings › Screen Time › Apps and Websites, search for Shortcuts and move it to Blocked',
                    'Not there? Use Time Allowances › Manage Categories › + › Custom, add only Shortcuts, then set that category to 0 min',
                    'Delete any older Screen Time limit on Shortcuts. Those can be ignored',
                    'Check: Shortcuts won’t open. Then open Instagram and come back: the line below should say “just now”. If it doesn’t, unblock Shortcuts and use the 0 min way',
                  ]}
                />
                <LastCheck />
                <BigButton label="Open Settings" onPress={openSettings} />
              </>,
            )}
            {step(
              'screentime',
              6,
              'Screen Time passcode',
              'Last step: DOER keeps it, so you don’t know it',
              <>
                <Text style={styles.body}>
                  Without a passcode you don’t know, Apple’s block page has an Allow Website button that lets you straight
                  in, and Shortcuts can be unblocked. Let DOER’s vault keep the passcode: then that button, Shortcuts,
                  deleting DOER and installing new browsers all need a passcode you can only see 24 hours after asking,
                  and never during a lock. Do this last.
                </Text>
                <Steps
                  steps={[
                    'Open Settings › Screen Time › Content & Privacy Restrictions and turn it on',
                    'Go back to Apps and Websites › Restrictions and check web content is on Limit Adult Websites',
                    'In Apps and Websites, tap + › Add Website for each site below and block it. Tap a site here to copy it, then paste',
                    'In Apps and Websites › Restrictions, turn off Installing Apps and Deleting Apps',
                    'Tap Make My Passcode below and follow it. You type the passcode into Screen Time once, then DOER hides it',
                  ]}
                />
                <View style={styles.sites}>
                  {NEVER_ALLOW.map((d) => (
                    <Pressable
                      key={d}
                      onPress={() => copy(d)}
                      style={({ pressed }) => [styles.siteChip, copied === d && styles.siteChipCopied, pressed && styles.pressed]}
                    >
                      <Text style={[styles.siteChipText, copied === d && { color: '#000' }]}>{d}</Text>
                      <SymbolView
                        name={copied === d ? 'checkmark' : 'doc.on.doc'}
                        size={12}
                        tintColor={copied === d ? '#000' : C.muted}
                      />
                    </Pressable>
                  ))}
                </View>
                <Vault signedIn={!!account.email} locked={locked} />
                <BigButton label="Open Settings" onPress={openSettings} />
              </>,
            )}
          </View>

          {/* ── Account ─────────────────────────────────────────── */}
          <Text style={[styles.label, styles.labelSpaced]}>ACCOUNT</Text>
          <View style={styles.card}>
            {account.email ? (
              <View style={styles.accountRow}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{account.email[0]?.toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle} numberOfLines={1}>
                    {account.email}
                  </Text>
                  <Text style={styles.small}>
                    {account.error ?? (account.lastSync ? `Synced ${formatAgo(account.lastSync)}` : 'Syncing…')}
                  </Text>
                </View>
                <Pressable onPress={() => void syncNow(onLockChanged)} hitSlop={10} accessibilityLabel="Sync now">
                  <SymbolView name="arrow.triangle.2.circlepath" size={18} tintColor={C.muted} />
                </Pressable>
              </View>
            ) : (
              <>
                <Text style={styles.body}>
                  {account.error ??
                    'Sign in with the same Google account as DOER in your browser to share locks, tasks and blocking settings.'}
                </Text>
                <BigButton
                  label={account.busy ? 'Signing in…' : 'Sign in with Google'}
                  onPress={() => !account.busy && void signIn(onLockChanged)}
                />
              </>
            )}
          </View>
          {account.email && (
            <Pressable
              style={styles.signOut}
              hitSlop={8}
              onPress={() =>
                Alert.alert('Sign out?', 'This iPhone stops sharing locks, tasks and settings with your browsers.', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Sign out', style: 'destructive', onPress: () => void signOut() },
                ])
              }
            >
              <Text style={styles.signOutText}>Sign out</Text>
            </Pressable>
          )}

          {/* ── Blocking in your browsers ──────────────────────── */}
          <Text style={[styles.label, styles.labelSpaced]}>BLOCKING IN YOUR BROWSERS</Text>
          <Text style={styles.groupNote}>
            What DOER blocks during a lock in Safari and on your computer. The same in every browser you’re signed in on.
          </Text>
          {locked && (
            <View style={styles.lockedBanner}>
              <SymbolView name="lock.fill" size={14} tintColor={C.red} />
              <Text style={styles.lockedText}>
                Locked until {new Date(lockedUntil!).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}. You
                can change these after.
              </Text>
            </View>
          )}

          <View pointerEvents={locked ? 'none' : 'auto'} style={locked && styles.frozen}>
            <View style={[styles.card, styles.listCard]}>
              {CATEGORIES.map((c, i) => (
                <View key={c.id} style={[styles.listRow, i > 0 && styles.divider]}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTitle}>{c.name}</Text>
                    <Text style={styles.small} numberOfLines={1}>
                      {c.id === 'adult' ? 'Always blocked. Can’t be turned off.' : c.blurb}
                    </Text>
                  </View>
                  {c.id === 'adult' ? (
                    <SymbolView name="lock.fill" size={16} tintColor={C.muted} />
                  ) : (
                    <Switch
                      value={settings.categories[c.id]}
                      onValueChange={(on) => change((s) => ({ ...s, categories: { ...s.categories, [c.id]: on } }))}
                    />
                  )}
                </View>
              ))}
            </View>

            <Text style={[styles.label, styles.labelSpaced]}>YOUTUBE DURING A LOCK</Text>
            <View style={styles.card}>
              <Segmented
                options={YOUTUBE_MODES.map((m) => ({ id: m.id, name: m.id === 'focus' ? 'Focus' : m.name }))}
                value={settings.youtubeMode}
                onChange={(id) => change((s) => ({ ...s, youtubeMode: id as SharedSettings['youtubeMode'] }))}
              />
              <Text style={styles.small}>
                {settings.youtubeMode === 'focus'
                  ? 'Only search, and study or work videos of 4 minutes or more. No home feed, Shorts or recommendations.'
                  : settings.youtubeMode === 'study'
                    ? 'YouTube works, but Shorts are blocked.'
                    : 'All of YouTube is blocked.'}
              </Text>
            </View>

            <Text style={[styles.label, styles.labelSpaced]}>YOUR OWN SITES</Text>
            <View style={styles.card}>
              <View style={styles.inputRow}>
                <TextInput
                  value={site}
                  onChangeText={setSite}
                  onSubmitEditing={addSite}
                  placeholder="example.com"
                  placeholderTextColor={C.faint}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                  returnKeyType="done"
                  style={styles.input}
                />
                <Pressable
                  onPress={addSite}
                  accessibilityLabel="Add site"
                  style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
                >
                  <SymbolView name="plus" size={16} tintColor="#000" />
                </Pressable>
              </View>
              {settings.customDomains.map((d) => (
                <View key={d} style={styles.siteRow}>
                  <Text style={styles.siteText}>{d}</Text>
                  <Pressable
                    hitSlop={10}
                    accessibilityLabel={`Remove ${d}`}
                    onPress={() => change((s) => ({ ...s, customDomains: s.customDomains.filter((x) => x !== d) }))}
                  >
                    <SymbolView name="xmark.circle.fill" size={18} tintColor={C.faint} />
                  </Pressable>
                </View>
              ))}
            </View>

            <Text style={[styles.label, styles.labelSpaced]}>LOCK LENGTH</Text>
            <View style={styles.card}>
              <Segmented
                options={LOCK_LENGTHS.map((m) => ({ id: String(m), name: formatHours(m) }))}
                value={String(settings.lockMinutes)}
                onChange={(id) => change((s) => ({ ...s, lockMinutes: Number(id) }))}
              />
              <Text style={styles.small}>The same on this iPhone and in your browsers. A lock started on one locks the other for the same time.</Text>
            </View>

            <Text style={[styles.label, styles.labelSpaced]}>BLOCK PAGE</Text>
            <View style={styles.card}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.themes}>
                {THEMES.map((t) => (
                  <Pressable key={t.id} onPress={() => change((s) => ({ ...s, theme: t.id }))} style={styles.themeItem}>
                    <View
                      style={[
                        styles.theme,
                        { backgroundColor: t.colors[1], borderColor: settings.theme === t.id ? C.white : C.cardBorder },
                      ]}
                    >
                      <View style={[styles.themeGlow, { backgroundColor: t.colors[0] }]} />
                    </View>
                    <Text style={[styles.themeName, settings.theme === t.id && { color: C.text }]}>{t.name}</Text>
                  </Pressable>
                ))}
              </ScrollView>
              {settings.theme === 'custom' && <Text style={styles.small}>Using the picture you uploaded in the browser.</Text>}
              <Text style={[styles.small, { marginTop: 4 }]}>“Back to work” button opens</Text>
              <TextInput
                value={backUrl ?? settings.backUrl}
                onChangeText={setBackUrl}
                onEndEditing={() => {
                  if (backUrl !== null) change((s) => ({ ...s, backUrl: backUrl.trim() }));
                  setBackUrl(null);
                }}
                placeholder="Nothing: it just closes the tab"
                placeholderTextColor={C.faint}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                style={styles.input}
              />
            </View>

            <View style={[styles.card, styles.testRow]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>1-minute test lock</Text>
                <Text style={styles.small}>Adds a “1m test” choice in the browser.</Text>
              </View>
              <Switch
                value={settings.testMode}
                onValueChange={(on) => change((s) => ({ ...s, testMode: on }))}
              />
            </View>
          </View>

          {/* ── Fresh start ─────────────────────────────────────── */}
          <Text style={[styles.label, styles.labelSpaced]}>FRESH START</Text>
          <View style={[styles.card, styles.testRow]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemTitle}>Clear all past activity</Text>
              <Text style={styles.small}>
                Every old to-do, streak day, gym and run log and mark. Goals and the plan stay.
              </Text>
            </View>
            <Pressable
              onPress={() =>
                Alert.prompt(
                  'Clear all past activity?',
                  account.email
                    ? 'Type START FRESH. It clears this iPhone and your account, so the browser extension starts clean too. It can\u2019t be undone.'
                    : 'Type START FRESH. It clears this iPhone. It can\u2019t be undone.',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Clear',
                      style: 'destructive',
                      onPress: (typed?: string) => {
                        if ((typed ?? '').trim().toUpperCase() !== 'START FRESH') return;
                        freshStart(!!account.email).then(
                          () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
                          (e: unknown) => Alert.alert('Couldn\u2019t clear everything', String((e as Error)?.message ?? e)),
                        );
                      },
                    },
                  ],
                  'plain-text',
                )
              }
              hitSlop={8}
              accessibilityRole="button"
            >
              <Text style={[styles.itemTitle, { color: C.red }]}>Clear</Text>
            </Pressable>
          </View>

          {/* ── About ───────────────────────────────────────────── */}
          <Text style={[styles.label, styles.labelSpaced]}>ABOUT</Text>
          <View style={[styles.card, styles.listCard]}>
            {ABOUT_LINKS.map(([title, url, icon], i) => (
              <Pressable
                key={title}
                onPress={() => void Linking.openURL(url)}
                style={({ pressed }) => [styles.linkRow, i > 0 && styles.divider, pressed && styles.pressed]}
                accessibilityRole="link"
              >
                <SymbolView name={icon} size={17} tintColor={C.muted} />
                <Text style={[styles.itemTitle, { flex: 1 }]}>{title}</Text>
                <SymbolView name="arrow.up.right" size={13} tintColor={C.faint} />
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

/** When the automation last asked DOER about the lock, so you can see it still works. */
function LastCheck() {
  const [at, setAt] = useState(() => Native.getLastCheckAt());
  useEffect(() => {
    const id = setInterval(() => setAt(Native.getLastCheckAt()), 2000);
    return () => clearInterval(id);
  }, []);
  return (
    <Text style={styles.itemTitle}>
      Automation last ran: {at ? formatAgo(at) : 'not yet'}
    </Text>
  );
}

function SetupStep({
  n,
  title,
  subtitle,
  open,
  done,
  first,
  onToggle,
  onDone,
  children,
}: {
  n: number;
  title: string;
  subtitle: string;
  open: boolean;
  done: boolean;
  first: boolean;
  onToggle: () => void;
  onDone: () => void;
  children: ReactNode;
}) {
  return (
    <View style={!first && styles.divider}>
      <Pressable onPress={onToggle} style={({ pressed }) => [styles.stepHead, pressed && styles.pressed]}>
        <View style={[styles.stepBadge, done && styles.stepBadgeDone]}>
          {done ? (
            <SymbolView name="checkmark" size={13} tintColor="#000" weight="bold" />
          ) : (
            <Text style={styles.stepBadgeText}>{n}</Text>
          )}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.itemTitle, done && !open && { color: C.muted }]}>{title}</Text>
          <Text style={styles.small}>{subtitle}</Text>
        </View>
        <SymbolView name={open ? 'chevron.up' : 'chevron.down'} size={13} tintColor={C.muted} />
      </Pressable>
      {open && (
        <View style={styles.stepBody}>
          {children}
          <Pressable onPress={onDone} hitSlop={8} style={styles.markDone}>
            <SymbolView
              name={done ? 'arrow.uturn.backward' : 'checkmark.circle'}
              size={15}
              tintColor={done ? C.muted : C.white}
            />
            <Text style={[styles.markDoneText, done && { color: C.muted }]}>
              {done ? 'Mark as not done' : 'I’ve done this'}
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

function Steps({ steps }: { steps: string[] }) {
  return (
    <View style={styles.steps}>
      {steps.map((s, i) => (
        <View key={s} style={styles.stepLine}>
          <Text style={styles.stepNumber}>{i + 1}</Text>
          <Text style={styles.stepText}>{s}</Text>
        </View>
      ))}
    </View>
  );
}

function BigButton({ label, onPress }: { label: string; onPress: () => void }) {
  return <GlassButton label={label} onPress={onPress} prominent />;
}

function formatAgo(ms: number) {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  return `${Math.floor(s / 3600)} h ago`;
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: C.bg },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 8,
  },
  title: { fontSize: 28, fontWeight: '700', color: C.text },
  content: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 60 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: 4, marginBottom: 8 },
  label: { fontSize: 13, color: C.muted, marginLeft: 12 },
  labelSpaced: { marginTop: 28, marginBottom: 8 },
  card: {
    backgroundColor: C.card,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.cardBorder,
    padding: 16,
    gap: 12,
  },
  stepsCard: { paddingVertical: 4, gap: 0 },
  listCard: { paddingVertical: 4, gap: 0 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.cardBorder },
  pressed: { opacity: 0.6 },
  itemTitle: { fontSize: 16, fontWeight: '500', color: C.text },
  body: { fontSize: 14, lineHeight: 20, color: C.muted },
  small: { fontSize: 13, lineHeight: 18, color: C.muted },
  groupNote: { marginHorizontal: 8, marginBottom: 10, fontSize: 13, lineHeight: 18, color: C.muted },

  stepHead: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 },
  stepBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#4A4A4A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBadgeDone: { backgroundColor: C.white, borderColor: C.white },
  stepBadgeText: { fontSize: 13, fontWeight: '600', color: C.text },
  stepBody: { gap: 14, paddingBottom: 18, paddingLeft: 42 },
  steps: { gap: 10 },
  stepLine: { flexDirection: 'row', gap: 10 },
  stepNumber: { width: 14, fontSize: 15, fontWeight: '500', color: C.muted, marginTop: 1, fontVariant: ['tabular-nums'] },
  stepText: { flex: 1, fontSize: 14, lineHeight: 20, color: C.text },
  markDone: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  markDoneText: { fontSize: 15, fontWeight: '600', color: C.white },

  sites: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  siteChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#2A2A2A',
  },
  siteChipCopied: { backgroundColor: C.white },
  siteChipText: { fontFamily: MONO, fontSize: 12, color: C.text },


  accountRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#2E2E2E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 16, fontWeight: '600', color: C.text },
  signOut: { alignSelf: 'flex-start', marginTop: 10, marginLeft: 8 },
  signOutText: { fontSize: 14, color: C.muted, textDecorationLine: 'underline' },

  lockedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    marginBottom: 10,
    borderRadius: 14,
    backgroundColor: '#2A1513',
    borderWidth: 1,
    borderColor: '#5A1F1B',
  },
  lockedText: { flex: 1, fontSize: 13, lineHeight: 18, color: C.text },
  frozen: { opacity: 0.55 },

  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  testRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 22 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13 },

  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    paddingHorizontal: 14,
    backgroundColor: C.input,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.cardBorder,
    color: C.text,
    fontSize: 15,
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  siteRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 2 },
  siteText: { fontSize: 15, color: C.text },

  themes: { gap: 12 },
  themeItem: { alignItems: 'center', gap: 6 },
  theme: { width: 72, height: 96, borderRadius: 14, borderWidth: 2, overflow: 'hidden' },
  themeGlow: { position: 'absolute', width: 80, height: 80, borderRadius: 40, top: -30, left: -24, opacity: 0.8 },
  themeName: { fontSize: 12, color: C.muted },
});
