/**
 * The pieces every main tab is built from: one native scroll view, cards, section titles.
 * Everything is laid out by React Native alone, so cards keep their size while you scroll.
 */
import { SymbolView } from 'expo-symbols';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { tapToDismiss } from '../lib/keyboard';
import { C } from '../lib/theme';
import { StatusBarFade } from './StatusBarFade';

/** Space between the screen edge and a card. Sideways strips use it to run edge to edge. */
export const GUTTER = 16;

export function Page({ children }: { children: ReactNode }) {
  return (
    <View style={styles.screen} {...tapToDismiss}>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior="automatic"
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="always"
        indicatorStyle="white"
      >
        {children}
      </ScrollView>
      <StatusBarFade />
    </View>
  );
}

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <View style={styles.titleRow}>
      <Text style={styles.h1} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

export function SectionTitle({ title, note, children }: { title: string; note?: string; children?: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.h2} accessibilityRole="header">
        {title}
      </Text>
      {!!note && <Text style={styles.sectionNote}>{note}</Text>}
      {children}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

/** Tasks done out of the total, as the same thin white bar the lock uses. */
export function Bar({ done, total, label }: { done: number; total: number; label?: string }) {
  return (
    <View style={styles.track} accessible accessibilityLabel={label ?? `${done} of ${total} done`}>
      <View style={[styles.fill, { width: `${total ? Math.min(100, (done / total) * 100) : 0}%` }]} />
    </View>
  );
}

/** The round tick button, with a full-size tap area. */
export function Tick({ done, onPress, label, size = 22 }: { done: boolean; onPress: () => void; label: string; size?: number }) {
  return (
    <Pressable
      onPress={onPress}
      style={styles.tick}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={label}
    >
      <SymbolView name={done ? 'checkmark.circle.fill' : 'circle'} size={size} tintColor={done ? C.white : C.dotIdle} />
    </Pressable>
  );
}

export function TextButton({ label, onPress, color = C.text }: { label: string; onPress: () => void; color?: string }) {
  return (
    <Pressable onPress={onPress} hitSlop={10} accessibilityRole="button" style={({ pressed }) => pressed && { opacity: 0.6 }}>
      <Text style={[styles.textButton, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  content: { paddingHorizontal: GUTTER, paddingTop: 8, paddingBottom: 32 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48, marginBottom: 16, paddingHorizontal: 4 },
  h1: { fontSize: 34, fontWeight: '800', color: C.text },
  section: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginTop: 32, marginBottom: 10, paddingHorizontal: 16 },
  h2: { flexShrink: 1, fontSize: 17, fontWeight: '600', color: C.muted },
  sectionNote: { flexShrink: 1, fontSize: 13, color: C.muted, textAlign: 'right' },
  card: { borderRadius: 26, padding: 20, backgroundColor: C.list },
  track: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.14)', overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: C.white },
  tick: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  textButton: { fontSize: 15, fontWeight: '600' },
});
