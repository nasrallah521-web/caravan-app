import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Text } from '@/components/ui';
import brand from '@/config/brand.json';
import { store } from '@/lib/store';
import { useStoreQuery } from '@/lib/useStore';
import { colors, space } from '@/theme';

/**
 * Welcome sign the captain holds up at arrivals: the customer's name, turned
 * sideways so it fills the phone. Tap anywhere to close.
 */
export default function SignScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const { data: b, error } = useStoreQuery(() => store.getBooking(id), id);

  const long = Math.max(width, height);
  const short = Math.min(width, height);
  const portrait = height >= width;
  const name = b ? b.signName || b.customerName : '';
  // Biggest size where the longest word fits the width and the lines fit the height.
  const words = name.split(/\s+/).filter(Boolean);
  const longest = Math.max(1, ...words.map((w) => w.length));
  const area = Math.sqrt((long * 0.88 * short * 0.5) / Math.max(1, name.length) / 0.85);
  const size = Math.max(28, Math.min(short * 0.36, (long * 0.88) / (longest * 0.72), area));

  const close = () => (router.canGoBack() ? router.back() : router.replace('/captain'));

  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t('plan.tapClose')} onPress={close} style={styles.root}>
      {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
      {!b && !error ? <ActivityIndicator color={colors.green} /> : null}
      {b ? (
        <View style={[styles.sheet, { width: long, height: short }, portrait && { transform: [{ rotate: '90deg' }] }]}>
          <Text bold style={styles.welcome}>Welcome{t('plan.welcome') !== 'Welcome' ? ` · ${t('plan.welcome')}` : ''}</Text>
          <Text bold style={[styles.name, { fontSize: size, lineHeight: size * 1.25 }]}>{name}</Text>
          <Text bold style={styles.foot}>{[brand.name.toUpperCase(), b.flightNo].filter(Boolean).join('  ·  ')}</Text>
          <Text style={styles.hint}>{t('plan.tapClose')}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  sheet: { flexShrink: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space(6), gap: space(1) },
  welcome: { fontSize: 24, color: colors.goldDeep },
  name: { color: colors.ink, textAlign: 'center' },
  foot: { fontSize: 20, color: colors.greenDeep },
  hint: { fontSize: 12, color: colors.inkMuted },
});
