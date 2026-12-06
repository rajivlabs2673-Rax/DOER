/**
 * "Plan with your voice": say (or type) what you'll do, and DOER turns it into to-dos
 * on the right days. Speech uses Apple's speech recognition, primed with words from your
 * recent to-dos. When you tap Done, Claude plans it (lib/planAI.ts): it fixes misheard
 * words, picks the days, and groups the parts of one job into sub-to-dos. Only when Claude
 * can't run does the offline reader in lib/smartPlan.ts make the list instead.
 */
import * as Haptics from 'expo-haptics';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { SymbolView } from 'expo-symbols';
import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { type AiTask, PlanAIError, planWithClaude } from '../lib/planAI';
import { mentionsDay, parsePlan } from '../lib/smartPlan';
import { addTask, dayOffset, getTasks } from '../lib/tasks';
import { C } from '../lib/theme';
import { GlassButton, GlassIconButton } from './Glass';

const EXAMPLE = 'Today I’ll finish the AI project and maths project 1, and tomorrow maths project 2';

function dayLabel(day: string, today: string) {
  if (day === today) return 'TODAY';
  if (day === dayOffset(today, 1)) return 'TOMORROW';
  const d = new Date(`${day}T12:00:00`);
  return d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'short' }).toUpperCase();
}

const join = (...parts: string[]) => parts.map((p) => p.trim()).filter(Boolean).join(' ');

/** What went wrong with listening, and what to do, in plain words. */
function speechProblem(code: string, message: string) {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Speech recognition is turned off. Turn on Settings › General › Keyboard › Enable Dictation. If Screen Time limits Siri & Dictation, allow it there too.';
    case 'network':
      return 'Couldn’t reach Apple’s speech service. Check your internet and try again, or type your plan.';
    case 'audio-capture':
      return 'The microphone didn’t start. Close other apps using it and try again.';
    case 'interrupted':
      return 'Listening was interrupted. Tap the mic to carry on.';
    case 'language-not-supported':
      return 'Your phone’s language isn’t supported for speech yet. Type your plan instead.';
    default:
      return message || 'Couldn’t hear that. Try again.';
  }
}

/** Words the speech recognizer should expect: school words plus your own recent to-dos. */
const BASE_WORDS = [
  'AI project', 'index page', 'name page', 'program', 'output', 'printout', 'practical file', 'lab file',
  'chapter', 'exercise', 'worksheet', 'assignment', 'homework', 'revision', 'notes', 'project',
  'physics', 'chemistry', 'biology', 'maths', 'computer science', 'English', 'Hindi', 'economics',
  'accountancy', 'business studies', 'history', 'geography', 'today', 'tomorrow', 'tonight',
];

/** Your recent to-dos and their sub-to-dos, newest first, without repeats. */
function recentTexts(limit: number) {
  const out: string[] = [];
  const seen = new Set<string>();
  const list = [...getTasks()].filter((t) => !t.deleted).sort((a, b) => b.createdAt - a.createdAt);
  for (const t of list) {
    for (const v of [t.text, ...t.steps.map((st) => st.text)]) {
      const clean = v.trim().slice(0, 60);
      const key = clean.toLowerCase();
      if (!clean || seen.has(key)) continue;
      seen.add(key);
      out.push(clean);
      if (out.length >= limit) return out;
    }
  }
  return out;
}

function speechLang() {
  const l = Intl.DateTimeFormat().resolvedOptions().locale;
  return l.startsWith('en') ? l : 'en-US';
}

/**
 * `forTomorrow`: opened from Plan Tomorrow, so to-dos said without a day go to tomorrow
 * ("maths project" → tomorrow; "today maths" still → today).
 */
