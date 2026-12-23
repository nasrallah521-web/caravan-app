import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native';

import { Button, Card, Chip, Field, Label, Muted, Row, Screen, Text, Title } from '@/components/ui';
import { loc } from '@/i18n';
import { bookingAmount, destinationLabel, money, shortDate } from '@/lib/format';
import { flightStatusUrl } from '@/lib/flight';
import { captainProblems } from '@/lib/pricing';
import { useSettings } from '@/lib/settings';
import { store } from '@/lib/store';
import type { Booking, BookingStatus, CaptainProfile } from '@/lib/types';
import { useStoreQuery } from '@/lib/useStore';
import { colors, space } from '@/theme';

const EGP = { code: 'EGP', symbol: 'E£' };

export default function CaptainScreen() {
  const { data: profile, refresh, loaded } = useStoreQuery(() => store.getCaptain());
  if (!loaded) return <Screen><ActivityIndicator color={colors.green} /></Screen>;
  if (!profile) return <Register onDone={refresh} />;
  if (profile.approval !== 'approved') return <PendingReview me={profile} />;
  return <Dashboard me={profile} />;
}

// --------------------------------------------------------------- register

function Register({ onDone }: { onDone: () => void }) {
  const { t, i18n } = useTranslation();
  const s = useSettings();
  const [p, setP] = useState<CaptainProfile>({
    approval: 'pending',
    name: '',
    phone: '',
    classId: s.classes[0]?.id ?? '',
    vehicleModel: '',
    modelYear: 0,
    plate: '',
    tourismLicenseNo: '',
    tourismCardNo: '',
  });
  const [problems, setProblems] = useState<string[]>([]);
  const [error, setError] = useState('');
  const set = <K extends keyof CaptainProfile>(k: K, v: CaptainProfile[K]) => setP((x) => ({ ...x, [k]: v }));
  const cls = s.classes.find((c) => c.id === p.classId);

  async function submit() {
    const found = captainProblems(s, p);
    if (!p.name.trim() || !p.phone.trim() || !p.plate.trim()) found.unshift('basic');
    setProblems(found);
    if (found.length) return;
    setError('');
    try {
      await store.saveCaptain(p);
      onDone();
    } catch (e) {
      const err = e as Error & { code?: string };
      setError(err.code === 'NOT_CONNECTED' ? t('common.notConnected') : String(err.message ?? e));
    }
  }

  return (
    <Screen>
      <Title>{t('captain.registerTitle')}</Title>
      <Muted>{t('captain.registerNote')}</Muted>
      <Field label={t('captain.name')} value={p.name} onChangeText={(v) => set('name', v)} />
      <Field label={t('captain.phone')} value={p.phone} onChangeText={(v) => set('phone', v)} keyboardType="phone-pad" />
      <Label>{t('captain.vehicleClass')}</Label>
      <Row>
        {s.classes.filter((c) => c.active).map((c) => (
          <Chip key={c.id} label={loc(c.name, i18n.language)} selected={p.classId === c.id} onPress={() => set('classId', c.id)} />
        ))}
      </Row>
      {cls ? <Muted>{t('captain.problems.modelYear', { year: cls.minModelYear })}</Muted> : null}
      <Field label={t('captain.vehicleModel')} value={p.vehicleModel} onChangeText={(v) => set('vehicleModel', v)} placeholder={cls?.examples} />
      <Field
        label={t('captain.modelYear')}
        value={p.modelYear ? String(p.modelYear) : ''}
        onChangeText={(v) => set('modelYear', Number(v.replace(/\D/g, '').slice(0, 4)) || 0)}
        keyboardType="number-pad"
      />
      <Field label={t('captain.plate')} value={p.plate} onChangeText={(v) => set('plate', v)} />
      {s.captainRequirements.tourismLicense && (
        <Field label={t('captain.tourismLicense')} value={p.tourismLicenseNo} onChangeText={(v) => set('tourismLicenseNo', v)} />
      )}
      {s.captainRequirements.tourismCard && (
        <Field label={t('captain.tourismCard')} value={p.tourismCardNo} onChangeText={(v) => set('tourismCardNo', v)} />
      )}
      {problems.map((x) => (
        <Text key={x} style={{ color: colors.danger }}>
          {x === 'basic'
            ? t('book.missing', { fields: [t('captain.name'), t('captain.phone'), t('captain.plate')].join('، ') })
            : t(`captain.problems.${x}`, { year: cls?.minModelYear })}
        </Text>
      ))}
      {error ? <Text bold style={{ color: colors.danger }}>{error}</Text> : null}
      <Button title={t('captain.register')} onPress={submit} />
    </Screen>
  );
}

// ---------------------------------------------------------- pending review

function PendingReview({ me }: { me: CaptainProfile }) {
  const { t, i18n } = useTranslation();
  const s = useSettings();
  const rejected = me.approval === 'rejected';
  return (
    <Screen>
      <Card style={{ backgroundColor: colors.green, borderColor: colors.green }}>
        <Text bold style={{ color: colors.white, fontSize: 18 }}>
          {rejected ? t('captain.rejectedTitle') : t('captain.pendingTitle')}
        </Text>
        <Text style={{ color: colors.sand }}>{rejected ? t('captain.rejectedNote') : t('captain.pendingNote')}</Text>
        {me.approvalNote ? <Text style={{ color: '#FFE2CC' }}>{me.approvalNote}</Text> : null}
      </Card>
      <Card>
        <Text bold>{me.name}</Text>
        <Muted>
          {loc(s.classes.find((c) => c.id === me.classId)?.name, i18n.language)} · {me.vehicleModel} {me.modelYear} · {me.plate}
        </Muted>
      </Card>
      <Button variant="secondary" title={rejected ? t('captain.editResubmit') : t('captain.logout')} onPress={() => store.saveCaptain(null)} />
    </Screen>
  );
}

