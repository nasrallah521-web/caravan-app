import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Muted, Option, Screen, Text } from '@/components/ui';
import { loc } from '@/i18n';
import { bookingAmount, destinationLabel, shortDate } from '@/lib/format';
import { useSettings } from '@/lib/settings';
import { store } from '@/lib/store';
import { useStoreQuery } from '@/lib/useStore';
import { colors } from '@/theme';

export default function TripsScreen() {
  const { t, i18n } = useTranslation();
  const s = useSettings();
  const { data, error } = useStoreQuery(() => store.myBookings());

  return (
    <Screen>
      {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
      {data && data.length === 0 ? <Muted>{t('trip.empty')}</Muted> : null}
      {data?.map((b) => (
        <Option key={b.id} selected={false} onPress={() => router.push({ pathname: '/booking/[id]', params: { id: b.id } })}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <Text bold style={{ flexShrink: 1 }}>{destinationLabel(s, b.destination, i18n.language) || b.destinationLabel}</Text>
            <Text bold style={{ color: colors.green }}>{bookingAmount(b, s.currencies) ?? ''}</Text>
          </View>
          <Muted>
            {shortDate(b.pickupAt)} · {loc(s.classes.find((c) => c.id === b.classId)?.name, i18n.language)}
          </Muted>
          <Text style={{ color: colors.gold }} bold>{t(`status.${b.status}`)}</Text>
        </Option>
      ))}
    </Screen>
  );
}
