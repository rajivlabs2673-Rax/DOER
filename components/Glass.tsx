/**
 * Buttons in Apple's Liquid Glass (iOS 26+), via expo-glass-effect.
 * On older iOS they fall back to a frosted-looking flat style.
 *
 * Note: never fade a glass view with `opacity` (it breaks the effect), so pressed and
 * disabled states change the tint instead.
 */
import SegmentedControlClass, { type SegmentedControlProps } from '@react-native-segmented-control/segmented-control';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import * as Haptics from 'expo-haptics';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ComponentType, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { C } from '../lib/theme';

const LIQUID = isLiquidGlassAvailable();
// The package's class typings predate React 19; it is a normal native component.
const SegmentedControl = SegmentedControlClass as unknown as ComponentType<SegmentedControlProps>;

function Glass({
  style,
  tint,
  children,
}: {
  style: StyleProp<ViewStyle>;
  tint?: string;
  children: ReactNode;
}) {
  if (LIQUID) {
    return (
      <GlassView style={style} glassEffectStyle="regular" isInteractive tintColor={tint} colorScheme="dark">
        {children}
      </GlassView>
    );
  }
  return <View style={[style, { backgroundColor: tint ?? 'rgba(255,255,255,0.12)' }]}>{children}</View>;
}

/** A round glass button with an SF Symbol, like the toolbar buttons in Apple's apps. */
export function GlassIconButton({
  icon,
  onPress,
  label,
  size = 44,
  iconSize = 19,
  tint,
  iconColor = C.text,
}: {
  icon: SymbolViewProps['name'];
  onPress: () => void;
  label: string;
  size?: number;
  iconSize?: number;
  tint?: string;
  iconColor?: string;
}) {
  return (
    <Pressable onPress={onPress} hitSlop={6} accessibilityRole="button" accessibilityLabel={label}>
      <Glass style={[styles.center, { width: size, height: size, borderRadius: size / 2 }]} tint={tint}>
        <SymbolView name={icon} size={iconSize} tintColor={iconColor} />
      </Glass>
    </Pressable>
  );
}

/**
 * A capsule glass button. `prominent` is the main action on a screen: white glass with
 * black text (Apple's "glass prominent" style).
 */
export function GlassButton({
  label,
  onPress,
  icon,
  prominent = false,
  disabled = false,
  height = 46,
  style,
}: {
  label: string;
  onPress: () => void;
  icon?: SymbolViewProps['name'];
  prominent?: boolean;
  disabled?: boolean;
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const color = prominent && !disabled ? '#000' : disabled ? C.muted : C.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={style}
    >
      <Glass
        style={[styles.capsule, { height, borderRadius: height / 2 }]}
        tint={prominent && !disabled ? 'rgba(255,255,255,0.92)' : undefined}
      >
        {icon && <SymbolView name={icon} size={17} tintColor={color} />}
        <Text style={[styles.label, { color }]}>{label}</Text>
      </Glass>
    </Pressable>
  );
}

/** Apple's own segmented control (UISegmentedControl), in dark mode. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; name: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <SegmentedControl
      values={options.map((o) => o.name)}
      selectedIndex={Math.max(0, options.findIndex((o) => o.id === value))}
      onChange={(e) => {
        const next = options[e.nativeEvent.selectedSegmentIndex];
        if (next && next.id !== value) {
          void Haptics.selectionAsync();
          onChange(next.id);
        }
      }}
      appearance="dark"
      style={styles.segmented}
    />
  );
}

const styles = StyleSheet.create({
  segmented: { height: 34 },
  center: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  capsule: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
    overflow: 'hidden',
  },
  label: { fontSize: 16, fontWeight: '600' },
});
