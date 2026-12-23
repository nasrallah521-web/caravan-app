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
import { LinearGradient } from 'expo-linear-gradient';
import { router, usePathname } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';

import brand from '@/config/brand.json';
import { getProblem, useMode } from '@/lib/store';
import { colors, fonts, goldGradient, radius, shadow, space } from '@/theme';

import { Icon, type IconName } from './icons';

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

export function Screen({ children, scroll = true, tabs = false }: { children: ReactNode; scroll?: boolean; tabs?: boolean }) {
  const mode = useMode();
  const body = scroll ? (
    <ScrollView contentContainerStyle={styles.screenContent} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  ) : (
    <View style={styles.screenContent}>{children}</View>
  );
  return (
    <SafeAreaView style={styles.screen} edges={tabs ? ['left', 'right'] : ['bottom', 'left', 'right']}>
      <ModeBanner mode={mode} />
      {body}
      {tabs ? <TabBar /> : null}
    </SafeAreaView>
  );
}

/** Says where the data goes: this device (demo) or the real database (test link). */
export function ModeBanner({ mode }: { mode: ReturnType<typeof useMode> }) {
  const { t } = useTranslation();
  if (mode === 'live') return null;
  if (mode === 'disconnected') {
    return (
      <Pressable accessibilityRole="button" onPress={() => globalThis.location?.reload()} style={[styles.demo, styles.offline]}>
        <Text bold style={[styles.demoText, { color: colors.white }]}>{t('common.notConnected')}</Text>
        <Text style={[styles.demoText, { color: colors.white, fontSize: 11 }]}>
          {t('common.notConnectedWhy')} ({getProblem()})
        </Text>
      </Pressable>
    );
  }
  return (
    <View style={[styles.demo, mode === 'connector' && styles.connected]}>
      <Text style={[styles.demoText, mode === 'connector' && { color: colors.sand }]}>
        {mode === 'connector' ? t('common.connectedBanner') : t('common.demoBanner')}
      </Text>
    </View>
  );
}

const TABS: { href: '/' | '/trips' | '/support' | '/profile'; icon: IconName; label: string }[] = [
  { href: '/', icon: 'home', label: 'tabs.home' },
  { href: '/trips', icon: 'calendar', label: 'tabs.bookings' },
  { href: '/support', icon: 'support', label: 'tabs.support' },
  { href: '/profile', icon: 'user', label: 'tabs.profile' },
];

