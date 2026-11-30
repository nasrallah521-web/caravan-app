import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icons';
import { Button, Logo, ModeBanner, TabBar, Text } from '@/components/ui';
import { LANGUAGE_NAMES } from '@/i18n';
import { useMode } from '@/lib/store';
import { colors, greenGradient, radius, shadow, space } from '@/theme';

const hero = require('../../assets/images/hero-airport.jpg');

export default function Home() {
  const { t, i18n } = useTranslation();
  const mode = useMode();
  const rtl = i18n.dir() === 'rtl';
  const [direction, setDirection] = useState<'pickup' | 'dropoff'>('pickup');
  const [flightNo, setFlightNo] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [pax, setPax] = useState(2);

  const go = (timing: 'later' | 'now') =>
    router.push({
      pathname: '/book',
      params: { direction, timing, flightNo, date, time, pax: String(pax) },
    });

  const align = { textAlign: rtl ? 'right' : 'left' } as const;

  return (
    <SafeAreaView style={styles.root} edges={['left', 'right']}>
      <ModeBanner mode={mode} />
      <ScrollView contentContainerStyle={{ paddingBottom: space(6) }} keyboardShouldPersistTaps="handled">
        <LinearGradient colors={greenGradient} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={styles.header}>
          <SafeAreaView edges={['top']}>
            <View style={styles.topRow}>
              <Pressable accessibilityRole="button" onPress={() => router.push('/language')} style={styles.lang}>
                <Icon name="globe" size={16} color={colors.goldLight} />
                <Text bold style={{ color: colors.goldLight, fontSize: 13 }}>{LANGUAGE_NAMES[i18n.language] ?? i18n.language}</Text>
              </Pressable>
            </View>
            <View style={styles.brand}>
              <Logo size={34} />
            </View>
          </SafeAreaView>
          <View style={styles.heroWrap}>
            <Image source={hero} style={styles.hero} resizeMode="cover" accessibilityIgnoresInvertColors />
            <LinearGradient colors={['rgba(10,44,37,0.0)', 'rgba(10,44,37,0.55)']} style={StyleSheet.absoluteFill} />
          </View>
        </LinearGradient>

        <View style={styles.card}>
          <View style={styles.cardHead}>
            <View style={styles.badge}>
              <Icon name="plane" size={24} color={colors.goldLight} />
            </View>
            <View style={{ flex: 1 }}>
              <Text bold style={styles.cardTitle}>{t('ui.transferTitle')}</Text>
              <Text style={styles.cardSub}>{t('ui.transferSub')}</Text>
            </View>
          </View>

          <View style={styles.segment}>
            {(['pickup', 'dropoff'] as const).map((d) => {
              const on = direction === d;
              return (
                <Pressable
                  key={d}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  onPress={() => setDirection(d)}
                  style={[styles.segBtn, on && styles.segOn]}>
                  <Icon name={d === 'pickup' ? 'planeLand' : 'planeUp'} size={18} color={on ? colors.goldLight : colors.inkMuted} />
                  <Text bold style={[styles.segText, on && { color: colors.white }]} numberOfLines={1}>
                    {t(d === 'pickup' ? 'ui.pickup' : 'ui.dropoff')}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <InputRow icon="plane">
            <TextInput
              value={flightNo}
              onChangeText={setFlightNo}
              autoCapitalize="characters"
              placeholder={t('ui.flightPh')}
              placeholderTextColor={colors.inkMuted}
              style={[styles.input, align]}
            />
          </InputRow>
          <View style={{ flexDirection: 'row', gap: space(2) }}>
            <InputRow icon="calendar" style={{ flex: 1.2 }}>
              <TextInput
                value={date}
                onChangeText={setDate}
                placeholder={t('ui.datePh')}
                placeholderTextColor={colors.inkMuted}
                keyboardType="numbers-and-punctuation"
                style={[styles.input, align]}
              />
            </InputRow>
            <InputRow icon="clock" style={{ flex: 1 }}>
              <TextInput
                value={time}
                onChangeText={setTime}
                placeholder={t('ui.timePh')}
                placeholderTextColor={colors.inkMuted}
                keyboardType="numbers-and-punctuation"
                style={[styles.input, align]}
              />
            </InputRow>
          </View>
          <InputRow icon="people">
            <Text style={[styles.input, { lineHeight: 50 }]}>{t('common.passengers')}</Text>
            <View style={styles.counter}>
              <Pressable accessibilityRole="button" accessibilityLabel="-" style={styles.countBtn} onPress={() => setPax((n) => Math.max(1, n - 1))}>
                <Text bold style={styles.countBtnText}>−</Text>
              </Pressable>
              <Text bold style={styles.countValue}>{pax}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="+" style={styles.countBtn} onPress={() => setPax((n) => Math.min(120, n + 1))}>
                <Text bold style={styles.countBtnText}>+</Text>
              </Pressable>
            </View>
          </InputRow>

          <Button title={t('ui.bookTransfer')} icon="arrow" onPress={() => go('later')} />
          {direction === 'pickup' ? <Button variant="secondary" icon="pin" title={t('ui.atAirport')} onPress={() => go('now')} /> : null}
        </View>

        <View style={styles.features}>
          {(
            [
              ['shield', 'ui.fSafe'],
              ['clock', 'ui.fOnTime'],
              ['support', 'ui.fSupport'],
              ['card', 'ui.fPay'],
              ['globe', 'ui.fLang'],
            ] as [IconName, string][]
          ).map(([icon, label]) => (
            <View key={label} style={styles.feature}>
              <View style={styles.featureIcon}>
                <Icon name={icon} size={20} color={colors.gold} />
              </View>
              <Text style={styles.featureText}>{t(label)}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
      <TabBar />
    </SafeAreaView>
  );
}

function InputRow({ icon, children, style }: { icon: IconName; children: React.ReactNode; style?: object }) {
  return (
    <View style={[styles.inputRow, style]}>
      <Icon name={icon} size={19} color={colors.green} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { paddingBottom: 0 },
  topRow: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: space(4), paddingTop: space(3) },
  lang: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(227,197,120,0.6)',
    borderRadius: 999,
    paddingHorizontal: 12,
    minHeight: 36,
  },
  brand: { alignItems: 'center', paddingTop: space(1), paddingBottom: space(4) },
  heroWrap: { height: 170, overflow: 'hidden' },
  hero: { width: '100%', height: '100%' },
  card: {
    marginTop: -40,
    marginHorizontal: space(4),
    backgroundColor: colors.card,
    borderRadius: 22,
    padding: space(4),
    gap: space(3),
    ...shadow,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
  badge: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 20, color: colors.green },
  cardSub: { fontSize: 13.5, color: colors.inkMuted, marginTop: 2 },
  segment: { flexDirection: 'row', backgroundColor: colors.greenTint, borderRadius: 999, padding: 4, gap: 4 },
  segBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 42, borderRadius: 999, paddingHorizontal: 8 },
  segOn: { backgroundColor: colors.green },
  segText: { fontSize: 13.5, color: colors.inkMuted, flexShrink: 1 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space(3),
    minHeight: 52,
    backgroundColor: colors.card,
  },
  input: { flex: 1, minHeight: 50, fontSize: 15, color: colors.ink, minWidth: 0 },
  counter: { flexDirection: 'row', alignItems: 'center', gap: space(2) },
  countBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.greenTint, alignItems: 'center', justifyContent: 'center' },
  countBtnText: { fontSize: 18, color: colors.green },
  countValue: { fontSize: 17, minWidth: 26, textAlign: 'center', color: colors.ink },
  features: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: space(3),
    marginTop: space(5),
    marginHorizontal: space(4),
    paddingVertical: space(4),
    paddingHorizontal: space(2),
    backgroundColor: colors.green,
    borderRadius: 20,
  },
  feature: { width: 92, alignItems: 'center', gap: 6 },
  featureIcon: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(201,160,74,0.55)', alignItems: 'center', justifyContent: 'center' },
  featureText: { fontSize: 11.5, color: colors.sand, textAlign: 'center' },
});
