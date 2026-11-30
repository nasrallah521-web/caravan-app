import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/icons';
import { Card, Muted, Screen, Text, Title } from '@/components/ui';
import { colors, space } from '@/theme';

export default function SupportScreen() {
  const { t } = useTranslation();
  const items: [IconName, string, string][] = [
    ['pin', 'ui.qMeet', 'book.meetingPoint'],
    ['card', 'ui.qPay', 'ui.aPay'],
    ['calendar', 'ui.qCancel', 'ui.aCancel'],
    ['people', 'ui.qBig', 'ui.aBig'],
  ];
  return (
    <Screen tabs>
      <Title>{t('ui.supportTitle')}</Title>
      <Muted>{t('ui.supportIntro')}</Muted>
      {items.map(([icon, q, a]) => (
        <Card key={q} style={styles.row}>
          <View style={styles.icon}>
            <Icon name={icon} size={20} color={colors.white} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text bold style={{ color: colors.greenDeep }}>{t(q)}</Text>
            <Muted>{t(a)}</Muted>
          </View>
        </Card>
      ))}
      <Card style={[styles.row, { backgroundColor: colors.greenTint, borderColor: colors.greenTint }]}>
        <Icon name="support" size={22} color={colors.green} />
        <Muted style={{ flex: 1 }}>{t('ui.contactSoon')}</Muted>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space(3) },
  icon: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
});