export function SmartPlan({
  visible,
  onClose,
  today,
  forTomorrow = false,
}: {
  visible: boolean;
  onClose: () => void;
  today: string;
  forTomorrow?: boolean;
}) {
  const withDay = (said: string) => (forTomorrow && !mentionsDay(said) ? `Tomorrow: ${said}` : said);
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  const [ai, setAi] = useState<{ for: string; tasks: AiTask[] } | null>(null);
  const [thinking, setThinking] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);
  /** The text the offline reader planned, because Claude couldn't. */
  const [fallbackFor, setFallbackFor] = useState<string | null>(null);
  const before = useRef('');
  const latest = useRef('');
  // iOS 18+ starts a fresh transcript after each pause, so finished parts are kept here.
  const heard = useRef({ done: '', last: '' });
  const triedOnDevice = useRef(false);
  const request = useRef(0);

  const askClaude = async (said: string) => {
    const input = said.trim();
    if (!input) return;
    const id = ++request.current;
    setThinking(true);
    setAiNote(null);
    try {
      const tasks = await planWithClaude(withDay(input), today, recentTexts(40));
      if (id !== request.current) return;
      setAi({ for: input, tasks });
      setRemoved(new Set());
      void Haptics.selectionAsync();
    } catch (e) {
      if (id !== request.current) return;
      setFallbackFor(input);
      setAiNote(
        e instanceof PlanAIError && e.quiet
          ? 'Sign in under Settings › Account so Claude can plan it. For now DOER read it on the phone.'
          : e instanceof Error
            ? e.message
            : 'Couldn’t reach Claude, so DOER read it on the phone.',
      );
    } finally {
      if (id === request.current) setThinking(false);
    }
  };

  const listen = (onDevice: boolean) => {
    ExpoSpeechRecognitionModule.start({
      lang: speechLang(),
      interimResults: true,
      continuous: true,
      addsPunctuation: true,
      requiresOnDeviceRecognition: onDevice,
      iosTaskHint: 'dictation',
      contextualStrings: [...BASE_WORDS, ...recentTexts(60)].slice(0, 100),
    });
    setListening(true);
  };

  useSpeechRecognitionEvent('result', (e) => {
    const said = (e.results[0]?.transcript ?? '').trim();
    if (!said) return;
    const h = heard.current;
    // Some iOS versions repeat earlier parts in each result, others start over after a pause.
    const repeats = h.last !== '' && said.toLowerCase().startsWith(h.last.toLowerCase());
    const earlier = repeats ? h.done : join(h.done, h.last);
    if (e.isFinal) heard.current = { done: earlier, last: said };
    const full = join(before.current, earlier, said);
    latest.current = full;
    setText(full);
  });
  useSpeechRecognitionEvent('end', () => {
    setListening(false);
    if (latest.current.trim()) void askClaude(latest.current);
  });
  useSpeechRecognitionEvent('error', (e) => {
    setListening(false);
    if (e.error === 'aborted' || e.error === 'no-speech') return;
    // Network speech blocked (no internet, Dictation off, Screen Time): try the phone's own recognizer once.
    if (
      ['network', 'service-not-allowed', 'not-allowed'].includes(e.error) &&
      !triedOnDevice.current &&
      ExpoSpeechRecognitionModule.supportsOnDeviceRecognition()
    ) {
      triedOnDevice.current = true;
      listen(true);
      return;
    }
    setProblem(speechProblem(e.error, e.message));
  });

  const fromClaude = ai !== null && ai.for === text.trim();
  const offline = fallbackFor !== null && fallbackFor === text.trim();
  const offlinePlan = useMemo(
    () => (offline ? parsePlan(withDay(text), today).map((t) => ({ ...t, note: '', steps: [] as string[] })) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- withDay only depends on forTomorrow
    [offline, text, today, forTomorrow],
  );
  const planned = fromClaude || offline;
  const plan: AiTask[] = fromClaude ? ai.tasks : offlinePlan;
  const keyOf = (t: { day: string; text: string }) => `${t.day}|${t.text}`;
  const kept = plan.filter((t) => !removed.has(keyOf(t)));
  const days = [...new Set(kept.map((t) => t.day))].sort();

  const toggleMic = async () => {
    setProblem(null);
    if (listening) {
      ExpoSpeechRecognitionModule.stop();
      return;
    }
    const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    if (!perm.granted) {
      setProblem('DOER needs the microphone and speech recognition. Turn them on in Settings › Apps › DOER.');
      return;
    }
    if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
      setProblem(speechProblem('service-not-allowed', ''));
      return;
    }
    before.current = text.trim();
    latest.current = text.trim();
    heard.current = { done: '', last: '' };
    triedOnDevice.current = false;
    request.current++; // a new recording replaces any plan still on its way
    setThinking(false);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    listen(false);
  };


  const close = () => {
    latest.current = '';
    request.current++;
    if (listening) ExpoSpeechRecognitionModule.abort();
    setListening(false);
    setThinking(false);
    setAi(null);
    setAiNote(null);
    setFallbackFor(null);
    setText('');
    setRemoved(new Set());
    setProblem(null);
    onClose();
  };

  const save = () => {
    latest.current = '';
    if (listening) ExpoSpeechRecognitionModule.abort();
    for (const t of kept) addTask(t.day, t.text, t.note, t.steps);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    close();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <View style={styles.sheet}>
        <View style={styles.top}>
          <GlassIconButton icon="xmark" label="Cancel" onPress={close} size={40} iconSize={15} />
          <Text style={styles.title}>{forTomorrow ? 'Plan tomorrow' : 'Plan your day'}</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          automaticallyAdjustKeyboardInsets
        >
          <View style={styles.micWrap}>
            <View style={[styles.ring, listening && styles.ringOn]}>
              <GlassIconButton
                icon={listening ? 'stop.fill' : 'mic.fill'}
                label={listening ? 'Stop listening' : 'Start listening'}
                onPress={() => void toggleMic()}
                size={88}
                iconSize={32}
                tint={listening ? 'rgba(255,69,58,0.85)' : undefined}
                iconColor={C.white}
              />
            </View>
            <Text style={styles.hint}>
              {listening ? 'Listening… tap to stop' : text ? 'Tap to add more' : 'Tap and say what you’ll do'}
            </Text>
          </View>

          <TextInput
            value={text}
            onChangeText={(v) => {
              latest.current = v;
              setText(v);
              setRemoved(new Set());
            }}
            onSubmitEditing={() => void askClaude(text)}
            placeholder={`Or type it. For example: “${EXAMPLE}”`}
            placeholderTextColor={C.faint}
            multiline
            returnKeyType="done"
            submitBehavior="blurAndSubmit"
            style={styles.input}
          />
          {problem && <Text style={styles.problem}>{problem}</Text>}

          {(thinking || fromClaude) && !listening && (
            <View style={styles.aiRow}>
              {thinking ? (
                <>
                  <ActivityIndicator size="small" color={C.muted} />
                  <Text style={styles.aiText}>Claude is planning…</Text>
                </>
              ) : (
                <>
                  <SymbolView name="sparkles" size={15} tintColor={C.muted} />
                  <Text style={styles.aiText}>Planned by Claude</Text>
                </>
              )}
            </View>
          )}
          {aiNote && offline && !thinking && <Text style={styles.aiNote}>{aiNote}</Text>}

          {days.map((day) => (
            <View key={day} style={styles.group}>
              <Text style={styles.label}>{dayLabel(day, today)}</Text>
              <View style={styles.card}>
                {kept
                  .filter((t) => t.day === day)
                  .map((t, i) => (
                    <View key={keyOf(t)} style={[styles.row, i > 0 && styles.divider]}>
                      <View style={styles.dot} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowText}>{t.text}</Text>
                        {t.note !== '' && <Text style={styles.rowNote}>{t.note}</Text>}
                        {t.steps.map((step, j) => (
                          <View key={`${j}|${step}`} style={styles.step}>
                            <View style={styles.stepDot} />
                            <Text style={styles.stepText}>{step}</Text>
                          </View>
                        ))}
                      </View>
                      <Pressable
                        hitSlop={10}
                        accessibilityLabel={`Remove ${t.text}`}
                        onPress={() => setRemoved((r) => new Set([...r, keyOf(t)]))}
                      >
                        <SymbolView name="xmark.circle.fill" size={20} tintColor={C.faint} />
                      </Pressable>
                    </View>
                  ))}
              </View>
            </View>
          ))}
          {planned && kept.length === 0 && !thinking && (
            <Text style={styles.empty}>No to-dos found yet. Say things like “today the AI project, then maths”.</Text>
          )}
        </ScrollView>

        <View style={styles.bottom}>
          {listening ? (
            // Done stops listening; Claude then plans what was said.
            <GlassButton
              label="Done"
              icon="checkmark"
              prominent
              onPress={() => ExpoSpeechRecognitionModule.stop()}
              height={54}
            />
          ) : planned || thinking ? (
            <GlassButton
              label={
                thinking
                  ? 'Planning…'
                  : kept.length
                    ? `Add ${kept.length} to-do${kept.length === 1 ? '' : 's'}`
                    : 'Add to-dos'
              }
              icon="checkmark"
              prominent
              disabled={kept.length === 0 || thinking}
              onPress={save}
              height={54}
            />
          ) : (
            <GlassButton
              label="Plan it"
              icon="sparkles"
              prominent
              disabled={text.trim() === ''}
              onPress={() => void askClaude(text)}
              height={54}
            />
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: C.bg },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 4,
  },
  title: { fontSize: 17, fontWeight: '600', color: C.text },
  content: { paddingHorizontal: 16, paddingBottom: 40 },
  micWrap: { alignItems: 'center', marginTop: 24, marginBottom: 24, gap: 14 },
  ring: { padding: 8, borderRadius: 60, borderWidth: 2, borderColor: 'transparent' },
  ringOn: { borderColor: 'rgba(255,69,58,0.45)' },
  hint: { fontSize: 15, color: C.muted },
  input: {
    minHeight: 110,
    borderRadius: 16,
    padding: 14,
    paddingTop: 14,
    backgroundColor: C.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.cardBorder,
    color: C.text,
    fontSize: 16,
    lineHeight: 22,
    textAlignVertical: 'top',
  },
  problem: { marginTop: 10, marginHorizontal: 4, fontSize: 13, lineHeight: 18, color: C.red },
  group: { marginTop: 24 },
  label: { fontSize: 13, color: C.muted, marginLeft: 16, marginBottom: 8 },
  card: {
    backgroundColor: C.card,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.cardBorder,
    paddingHorizontal: 16,
  },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 14 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.cardBorder },
  dot: { width: 8, height: 8, borderRadius: 4, borderWidth: 1.5, borderColor: C.muted, marginTop: 7 },
  rowText: { fontSize: 16, color: C.text },
  rowNote: { marginTop: 2, fontSize: 13, color: C.muted },
  step: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  stepDot: { width: 6, height: 6, borderRadius: 3, borderWidth: 1.25, borderColor: C.faint },
  stepText: { flex: 1, fontSize: 15, color: C.muted },
  aiRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, marginHorizontal: 4, minHeight: 32 },
  aiText: { fontSize: 14, color: C.muted },
  aiNote: { marginTop: 6, marginHorizontal: 4, fontSize: 13, lineHeight: 18, color: C.muted },
  empty: { marginTop: 20, marginHorizontal: 8, fontSize: 14, lineHeight: 20, color: C.muted, textAlign: 'center' },
  bottom: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 34 },
});