// -------------------------------------------------------------- dashboard

const NEXT: Partial<Record<BookingStatus, { to: BookingStatus; label: string }>> = {
  accepted: { to: 'arrived', label: 'captain.markArrived' },
  arrived: { to: 'on_trip', label: 'captain.startTrip' },
  on_trip: { to: 'completed', label: 'captain.endTrip' },
};

function Dashboard({ me }: { me: CaptainProfile }) {
  const { t, i18n } = useTranslation();
  const s = useSettings();
  const [online, setOnline] = useState(false);
  const { data: mine } = useStoreQuery(() => store.captainTrips(), me.phone);
  const { data: open } = useStoreQuery(() => (online ? store.openRequests(me.classId) : Promise.resolve([])), `${online}:${me.classId}`);
  const active = (mine ?? []).filter((b) => b.status in NEXT);

  const summary = (b: Booking) => (
    <>
      <Text bold style={{ color: colors.goldDeep, fontSize: 13 }}>{t(b.direction === 'dropoff' ? 'ui.dirDropoff' : 'ui.dirPickup')}</Text>
      <Text bold style={{ fontSize: 16 }}>
        {destinationLabel(s, b.destination, i18n.language) || b.destinationLabel}
        {b.direction === 'dropoff' ? ` → ${t('ui.toAirport')}` : ''}
      </Text>
      <Muted>{[b.flightNo, shortDate(b.pickupAt), b.terminal].filter(Boolean).join(' · ')}</Muted>
      <Muted>
        {b.passengers} {t('common.passengers')} · {b.bags} {t('common.bags')}
        {(b.vehiclesInLeg ?? 1) > 1 ? ` · ${t('plan.vehicleOf', { n: b.vehicleNo, total: b.vehiclesInLeg })}` : ''}
        {b.vehicles > 1 ? ` · ${t('book.vehiclesNeeded', { count: b.vehicles })}` : ''}
      </Muted>
      {b.quote ? (
        <Row style={{ justifyContent: 'space-between' }}>
          <Muted>{t('captain.youEarn')}</Muted>
          <Text bold style={{ color: colors.success, fontSize: 17 }}>{money(b.quote.vehicleEgp / b.vehicles, EGP)}</Text>
        </Row>
      ) : null}
    </>
  );

  return (
    <Screen>
      <Card style={{ backgroundColor: colors.green, borderColor: colors.green }}>
        <Text bold style={{ color: colors.sand, fontSize: 18 }}>{me.name}</Text>
        <Text style={{ color: colors.sandMuted }}>
          {loc(s.classes.find((c) => c.id === me.classId)?.name, i18n.language)} · {me.vehicleModel} {me.modelYear} · {me.plate}
        </Text>
        <Pressable
          accessibilityRole="switch"
          accessibilityState={{ checked: online }}
          onPress={() => setOnline((x) => !x)}
          style={[styles.toggle, online && { backgroundColor: colors.gold }]}>
          <Text bold style={{ color: online ? colors.onAccent : colors.white }}>
            {online ? `${t('captain.online')} · ${t('captain.goOffline')}` : `${t('captain.offline')} · ${t('captain.goOnline')}`}
          </Text>
        </Pressable>
      </Card>

      {active.length > 0 && <Title>{t('captain.current')}</Title>}
      {active.map((b) => {
        const step = NEXT[b.status]!;
        const meeting = b.direction !== 'dropoff' && (b.status === 'accepted' || b.status === 'arrived');
        const label = b.direction === 'dropoff' && b.status === 'accepted' ? 'plan.markArrivedAddress' : step.label;
        return (
          <Card key={b.id} selected>
            <Text bold style={{ color: colors.goldDeep }}>
              {b.direction === 'dropoff' && b.status === 'arrived' ? t('plan.arrivedAddress') : t(`status.${b.status}`)}
            </Text>
            {summary(b)}
            <Muted>{b.customerName} · {b.customerPhone}</Muted>
            {b.notes ? <Muted>“{b.notes}”</Muted> : null}
            {b.paymentMethod === 'cash' && bookingAmount(b, s.currencies) ? (
              <Text bold style={{ color: colors.danger }}>{t('captain.collectCash', { amount: bookingAmount(b, s.currencies) })}</Text>
            ) : null}
            {meeting ? (
              <Button variant="secondary" icon="people" title={t('plan.showSign')} onPress={() => router.push({ pathname: '/sign/[id]', params: { id: b.id } })} />
            ) : null}
            {meeting && b.flightNo ? (
              <Button variant="secondary" icon="plane" title={t('plan.trackFlight')} onPress={() => Linking.openURL(flightStatusUrl(b.flightNo))} />
            ) : null}
            <Button title={t(label)} onPress={() => store.setStatus(b.id, step.to)} />
          </Card>
        );
      })}

      {online && (
        <>
          <Title>{t('captain.requests')}</Title>
          {(open ?? []).length === 0 ? <Muted>{t('captain.noRequests')}</Muted> : null}
          {(open ?? []).map((b) => (
            <Card key={b.id}>
              {summary(b)}
              <Button title={t('captain.accept')} onPress={() => store.acceptBooking(b.id, me)} />
            </Card>
          ))}
        </>
      )}

      <View style={{ marginTop: space(6) }}>
        <Button variant="secondary" title={t('captain.logout')} onPress={() => store.saveCaptain(null)} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  toggle: {
    marginTop: space(2),
    minHeight: 48,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