/** Bottom bar: Home, My bookings, Support, Profile. */
export function TabBar() {
  const { t } = useTranslation();
  const path = usePathname();
  return (
    <SafeAreaView edges={['bottom']} style={styles.tabBar}>
      <View style={styles.tabRow}>
        {TABS.map((tab) => {
          const on = path === tab.href;
          return (
            <Pressable
              key={tab.href}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={styles.tab}
              onPress={() => (on ? null : router.replace(tab.href))}>
              <Icon name={tab.icon} size={23} color={on ? colors.green : colors.inkMuted} strokeWidth={on ? 2.2 : 1.7} />
              <Text bold={on} style={[styles.tabText, on && { color: colors.greenDeep }]}>{t(tab.label)}</Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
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
  icon,
}: {
  title: string;
  onPress: () => void;
  /** primary = gold (main action), green = solid green, secondary = outline. */
  variant?: 'primary' | 'secondary' | 'danger' | 'gold' | 'green';
  disabled?: boolean;
  icon?: IconName;
}) {
  const { i18n } = useTranslation();
  const gold = variant === 'primary' || variant === 'gold';
  const textColor = gold ? colors.onAccent : variant === 'green' ? colors.white : variant === 'danger' ? colors.danger : colors.green;
  const content = (
    <View style={styles.buttonInner}>
      {icon && icon !== 'arrow' ? <Icon name={icon} size={20} color={textColor} /> : null}
      <Text bold style={[styles.buttonText, { color: textColor }]}>{title}</Text>
      {icon === 'arrow' ? (
        <View style={i18n.dir() === 'rtl' ? { transform: [{ scaleX: -1 }] } : null}>
          <Icon name="arrow" size={20} color={textColor} />
        </View>
      ) : null}
    </View>
  );
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        gold && styles.buttonGold,
        variant === 'green' && styles.buttonGreen,
        variant === 'secondary' && styles.buttonSecondary,
        variant === 'danger' && styles.buttonDanger,
        (pressed || disabled) && { opacity: disabled ? 0.45 : 0.88 },
      ]}>
      {gold ? (
        <LinearGradient colors={goldGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.gradient}>
          {content}
        </LinearGradient>
      ) : (
        content
      )}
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
  const w = size * 3.2;
  return (
    <View style={{ alignItems: 'center', gap: 4 }}>
      <Svg width={w} height={size * 1.25} viewBox="0 0 128 50">
        <Defs>
          <SvgGradient id="g" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.goldLight} />
            <Stop offset="1" stopColor={colors.goldDeep} />
          </SvgGradient>
        </Defs>
        <Path d="M14 46C18 20 46 6 78 8c-26 4-46 16-52 38z" fill="url(#g)" />
        <Path d="M26 46c6-14 22-25 46-28" stroke={colors.greenDeep} strokeWidth={1.6} strokeDasharray="4 4" fill="none" />
        <Path d="M84 13l20-9 4 2-12 9 6 5-3 2-8-4-7 3z" fill="url(#g)" />
      </Svg>
      <RNText style={{ fontFamily: fonts.brand, fontSize: size, letterSpacing: size / 8, color: colors.white }}>{brand.name.toUpperCase()}</RNText>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ width: 18, height: 1, backgroundColor: colors.gold }} />
        <RNText style={{ fontFamily: fonts.brandSemi, fontSize: Math.max(12, size / 2.8), color: colors.sand }}>Your Journey. Our Care.</RNText>
        <View style={{ width: 18, height: 1, backgroundColor: colors.gold }} />
      </View>
      {t('brand.tagline') !== 'Your Journey. Our Care.' ? (
        <Text bold style={{ fontSize: Math.max(12, size / 2.8), color: colors.white }}>{t('brand.tagline')}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  text: { color: colors.ink, fontSize: 15 },
  bold: { fontWeight: '600' },
  screen: { flex: 1, backgroundColor: colors.bg },
  screenContent: { padding: space(4), gap: space(4), paddingBottom: space(10) },
  demo: { backgroundColor: '#FFE2CC', paddingVertical: 6, paddingHorizontal: space(4) },
  connected: { backgroundColor: colors.greenSoft },
  offline: { backgroundColor: colors.danger, paddingVertical: 8, gap: 2 },
  demoText: { color: colors.ink, fontSize: 12, textAlign: 'center' },
  tabBar: { backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.border },
  tabRow: { flexDirection: 'row', paddingTop: 8, paddingBottom: 6 },
  tab: { flex: 1, alignItems: 'center', gap: 3, minHeight: 48, justifyContent: 'center' },
  tabText: { fontSize: 11.5, color: colors.inkMuted },
  title: { fontSize: 22, color: colors.greenDeep },
  label: { fontSize: 14, color: colors.ink },
  muted: { fontSize: 13, color: colors.inkMuted, lineHeight: 19 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space(4),
    gap: space(2),
  },
  cardSelected: { borderColor: colors.gold, borderWidth: 1.5, backgroundColor: '#FFF6EF' },
  button: {
    borderRadius: radius.md,
    minHeight: 54,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  gradient: { flex: 1, minHeight: 54, justifyContent: 'center' },
  buttonInner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space(2), paddingHorizontal: space(5) },
  buttonGold: { ...shadow, shadowColor: colors.goldDeep, shadowOpacity: 0.28 },
  buttonGreen: { backgroundColor: colors.green },
  buttonSecondary: { backgroundColor: colors.greenTint, borderWidth: 1, borderColor: '#BFE6EC' },
  buttonDanger: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: colors.danger },
  buttonText: { fontSize: 16.5 },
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
    minHeight: 52,
    borderWidth: 1,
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
    backgroundColor: colors.greenTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: { fontSize: 22, color: colors.greenDeep },
  stepValue: { fontSize: 20, minWidth: 28, textAlign: 'center' },
});
