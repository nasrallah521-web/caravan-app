import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Logo, Text } from '@/components/ui';
import { LANGUAGE_NAMES } from '@/i18n';
import { isDemo } from '@/lib/supabase';
import { colors, space } from '@/theme';

export default function Home() {
  const { t, i18n } = useTranslation();

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.top}>
        <Pressable accessibilityRole="button" onPress={() => router.push('/language')} style={styles.lang}>
          <Text bold style={{ color: colors.gold }}>{LANGUAGE_NAMES[i18n.language] ?? i18n.language}</Text>
        </Pressable>
      </View>

      <View style={styles.hero}>
        <Logo size={44} />
        <Text bold style={styles.title}>{t('home.title')}</Text>
        <Text style={styles.subtitle}>{t('home.subtitle')}</Text>
      </View>

      <View style={styles.actions}>
        <Button variant="gold" title={t('home.book')} onPress={() => router.push('/book')} />
        <Pressable accessibilityRole="button" style={styles.ghost} onPress={() => router.push('/trips')}>
          <Text bold style={styles.ghostText}>{t('home.myTrips')}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={styles.ghost} onPress={() => router.push('/captain')}>
          <Text bold style={styles.ghostText}>{t('home.captain')}</Text>
        </Pressable>
        {isDemo ? <Text style={styles.demo}>{t('common.demoBanner')}</Text> : null}
        <Pressable accessibilityRole="link" onPress={() => router.push('/admin')} style={styles.adminLink}>
          <Text style={styles.demo}>{t('entry', { ns: 'admin' })}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.green, paddingHorizontal: space(5) },
  top: { flexDirection: 'row', justifyContent: 'flex-end', paddingTop: space(2) },
  lang: { borderWidth: 1, borderColor: colors.gold, borderRadius: 999, paddingHorizontal: 14, minHeight: 40, justifyContent: 'center' },
  hero: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: space(4) },
  title: { color: colors.sand, fontSize: 24, textAlign: 'center', marginTop: space(4) },
  subtitle: { color: colors.sandMuted, fontSize: 15, textAlign: 'center', lineHeight: 22 },
  actions: { gap: space(3), paddingBottom: space(6) },
  ghost: { minHeight: 52, borderRadius: 14, borderWidth: 1.5, borderColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  ghostText: { color: colors.gold, fontSize: 16 },
  demo: { color: colors.sandMuted, fontSize: 12, textAlign: 'center' },
  adminLink: { minHeight: 44, justifyContent: 'center' },
});
