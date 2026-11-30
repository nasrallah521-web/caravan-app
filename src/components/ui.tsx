import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text as RNText,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { isDemo } from '@/lib/supabase';
import { colors, fonts, radius, space } from '@/theme';

/** Text that uses the Arabic brand font when the app is in Arabic. */
export function Text({ style, bold, ...rest }: TextProps & { bold?: boolean }) {
  const { i18n } = useTranslation();
  const family = i18n.language === 'ar' ? (bold ? fonts.arabicBold : fonts.arabic) : undefined;
  return (
    <RNText
      {...rest}
      style={[
        styles.text,
        bold && styles.bold,
        family ? { fontFamily: family, fontWeight: undefined } : null,
        style as StyleProp<TextStyle>,
      ]}
    />
  );
}

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const body = scroll ? (
    <ScrollView contentContainerStyle={styles.screenContent} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  ) : (
    <View style={styles.screenContent}>{children}</View>
  );
  return (
    <SafeAreaView style={styles.screen} edges={['bottom', 'left', 'right']}>
      {isDemo ? <DemoBanner /> : null}
      {body}
    </SafeAreaView>
  );
}

function DemoBanner() {
  const { t } = useTranslation();
  return (
    <View style={styles.demo}>
      <Text style={styles.demoText}>{t('common.demoBanner')}</Text>
    </View>
  );
}

export function Title({ children }: { children: ReactNode }) {
  return <Text style={styles.title} bold>{children}</Text>;
}

export function Label({ children }: { children: ReactNode }) {
  return <Text style={styles.label} bold>{children}</Text>;
}

export function Muted({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.muted, style]}>{children}</Text>;
}

export function Card({ children, style, selected }: { children: ReactNode; style?: StyleProp<ViewStyle>; selected?: boolean }) {
  return <View style={[styles.card, selected && styles.cardSelected, style]}>{children}</View>;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'gold';
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        variant === 'secondary' && styles.buttonSecondary,
        variant === 'danger' && styles.buttonDanger,
        variant === 'gold' && styles.buttonGold,
        (pressed || disabled) && { opacity: disabled ? 0.45 : 0.85 },
      ]}>
      <Text
        bold
        style={[styles.buttonText, variant === 'secondary' && { color: colors.green }, variant === 'danger' && { color: colors.danger }, variant === 'gold' && { color: colors.green }]}>
        {title}
      </Text>
    </Pressable>
  );
}

/** A selectable row/tile. */
export function Option({
  selected,
  onPress,
  children,
  style,
}: {
  selected: boolean;
  onPress: () => void;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.card, selected && styles.cardSelected, style]}>
      {children}
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}>
      <Text bold style={[styles.chipText, selected && { color: colors.sand }]}>{label}</Text>
    </Pressable>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const { i18n } = useTranslation();
  return (
    <View style={{ gap: space(1.5) }}>
      <Label>{label}</Label>
      <TextInput
        placeholderTextColor={colors.inkMuted}
        {...props}
        style={[styles.input, { textAlign: i18n.dir() === 'rtl' ? 'right' : 'left' }, props.style]}
      />
    </View>
  );
}

export function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <View style={styles.stepperRow}>
      <Label>{label}</Label>
      <View style={styles.stepper}>
        <Pressable accessibilityRole="button" accessibilityLabel="-" style={styles.stepBtn} onPress={() => onChange(Math.max(min, value - 1))}>
          <Text bold style={styles.stepBtnText}>−</Text>
        </Pressable>
        <Text bold style={styles.stepValue}>{value}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="+" style={styles.stepBtn} onPress={() => onChange(Math.min(max, value + 1))}>
          <Text bold style={styles.stepBtnText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.row, style]}>{children}</View>;
}

export function Logo({ size = 40 }: { size?: number }) {
  const { t } = useTranslation();
  return (
    <View style={{ alignItems: 'center', gap: 6 }}>
      <RNText style={{ fontFamily: fonts.brand, fontSize: size, letterSpacing: size / 10, color: colors.gold }}>CARAVAN</RNText>
      <RNText style={{ fontFamily: fonts.brandSemi, fontSize: size / 3, color: colors.sand }}>Your Journey. Our Care.</RNText>
      {t('brand.tagline') !== 'Your Journey. Our Care.' ? (
        <Text bold style={{ fontSize: size / 3, color: colors.gold }}>{t('brand.tagline')}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  text: { color: colors.ink, fontSize: 15 },
  bold: { fontWeight: '600' },
  screen: { flex: 1, backgroundColor: colors.bg },
  screenContent: { padding: space(4), gap: space(4), paddingBottom: space(10) },
  demo: { backgroundColor: colors.goldLight, paddingVertical: 6, paddingHorizontal: space(4) },
  demoText: { color: colors.ink, fontSize: 12, textAlign: 'center' },
  title: { fontSize: 22, color: colors.green },
  label: { fontSize: 14, color: colors.ink },
  muted: { fontSize: 13, color: colors.inkMuted, lineHeight: 19 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: space(4),
    gap: space(2),
  },
  cardSelected: { borderColor: colors.gold, backgroundColor: '#FFF9EA' },
  button: {
    backgroundColor: colors.green,
    borderRadius: radius.md,
    minHeight: 52,
    paddingHorizontal: space(5),
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonSecondary: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: colors.green },
  buttonDanger: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: colors.danger },
  buttonGold: { backgroundColor: colors.gold },
  buttonText: { color: colors.sand, fontSize: 16 },
  chip: {
    minHeight: 44,
    paddingHorizontal: space(4),
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSelected: { backgroundColor: colors.green, borderColor: colors.green },
  chipText: { color: colors.ink, fontSize: 14 },
  input: {
    minHeight: 50,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: space(3),
    backgroundColor: colors.card,
    color: colors.ink,
    fontSize: 16,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(2), flexWrap: 'wrap' },
  stepperRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: { fontSize: 22, color: colors.green },
  stepValue: { fontSize: 20, minWidth: 28, textAlign: 'center' },
});
