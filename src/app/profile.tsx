import { router, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/icons';
import { Logo, Muted, Screen, Text } from '@/components/ui';
import { LANGUAGE_NAMES } from '@/i18n';
import { colors, space } from '@/theme';

export default function ProfileScreen() {
  const { t, i18n } = useTranslation();
  const rows: [IconName, string, string, Href][] = [
    ['globe', 'common.language', LANGUAGE_NAMES[i18n.language] ?? t('ui.languageSub'), '/language'],
    ['car', 'ui.captainMode', t('ui.captainSub'), '/captain'],
    ['settings', 'ui.adminMode', t('ui.adminSub'), '/admin'],
  ];
  return (
    <Screen tabs>
      {rows.map(([icon, title, sub, href]) => (
        <Pressable key={title} accessibilityRole="button" onPress={() => router.push(href)} style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}>
          <View style={styles.icon}>
            <Icon name={icon} size={21} color={colors.white} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text bold style={{ color: colors.greenDeep, fontSize: 16 }}>{t(title)}</Text>
            <Muted>{sub}</Muted>
          </View>
          <View style={{ transform: [{ rotate: i18n.dir() === 'rtl' ? '90deg' : '-90deg' }] }}>
            <Icon name="chevron" size={18} color={colors.inkMuted} />
          </View>
        </Pressable>
      ))}
      <View style={styles.about}>
        <Logo size={22} />
        <Muted style={{ color: colors.sandMuted }}>{t('ui.about')}</Muted>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    backgroundColor: colors.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space(4),
  },
  icon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  about: { marginTop: space(4), backgroundColor: colors.green, borderRadius: 20, padding: space(5), alignItems: 'center', gap: space(2) },
});
