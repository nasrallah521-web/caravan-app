import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Linking, View } from 'react-native';

import { Button, Card, Muted, Option, Row, Screen, Text, Title } from '@/components/ui';
import { loc } from '@/i18n';
import { bookingAmount, destinationLabel, shortDate } from '@/lib/format';
import { useSettings } from '@/lib/settings';
import { store } from '@/lib/store';
import type { Booking, BookingStatus } from '@/lib/types';
import { cancelTrip, sameTrip } from '@/lib/trip';
import { useStoreQuery } from '@/lib/useStore';
import { colors } from '@/theme';

const CANCELLABLE: BookingStatus[] = ['searching', 'quote_pending', 'accepted'];

export default function BookingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const s = useSettings();
  const { data: b, error } = useStoreQuery(() => store.getBooking(id), id);
  const { data: all } = useStoreQuery(() => store.myBookings());

  if (error) return <Screen><Text style={{ color: colors.danger }}>{error}</Text></Screen>;
  if (!b) return <Screen><ActivityIndicator color={colors.green} /></Screen>;

  const cls = s.classes.find((c) => c.id === b.classId);
  const canCancel = CANCELLABLE.includes(b.status);
  const dropoff = b.direction === 'dropoff';
  const trip = sameTrip(all ?? [], b);
  const open = trip.filter((x) => CANCELLABLE.includes(x.status));
  const partLabel = (x: Booking) =>
    [
      trip.some((y) => y.leg === 'return') ? t(x.leg === 'return' ? 'plan.legBack' : 'plan.legOut') : '',
      (x.vehiclesInLeg ?? 1) > 1 ? t('plan.vehicleOf', { n: x.vehicleNo, total: x.vehiclesInLeg }) : '',
    ]
      .filter(Boolean)
      .join(' · ');
  const phoneDigits = b.captain?.phone.replace(/\D/g, '') ?? '';

  return (
    <Screen>
      <Muted>{t('trip.ref', { id: b.id.slice(0, 12) })}</Muted>
      <Card style={{ backgroundColor: colors.green, borderColor: colors.green }}>
        <Row>
          {b.status === 'searching' ? <ActivityIndicator color={colors.white} /> : null}
          <Text bold style={{ color: colors.white, fontSize: 18 }}>{dropoff && b.status === 'arrived' ? t('plan.arrivedAddress') : t(`status.${b.status}`)}</Text>
        </Row>
        <Text style={{ color: colors.sand }}>{t(dropoff ? 'plan.pickupAddress' : 'book.meetingPoint')}</Text>
      </Card>

      {trip.length > 1 ? (
        <>
          <Title>{t('plan.wholeTrip')}</Title>
          {trip.map((x) => (
            <Option key={x.id} selected={x.id === b.id} onPress={() => (x.id === b.id ? undefined : router.replace({ pathname: '/booking/[id]', params: { id: x.id } }))}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text bold>{partLabel(x)}</Text>
                <Text bold style={{ color: colors.greenDeep }}>{bookingAmount(x, s.currencies) ?? ''}</Text>
              </Row>
              <Muted>{loc(s.classes.find((c) => c.id === x.classId)?.name, i18n.language)} · {shortDate(x.pickupAt)}</Muted>
              <Text bold style={{ color: colors.goldDeep, fontSize: 13 }}>{t(`status.${x.status}`)}</Text>
            </Option>
          ))}
        </>
      ) : null}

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
        {!dropoff ? <Muted>{t('plan.signName')}: {b.signName || b.customerName}</Muted> : null}
        <Row style={{ justifyContent: 'space-between' }}>
          <Text bold>{t('book.total')}</Text>
          <Text bold style={{ color: colors.greenDeep, fontSize: 18 }}>{bookingAmount(b, s.currencies) ?? t('book.priceLater')}</Text>
        </Row>
        <Muted>{b.paymentMethod === 'cash' ? t('book.cash') : t('book.online')}</Muted>
      </Card>

      {canCancel ? <Button variant="danger" title={t('trip.cancel')} onPress={() => store.cancelBooking(b.id)} /> : null}
      {trip.length > 1 && open.length > 1 ? (
        <Button variant="danger" title={t('plan.cancelAll')} onPress={() => cancelTrip(open).catch(() => {})} />
      ) : null}
    </Screen>
  );
}
