import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Linking, View } from 'react-native';

import { Button, Card, Muted, Row, Screen, Text, Title } from '@/components/ui';
import { loc } from '@/i18n';
import { bookingAmount, destinationLabel, shortDate } from '@/lib/format';
import { useSettings } from '@/lib/settings';
import { store } from '@/lib/store';
import { useStoreQuery } from '@/lib/useStore';
import { colors } from '@/theme';

export default function BookingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const s = useSettings();
  const { data: b, error } = useStoreQuery(() => store.getBooking(id), id);

  if (error) return <Screen><Text style={{ color: colors.danger }}>{error}</Text></Screen>;
  if (!b) return <Screen><ActivityIndicator color={colors.green} /></Screen>;

  const cls = s.classes.find((c) => c.id === b.classId);
  const canCancel = ['searching', 'quote_pending', 'accepted'].includes(b.status);
  const phoneDigits = b.captain?.phone.replace(/\D/g, '') ?? '';

  return (
    <Screen>
      <Muted>{t('trip.ref', { id: b.id.slice(0, 12) })}</Muted>
      <Card style={{ backgroundColor: colors.green, borderColor: colors.green }}>
        <Row>
          {b.status === 'searching' ? <ActivityIndicator color={colors.white} /> : null}
          <Text bold style={{ color: colors.white, fontSize: 18 }}>{t(`status.${b.status}`)}</Text>
        </Row>
        <Text style={{ color: colors.sand }}>{t('book.meetingPoint')}</Text>
      </Card>

      {b.captain ? (
        <Card>
          <Title>{t('trip.captain')}</Title>
          <Text bold>{b.captain.name}</Text>
          <Muted>{b.captain.vehicle} · {b.captain.plate}</Muted>
          <Row>
            <View style={{ flex: 1 }}>
              <Button variant="secondary" title={t('trip.call')} onPress={() => Linking.openURL(`tel:${b.captain!.phone}`)} />
            </View>
            <View style={{ flex: 1 }}>
              <Button variant="secondary" title={t('trip.whatsapp')} onPress={() => Linking.openURL(`https://wa.me/${phoneDigits}`)} />
            </View>
          </Row>
        </Card>
      ) : null}

      <Card>
        <Text bold style={{ fontSize: 17 }}>
          {destinationLabel(s, b.destination, i18n.language) || b.destinationLabel}
          {b.direction === 'dropoff' ? ` → ${t('ui.toAirport')}` : ''}
        </Text>
        <Muted>{t(b.direction === 'dropoff' ? 'ui.dirDropoff' : 'ui.dirPickup')}</Muted>
        <Muted>{[b.flightNo, shortDate(b.pickupAt), b.terminal].filter(Boolean).join(' · ')}</Muted>
        <Muted>
          {loc(cls?.name, i18n.language)}
          {b.vehicles > 1 ? ` × ${b.vehicles}` : ''} · {b.passengers} {t('common.passengers')} · {b.bags} {t('common.bags')}
        </Muted>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text bold>{t('book.total')}</Text>
          <Text bold style={{ color: colors.greenDeep, fontSize: 18 }}>{bookingAmount(b, s.currencies) ?? t('book.priceLater')}</Text>
        </Row>
        <Muted>{b.paymentMethod === 'cash' ? t('book.cash') : t('book.online')}</Muted>
      </Card>

      {canCancel ? <Button variant="danger" title={t('trip.cancel')} onPress={() => store.cancelBooking(b.id)} /> : null}
    </Screen>
  );
}
